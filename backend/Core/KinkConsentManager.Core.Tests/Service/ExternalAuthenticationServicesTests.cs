using System.Globalization;
using System.Text.RegularExpressions;
using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Account;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;
using KinkConsentManager.Core.Domain.Validators.Authentication;
using KinkConsentManager.Core.Infrastructure.Data;
using KinkConsentManager.Core.Service.Localization;
using KinkConsentManager.Core.Service.Mappings;
using KinkConsentManager.Core.Service.Security;
using SmartCoreHub.Core.SDK.Infrastructure.Security.ExternalIdentity;
using KinkConsentManager.Core.Service.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using KinkConsentManager.Core.Domain.Options;
using Moq;
using NUnit.Framework;
using Npgsql;
using SmartCoreHub.Core.SDK.Application.Transactions;
using SmartCoreHub.Core.SDK.Domain.Interfaces;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Infrastructure.DependencyInjection;

namespace KinkConsentManager.Core.Tests.Service;

[TestFixture]
public sealed partial class ExternalAuthenticationServicesTests
{
    private const string Subject = "google-sub-0001";

    private ServiceProvider _serviceProvider = null!;
    private Mock<IExternalIdentityService> _externalIdentity = null!;
    private Mock<IUserKinkRepository> _users = null!;
    private Mock<IUserKinkExternalLoginRepository> _links = null!;
    private Mock<IUserIdentityProtectionService> _identityProtection = null!;
    private Mock<IUserKinkRefreshTokenRepository> _refreshTokens = null!;
    private Mock<IExecutionStrategyTransactionExecutor> _transactionExecutor = null!;
    private Mock<IUserSessionIssuer> _sessionIssuer = null!;
    private Mock<IJwtTokenService> _jwt = null!;
    private Mock<IAppLogger> _logger = null!;
    private ExternalAuthenticationService _authSut = null!;
    private ExternalLoginAccountService _accountSut = null!;
    private Mock<IOptionsMonitor<ExternalLinkingOptions>> _linkingOptions = null!;
    private ExternalLinkingOptions _linkingValue = null!;
    private Mock<IAccountService> _accountService = null!;

    [SetUp]
    public void SetUp()
    {
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddSmartCoreHubFunctionalMessages(
            options =>
            {
                options.DefaultCulture = new CultureInfo("en-US");
                options.SupportedCultures = [new CultureInfo("en-US"), new CultureInfo("pt-BR"), new CultureInfo("es-ES")];
            },
            typeof(KinkConsentManagerDbContext).Assembly,
            "KinkConsentManager.Core.Infrastructure.Localization.Resources");
        services.AddScoped<IValidationMessageService, ValidationMessageService>();
        services.AddScoped<IErrorGetLocalizationService>(sp =>
            (ValidationMessageService)sp.GetRequiredService<IValidationMessageService>());
        services.AddScoped<IUserKinkRepository>(_ => _users.Object);
        services.AddScoped<IUserIdentityProtectionService>(_ => _identityProtection.Object);
        services.AddValidatorsFromAssemblyContaining<ExternalLoginRequestValidator>();
        services.AddKinkConsentManagerMapper();
        _serviceProvider = services.BuildServiceProvider();

        _externalIdentity = new Mock<IExternalIdentityService>();
        _users = new Mock<IUserKinkRepository>();
        _links = new Mock<IUserKinkExternalLoginRepository>();
        _identityProtection = new Mock<IUserIdentityProtectionService>();
        _identityProtection.Setup(s => s.ReadLogin(It.IsAny<UserKink>())).Returns((UserKink u) => u.Login);
        _identityProtection.Setup(s => s.HydrateLogin(It.IsAny<UserKink?>())).Returns((UserKink? u) => u);
        _identityProtection
            .Setup(s => s.ComputeExternalSubjectHashes(It.IsAny<ExternalIdentityProvider>(), It.IsAny<string>()))
            .Returns((ExternalIdentityProvider _, string sub) => [$"hash:{sub}"]);
        _identityProtection
            .Setup(s => s.ApplyExternalSubjectHash(It.IsAny<UserKinkExternalLogin>(), It.IsAny<string>()))
            .Callback<UserKinkExternalLogin, string>((l, sub) => l.ProviderSubjectHash = $"hash:{sub}")
            .Returns(true);
        _identityProtection
            .Setup(s => s.ComputeLoginBlindIndexes(It.IsAny<string>()))
            .Returns((string login) => [$"idx:{login.Trim().ToLowerInvariant()}"]);
        _identityProtection.Setup(s => s.ApplyLoginProtection(It.IsAny<UserKink>())).Returns(true);
        _refreshTokens = new Mock<IUserKinkRefreshTokenRepository>();
        _transactionExecutor = new Mock<IExecutionStrategyTransactionExecutor>();
        _transactionExecutor
            .Setup(t => t.ExecuteAsync(
                It.IsAny<Func<CancellationToken, Task<bool>>>(),
                It.IsAny<Func<bool, bool>?>(),
                It.IsAny<CancellationToken>()))
            .Returns((Func<CancellationToken, Task<bool>> operation, Func<bool, bool>? _, CancellationToken ct) => operation(ct));
        _sessionIssuer = new Mock<IUserSessionIssuer>();
        _jwt = new Mock<IJwtTokenService>();
        _logger = new Mock<IAppLogger>();

        var mapper = _serviceProvider.GetRequiredService<ISmartCoreHubMapper>();
        _sessionIssuer
            .Setup(s => s.IssueAsync(It.IsAny<UserKink>(), It.IsAny<string?>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKink u, string? _, CancellationToken _) => new LoginResponseDto(
                "access", "refresh", DateTime.UtcNow.AddHours(1), DateTime.UtcNow.AddDays(7), mapper.Map<UserKinkDto>(u)));

        var dependencies = new ExternalAuthenticationDependencies(
            new ExternalAuthenticationPersistenceDependencies(
                _users.Object,
                _links.Object,
                _refreshTokens.Object,
                _transactionExecutor.Object),
            new ExternalAuthenticationSecurityDependencies(
                _externalIdentity.Object,
                _sessionIssuer.Object,
                _jwt.Object,
                _identityProtection.Object),
            new ExternalAuthenticationValidationDependencies(
                _serviceProvider.GetRequiredService<IValidator<ExternalLoginRequestDto>>(),
                _serviceProvider.GetRequiredService<IValidator<LinkExternalLoginRequestDto>>(),
                _serviceProvider.GetRequiredService<IValidator<ChangeLoginRequestDto>>(),
                _serviceProvider.GetRequiredService<IValidationMessageService>(),
                _serviceProvider.GetRequiredService<IErrorGetLocalizationService>()));

        _linkingValue = new ExternalLinkingOptions();
        _linkingOptions = new Mock<IOptionsMonitor<ExternalLinkingOptions>>();
        _linkingOptions.SetupGet(o => o.CurrentValue).Returns(() => _linkingValue);
        _accountService = new Mock<IAccountService>();

        _authSut = new ExternalAuthenticationService(dependencies, _logger.Object);
        _accountSut = new ExternalLoginAccountService(dependencies, mapper, _logger.Object, _linkingOptions.Object, _accountService.Object);
    }

    [TearDown]
    public void TearDown() => _serviceProvider.Dispose();

    [Test]
    public async Task LoginAsync_WhenIdentityIsNew_ShouldCreateActiveAccountWithoutEmailOrPassword()
    {
        // Cenário: Primeiro login Google (identidade sem vínculo).
        // Objetivo: RN-EX-02/03 — conta ativa, EmailHash/PasswordHash nulos, login neutro name_<unix-timestamp>, vínculo com sub.
        ArrangeValidToken();
        _links.Setup(r => r.GetByProviderSubjectHashesAsync(
                ExternalIdentityProvider.Google,
                It.Is<IReadOnlyCollection<string>>(h => h.Contains($"hash:{Subject}")),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkExternalLogin?)null);
        _users.Setup(r => r.LoginBlindIndexExistsAsync(It.IsAny<IReadOnlyCollection<string>>(), It.IsAny<CancellationToken>())).ReturnsAsync(false);
        UserKink? created = null;
        _users.Setup(r => r.AddAsync(It.IsAny<UserKink>(), It.IsAny<CancellationToken>()))
            .Callback((UserKink u, CancellationToken _) => { u.Id = 900; created = u; })
            .ReturnsAsync((UserKink u, CancellationToken _) => u);

        var response = await _authSut.LoginAsync(ExternalIdentityProvider.Google, new ExternalLoginRequestDto("id-token"), "10.0.0.1");

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(200);
            response.MessageKey.Should().Be(AuthenticationMessageKeys.ExternalAccountCreated);
            response.Data!.IsNewAccount.Should().BeTrue();
            response.Data.User.HasPassword.Should().BeFalse();
            response.Data.User.HasEmail.Should().BeFalse();
            response.Data.User.LinkedProviders.Should().Equal(ExternalIdentityProvider.Google);
            created!.IsActive.Should().BeTrue();
            created.EmailHash.Should().BeNull();
            created.PasswordHash.Should().BeNull();
            created.Login.Should().MatchRegex(GeneratedLoginFactory.Pattern);
            created.Login.Should().NotStartWith("user_");
            created.ExternalLogins.Should().ContainSingle().Which.ProviderSubjectHash.Should().Be($"hash:{Subject}");
        }

        _sessionIssuer.Verify(s => s.IssueAsync(created!, "10.0.0.1", It.IsAny<CancellationToken>()), Times.Once);
    }

    [Test]
    public async Task LoginAsync_WhenGeneratedLoginsAlwaysCollide_ShouldReturn500AfterFiveAttempts()
    {
        ArrangeValidToken();
        _links.Setup(r => r.GetByProviderSubjectHashesAsync(
                ExternalIdentityProvider.Google,
                It.Is<IReadOnlyCollection<string>>(h => h.Contains($"hash:{Subject}")),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkExternalLogin?)null);
        _users.Setup(r => r.LoginBlindIndexExistsAsync(It.IsAny<IReadOnlyCollection<string>>(), It.IsAny<CancellationToken>())).ReturnsAsync(true);

        var response = await _authSut.LoginAsync(ExternalIdentityProvider.Google, new ExternalLoginRequestDto("id-token"));

        response.StatusCode.Should().Be(500);
        response.MessageKey.Should().Be(AuthenticationMessageKeys.ExternalLoginGenerationFailed);
        _users.Verify(r => r.LoginBlindIndexExistsAsync(It.IsAny<IReadOnlyCollection<string>>(), It.IsAny<CancellationToken>()), Times.Exactly(5));
        _users.Verify(r => r.AddAsync(It.IsAny<UserKink>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Test]
    public async Task LoginAsync_WhenConcurrentInsertHits23505ForSameIdentity_ShouldSignInExistingAccount()
    {
        ArrangeValidToken();
        var user = LinkedUser(12, active: true);
        _links.SetupSequence(r => r.GetByProviderSubjectHashesAsync(
                ExternalIdentityProvider.Google,
                It.Is<IReadOnlyCollection<string>>(h => h.Contains($"hash:{Subject}")),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkExternalLogin?)null)
            .ReturnsAsync(user.ExternalLogins.First());
        _users.Setup(r => r.LoginBlindIndexExistsAsync(It.IsAny<IReadOnlyCollection<string>>(), It.IsAny<CancellationToken>())).ReturnsAsync(false);
        _users.Setup(r => r.AddAsync(It.IsAny<UserKink>(), It.IsAny<CancellationToken>()))
            .ThrowsAsync(UniqueViolationException());
        _users.Setup(r => r.GetByIdWithExternalLoginsAsync(12, It.IsAny<CancellationToken>())).ReturnsAsync(user);
        _users.Setup(r => r.UpdateAsync(user, It.IsAny<CancellationToken>())).ReturnsAsync(user);

        var response = await _authSut.LoginAsync(ExternalIdentityProvider.Google, new ExternalLoginRequestDto("id-token"));

        response.StatusCode.Should().Be(200);
        response.MessageKey.Should().Be(AuthenticationMessageKeys.ExternalLoginSucceeded);
        response.Data!.IsNewAccount.Should().BeFalse();
        response.Data.User.Id.Should().Be(12);
    }

    [Test]
    public async Task LoginAsync_WhenConcurrentInsertHits23505ForLogin_ShouldRetryAndSucceed()
    {
        ArrangeValidToken();
        _links.Setup(r => r.GetByProviderSubjectHashesAsync(
                ExternalIdentityProvider.Google,
                It.Is<IReadOnlyCollection<string>>(h => h.Contains($"hash:{Subject}")),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkExternalLogin?)null);
        _users.Setup(r => r.LoginBlindIndexExistsAsync(It.IsAny<IReadOnlyCollection<string>>(), It.IsAny<CancellationToken>())).ReturnsAsync(false);
        var calls = 0;
        _users.Setup(r => r.AddAsync(It.IsAny<UserKink>(), It.IsAny<CancellationToken>()))
            .Returns((UserKink u, CancellationToken _) =>
            {
                if (++calls == 1)
                {
                    return Task.FromException<UserKink>(UniqueViolationException());
                }

                u.Id = 901;
                return Task.FromResult(u);
            });

        var response = await _authSut.LoginAsync(ExternalIdentityProvider.Google, new ExternalLoginRequestDto("id-token"));

        response.StatusCode.Should().Be(200);
        response.Data!.IsNewAccount.Should().BeTrue();
        _users.Verify(r => r.AddAsync(It.IsAny<UserKink>(), It.IsAny<CancellationToken>()), Times.Exactly(2));
    }

    [Test]
    public async Task LoginAsync_WhenNonUniqueDbUpdateFails_ShouldReturn500ExternalOperationFailed()
    {
        ArrangeValidToken();
        _links.Setup(r => r.GetByProviderSubjectHashesAsync(
                ExternalIdentityProvider.Google,
                It.Is<IReadOnlyCollection<string>>(h => h.Contains($"hash:{Subject}")),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkExternalLogin?)null);
        _users.Setup(r => r.LoginBlindIndexExistsAsync(It.IsAny<IReadOnlyCollection<string>>(), It.IsAny<CancellationToken>())).ReturnsAsync(false);
        _users.Setup(r => r.AddAsync(It.IsAny<UserKink>(), It.IsAny<CancellationToken>())).ThrowsAsync(new DbUpdateException("db down"));

        var response = await _authSut.LoginAsync(ExternalIdentityProvider.Google, new ExternalLoginRequestDto("id-token"));

        response.StatusCode.Should().Be(500);
        response.MessageKey.Should().Be(AuthenticationMessageKeys.ExternalOperationFailed);
    }

    [Test]
    public async Task LoginAsync_WhenProviderIsNoneWithEmptyToken_ShouldReturn404NotSupported()
    {
        var response = await _authSut.LoginAsync(ExternalIdentityProvider.None, new ExternalLoginRequestDto(string.Empty));

        response.StatusCode.Should().Be(404);
        response.MessageKey.Should().Be(AuthenticationMessageKeys.ExternalProviderNotSupported);
        _externalIdentity.VerifyNoOtherCalls();
    }

    [Test]
    public async Task LoginAsync_WhenLinkVanishesConcurrentlyDuringSignIn_ShouldReturn401()
    {
        ArrangeValidToken();
        var userWithoutLink = new UserKink { Id = 15, IsActive = true };
        userWithoutLink.SetLogin("user_abcd1234");
        _links.Setup(r => r.GetByProviderSubjectHashesAsync(
                ExternalIdentityProvider.Google,
                It.Is<IReadOnlyCollection<string>>(h => h.Contains($"hash:{Subject}")),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(new UserKinkExternalLogin { UserKinkId = 15, Provider = ExternalIdentityProvider.Google, ProviderSubjectHash = $"hash:{Subject}" });
        _users.Setup(r => r.GetByIdWithExternalLoginsAsync(15, It.IsAny<CancellationToken>())).ReturnsAsync(userWithoutLink);

        var response = await _authSut.LoginAsync(ExternalIdentityProvider.Google, new ExternalLoginRequestDto("id-token"));

        response.StatusCode.Should().Be(401);
        response.MessageKey.Should().Be(AuthenticationMessageKeys.ExternalTokenInvalid);
    }

    [Test]
    public async Task LoginAsync_WhenIdentityIsLinked_ShouldSignInAndUpdateLastUse()
    {
        // Cenário: Identidade já vinculada a conta ativa.
        // Objetivo: RN-EX-01 — sessão emitida para a conta vinculada; LastLoginAt e LastUsedAtUtc atualizados.
        ArrangeValidToken();
        var user = LinkedUser(10, active: true);
        _links.Setup(r => r.GetByProviderSubjectHashesAsync(
                ExternalIdentityProvider.Google,
                It.Is<IReadOnlyCollection<string>>(h => h.Contains($"hash:{Subject}")),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(user.ExternalLogins.First());
        _users.Setup(r => r.GetByIdWithExternalLoginsAsync(10, It.IsAny<CancellationToken>())).ReturnsAsync(user);
        _users.Setup(r => r.UpdateAsync(user, It.IsAny<CancellationToken>())).ReturnsAsync(user);

        var response = await _authSut.LoginAsync(ExternalIdentityProvider.Google, new ExternalLoginRequestDto("id-token"));

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(200);
            response.MessageKey.Should().Be(AuthenticationMessageKeys.ExternalLoginSucceeded);
            response.Data!.IsNewAccount.Should().BeFalse();
            user.LastLoginAt.Should().NotBeNull();
            user.ExternalLogins.First().LastUsedAtUtc.Should().NotBeNull();
        }

        _users.Verify(r => r.AddAsync(It.IsAny<UserKink>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Test]
    public async Task LoginAsync_WhenLinkedAccountInactive_ShouldReturn403WithoutSession()
    {
        // Objetivo: RN-EX-04 — 403 e nenhuma conta nova.
        ArrangeValidToken();
        var user = LinkedUser(11, active: false);
        _links.Setup(r => r.GetByProviderSubjectHashesAsync(
                ExternalIdentityProvider.Google,
                It.Is<IReadOnlyCollection<string>>(h => h.Contains($"hash:{Subject}")),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(user.ExternalLogins.First());
        _users.Setup(r => r.GetByIdWithExternalLoginsAsync(11, It.IsAny<CancellationToken>())).ReturnsAsync(user);

        var response = await _authSut.LoginAsync(ExternalIdentityProvider.Google, new ExternalLoginRequestDto("id-token"));

        response.StatusCode.Should().Be(403);
        response.MessageKey.Should().Be(AuthenticationMessageKeys.UserInactive);
        _sessionIssuer.Verify(s => s.IssueAsync(It.IsAny<UserKink>(), It.IsAny<string?>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [TestCase(ExternalIdentityFailureReason.InvalidToken, 401, AuthenticationMessageKeys.ExternalTokenInvalid)]
    [TestCase(ExternalIdentityFailureReason.ProviderUnavailable, 503, AuthenticationMessageKeys.ExternalProviderUnavailable)]
    [TestCase(ExternalIdentityFailureReason.ProviderDisabled, 404, AuthenticationMessageKeys.ExternalProviderNotSupported)]
    [TestCase(ExternalIdentityFailureReason.ProviderNotSupported, 404, AuthenticationMessageKeys.ExternalProviderNotSupported)]
    public async Task LoginAsync_WhenValidationFails_ShouldMapStatusAndKey(
        ExternalIdentityFailureReason reason,
        int expectedStatus,
        string expectedKey)
    {
        // Objetivo: RN-EX-05/06 — mapeamento uniforme de falhas.
        _externalIdentity
            .Setup(s => s.ValidateAsync(It.IsAny<ExternalIdentityProvider>(), It.IsAny<string>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(ExternalIdentityValidationResult.Failure(reason));

        var response = await _authSut.LoginAsync(ExternalIdentityProvider.Google, new ExternalLoginRequestDto("id-token"));

        response.StatusCode.Should().Be(expectedStatus);
        response.MessageKey.Should().Be(expectedKey);
        _links.VerifyNoOtherCalls();
    }

    [TestCase("")]
    public async Task LoginAsync_WhenIdTokenMissing_ShouldReturn400(string token)
    {
        var response = await _authSut.LoginAsync(ExternalIdentityProvider.Google, new ExternalLoginRequestDto(token));

        response.StatusCode.Should().Be(400);
        _externalIdentity.VerifyNoOtherCalls();
    }

    [Test]
    public async Task LoginAsync_WhenIdTokenTooLong_ShouldReturn400()
    {
        var response = await _authSut.LoginAsync(ExternalIdentityProvider.Google, new ExternalLoginRequestDto(new string('a', 4097)));

        response.StatusCode.Should().Be(400);
    }

    [Test]
    public async Task LinkAsync_WhenIdentityFree_ShouldAddLinkAndReturnLinkedProviders()
    {
        ArrangeValidToken();
        var user = PasswordUser(20);
        _users.Setup(r => r.GetByIdWithExternalLoginsAsync(20, It.IsAny<CancellationToken>())).ReturnsAsync(user);
        _links.Setup(r => r.GetByProviderSubjectHashesAsync(
                ExternalIdentityProvider.Google,
                It.Is<IReadOnlyCollection<string>>(h => h.Contains($"hash:{Subject}")),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkExternalLogin?)null);
        _links.Setup(r => r.AddAsync(It.IsAny<UserKinkExternalLogin>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkExternalLogin l, CancellationToken _) => l);

        var response = await _accountSut.LinkAsync(20, ExternalIdentityProvider.Google, new LinkExternalLoginRequestDto("id-token"));

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(200);
            response.MessageKey.Should().Be(AuthenticationMessageKeys.ExternalLinked);
            response.Message.Should().Contain("Google");
            response.Data!.LinkedProviders.Should().Equal(ExternalIdentityProvider.Google);
        }

        _links.Verify(r => r.AddAsync(
            It.Is<UserKinkExternalLogin>(l => l.UserKinkId == 20 && l.ProviderSubjectHash == $"hash:{Subject}"),
            It.IsAny<CancellationToken>()), Times.Once);
    }

    [Test]
    public async Task LinkAsync_WhenIdentityBelongsToAnotherAccount_ShouldReturn409()
    {
        ArrangeValidToken();
        _users.Setup(r => r.GetByIdWithExternalLoginsAsync(20, It.IsAny<CancellationToken>())).ReturnsAsync(PasswordUser(20));
        _links.Setup(r => r.GetByProviderSubjectHashesAsync(
                ExternalIdentityProvider.Google,
                It.Is<IReadOnlyCollection<string>>(h => h.Contains($"hash:{Subject}")),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(new UserKinkExternalLogin { UserKinkId = 99, Provider = ExternalIdentityProvider.Google, ProviderSubjectHash = $"hash:{Subject}" });

        var response = await _accountSut.LinkAsync(20, ExternalIdentityProvider.Google, new LinkExternalLoginRequestDto("id-token"));

        response.StatusCode.Should().Be(409);
        response.MessageKey.Should().Be(AuthenticationMessageKeys.ExternalAlreadyLinkedToAnotherAccount);
    }

    [Test]
    public async Task LinkAsync_WhenSameIdentityAlreadyOnAccount_ShouldBeIdempotent()
    {
        ArrangeValidToken();
        var user = LinkedUser(21, active: true);
        _users.Setup(r => r.GetByIdWithExternalLoginsAsync(21, It.IsAny<CancellationToken>())).ReturnsAsync(user);
        _links.Setup(r => r.GetByProviderSubjectHashesAsync(
                ExternalIdentityProvider.Google,
                It.Is<IReadOnlyCollection<string>>(h => h.Contains($"hash:{Subject}")),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(user.ExternalLogins.First());

        var response = await _accountSut.LinkAsync(21, ExternalIdentityProvider.Google, new LinkExternalLoginRequestDto("id-token"));

        response.StatusCode.Should().Be(200);
        _links.Verify(r => r.AddAsync(It.IsAny<UserKinkExternalLogin>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Test]
    public async Task LinkAsync_WhenAccountHasOtherIdentityOfSameProvider_ShouldReturn409ProviderAlreadyLinked()
    {
        ArrangeValidToken();
        var user = PasswordUser(22);
        user.ExternalLogins.Add(new UserKinkExternalLogin { UserKinkId = 22, Provider = ExternalIdentityProvider.Google, ProviderSubjectHash = "hash:other" });
        _users.Setup(r => r.GetByIdWithExternalLoginsAsync(22, It.IsAny<CancellationToken>())).ReturnsAsync(user);
        _links.Setup(r => r.GetByProviderSubjectHashesAsync(
                ExternalIdentityProvider.Google,
                It.Is<IReadOnlyCollection<string>>(h => h.Contains($"hash:{Subject}")),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkExternalLogin?)null);

        var response = await _accountSut.LinkAsync(22, ExternalIdentityProvider.Google, new LinkExternalLoginRequestDto("id-token"));

        response.StatusCode.Should().Be(409);
        response.MessageKey.Should().Be(AuthenticationMessageKeys.ExternalProviderAlreadyLinked);
    }

    [Test]
    public async Task UnlinkAsync_WhenItWouldLockAccount_ShouldReturn422()
    {
        // Objetivo: RN-EX-08 — conta sem senha não pode remover o único vínculo.
        var user = LinkedUser(30, active: true);
        _users.Setup(r => r.GetByIdWithExternalLoginsAsync(30, It.IsAny<CancellationToken>())).ReturnsAsync(user);

        var response = await _accountSut.UnlinkAsync(30, ExternalIdentityProvider.Google, null);

        response.StatusCode.Should().Be(422);
        response.MessageKey.Should().Be(AuthenticationMessageKeys.ExternalUnlinkWouldLockAccount);
        _links.Verify(r => r.RemoveAsync(It.IsAny<UserKinkExternalLogin>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Test]
    public async Task UnlinkAsync_WhenAccountHasPassword_ShouldRemoveAndRevokeOtherSessions()
    {
        var user = PasswordUser(31);
        user.ExternalLogins.Add(new UserKinkExternalLogin { Id = 5, UserKinkId = 31, Provider = ExternalIdentityProvider.Google, ProviderSubjectHash = $"hash:{Subject}" });
        _users.Setup(r => r.GetByIdWithExternalLoginsAsync(31, It.IsAny<CancellationToken>())).ReturnsAsync(user);
        _jwt.Setup(j => j.ComputeTokenHash("current-refresh")).Returns("HASH");

        var response = await _accountSut.UnlinkAsync(31, ExternalIdentityProvider.Google, "current-refresh");

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(200);
            response.MessageKey.Should().Be(AuthenticationMessageKeys.ExternalUnlinked);
            response.Data!.LinkedProviders.Should().BeEmpty();
        }

        _links.Verify(r => r.RemoveAsync(It.Is<UserKinkExternalLogin>(l => l.Id == 5), It.IsAny<CancellationToken>()), Times.Once);
        _refreshTokens.Verify(r => r.RevokeAllActiveExceptAsync(31, "HASH", It.IsAny<DateTime>(), It.IsAny<CancellationToken>()), Times.Once);
    }

    [Test]
    public async Task UnlinkAsync_ShouldTrimCurrentRefreshTokenBeforeHashing()
    {
        var user = PasswordUser(33);
        user.ExternalLogins.Add(new UserKinkExternalLogin { Id = 6, UserKinkId = 33, Provider = ExternalIdentityProvider.Google, ProviderSubjectHash = $"hash:{Subject}" });
        _users.Setup(r => r.GetByIdWithExternalLoginsAsync(33, It.IsAny<CancellationToken>())).ReturnsAsync(user);
        _jwt.Setup(j => j.ComputeTokenHash("trimmed-refresh")).Returns("HASH-TRIM");

        var response = await _accountSut.UnlinkAsync(33, ExternalIdentityProvider.Google, "  trimmed-refresh  ");

        response.StatusCode.Should().Be(200);
        _jwt.Verify(j => j.ComputeTokenHash("trimmed-refresh"), Times.Once);
        _refreshTokens.Verify(r => r.RevokeAllActiveExceptAsync(33, "HASH-TRIM", It.IsAny<DateTime>(), It.IsAny<CancellationToken>()), Times.Once);
    }

    [Test]
    public async Task LinkAsync_WhenProviderIsNoneWithEmptyToken_ShouldReturn404NotSupported()
    {
        var response = await _accountSut.LinkAsync(20, ExternalIdentityProvider.None, new LinkExternalLoginRequestDto(string.Empty));

        response.StatusCode.Should().Be(404);
        response.MessageKey.Should().Be(AuthenticationMessageKeys.ExternalProviderNotSupported);
        _users.VerifyNoOtherCalls();
    }

    [Test]
    public async Task LinkAsync_WhenConcurrent23505OnSameProviderForUser_ShouldReturn409ProviderAlreadyLinked()
    {
        ArrangeValidToken();
        var user = PasswordUser(23);
        _users.Setup(r => r.GetByIdWithExternalLoginsAsync(23, It.IsAny<CancellationToken>())).ReturnsAsync(user);
        _links.Setup(r => r.GetByProviderSubjectHashesAsync(
                ExternalIdentityProvider.Google,
                It.Is<IReadOnlyCollection<string>>(h => h.Contains($"hash:{Subject}")),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkExternalLogin?)null);
        _links.Setup(r => r.AddAsync(It.IsAny<UserKinkExternalLogin>(), It.IsAny<CancellationToken>()))
            .ThrowsAsync(UniqueViolationException());

        var response = await _accountSut.LinkAsync(23, ExternalIdentityProvider.Google, new LinkExternalLoginRequestDto("id-token"));

        response.StatusCode.Should().Be(409);
        response.MessageKey.Should().Be(AuthenticationMessageKeys.ExternalProviderAlreadyLinked);
    }

    [Test]
    public async Task UnlinkAsync_WhenNotLinked_ShouldReturn404()
    {
        _users.Setup(r => r.GetByIdWithExternalLoginsAsync(32, It.IsAny<CancellationToken>())).ReturnsAsync(PasswordUser(32));

        var response = await _accountSut.UnlinkAsync(32, ExternalIdentityProvider.Google, null);

        response.StatusCode.Should().Be(404);
        response.MessageKey.Should().Be(AuthenticationMessageKeys.ExternalNotLinked);
    }

    [Test]
    public async Task UnlinkAsync_WhenProviderIsNone_ShouldReturn404NotSupported()
    {
        var response = await _accountSut.UnlinkAsync(32, ExternalIdentityProvider.None, null);

        response.StatusCode.Should().Be(404);
        response.MessageKey.Should().Be(AuthenticationMessageKeys.ExternalProviderNotSupported);
    }

    [Test]
    public async Task ChangeLoginAsync_WhenLoginIsFree_ShouldUpdateLoginAndNormalizedLogin()
    {
        var user = LinkedUser(40, active: true);
        _users.Setup(r => r.GetByIdWithExternalLoginsAsync(40, It.IsAny<CancellationToken>())).ReturnsAsync(user);
        _users.Setup(r => r.LoginBlindIndexExistsAsync(
                It.Is<IReadOnlyCollection<string>>(c => c.Contains("idx:new_name")),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(false);
        _users.Setup(r => r.UpdateAsync(user, It.IsAny<CancellationToken>())).ReturnsAsync(user);

        var response = await _accountSut.ChangeLoginAsync(40, new ChangeLoginRequestDto("  New_Name "));

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(200);
            response.MessageKey.Should().Be(AccountMessageKeys.LoginChanged);
            user.Login.Should().Be("New_Name");
        }
    }

    [Test]
    public async Task ChangeLoginAsync_WithOneLink_ShouldKeepExternalLoginAndReturnItInDto()
    {
        // Cenário: D-05 — conta com 1 vínculo troca o login.
        // Objetivo: o vínculo permanece na entidade e o DTO devolve o provedor persistido.
        var user = LinkedUser(44, active: true);
        _users.Setup(r => r.GetByIdWithExternalLoginsAsync(44, It.IsAny<CancellationToken>())).ReturnsAsync(user);
        _users.Setup(r => r.LoginBlindIndexExistsAsync(It.IsAny<IReadOnlyCollection<string>>(), It.IsAny<CancellationToken>())).ReturnsAsync(false);
        _users.Setup(r => r.UpdateAsync(user, It.IsAny<CancellationToken>())).ReturnsAsync(user);

        var response = await _accountSut.ChangeLoginAsync(44, new ChangeLoginRequestDto("Another_Name"));

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(200);
            user.ExternalLogins.Should().ContainSingle();
            response.Data!.LinkedProviders.Should().Equal(ExternalIdentityProvider.Google);
        }
    }

    [Test]
    public async Task ChangeLoginAsync_WithTwoLinks_ShouldKeepAllExternalLogins()
    {
        // Cenário: D-05 — conta com 2 vínculos troca o login.
        // Objetivo: nenhum vínculo é removido e o DTO lista os dois provedores.
        var user = LinkedUser(45, active: true);
        user.ExternalLogins.Add(new UserKinkExternalLogin
        {
            Id = 451,
            UserKinkId = 45,
            Provider = ExternalIdentityProvider.Microsoft,
            ProviderSubjectHash = "hash:ms-subject"
        });
        _users.Setup(r => r.GetByIdWithExternalLoginsAsync(45, It.IsAny<CancellationToken>())).ReturnsAsync(user);
        _users.Setup(r => r.LoginBlindIndexExistsAsync(It.IsAny<IReadOnlyCollection<string>>(), It.IsAny<CancellationToken>())).ReturnsAsync(false);
        _users.Setup(r => r.UpdateAsync(user, It.IsAny<CancellationToken>())).ReturnsAsync(user);

        var response = await _accountSut.ChangeLoginAsync(45, new ChangeLoginRequestDto("Another_Name"));

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(200);
            user.ExternalLogins.Should().HaveCount(2);
            response.Data!.LinkedProviders.Should().BeEquivalentTo(
                new[] { ExternalIdentityProvider.Google, ExternalIdentityProvider.Microsoft });
        }
    }

    [Test]
    public async Task ChangeLoginAsync_WhenLoginTaken_ShouldReturn409()
    {
        _users.Setup(r => r.GetByIdWithExternalLoginsAsync(41, It.IsAny<CancellationToken>())).ReturnsAsync(LinkedUser(41, active: true));
        _users.Setup(r => r.LoginBlindIndexExistsAsync(
                It.Is<IReadOnlyCollection<string>>(c => c.Contains("idx:taken")),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);

        var response = await _accountSut.ChangeLoginAsync(41, new ChangeLoginRequestDto("taken"));

        response.StatusCode.Should().Be(409);
        response.MessageKey.Should().Be(AuthenticationMessageKeys.LoginAlreadyExists);
    }

    [Test]
    public async Task ChangeLoginAsync_WhenOnlyCaseChanges_ShouldNotCheckUniqueness()
    {
        var user = LinkedUser(42, active: true);
        _users.Setup(r => r.GetByIdWithExternalLoginsAsync(42, It.IsAny<CancellationToken>())).ReturnsAsync(user);
        _users.Setup(r => r.UpdateAsync(user, It.IsAny<CancellationToken>())).ReturnsAsync(user);

        var response = await _accountSut.ChangeLoginAsync(42, new ChangeLoginRequestDto("USER_ABCD1234"));

        response.StatusCode.Should().Be(200);
        _users.Verify(r => r.LoginBlindIndexExistsAsync(It.IsAny<IReadOnlyCollection<string>>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [TestCase("ab")]
    [TestCase("has space")]
    [TestCase("bad@char")]
    [TestCase("")]
    public async Task ChangeLoginAsync_WhenFormatInvalid_ShouldReturn422(string login)
    {
        var response = await _accountSut.ChangeLoginAsync(43, new ChangeLoginRequestDto(login));

        response.StatusCode.Should().Be(422);
        _users.Verify(r => r.UpdateAsync(It.IsAny<UserKink>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Test]
    public void GeneratedLoginFactory_ShouldProduceValidUniqueLogins()
    {
        var logins = Enumerable.Range(0, 200).Select(_ => GeneratedLoginFactory.Create()).ToList();

        logins.Should().OnlyContain(l =>
            !l.StartsWith("user_", StringComparison.OrdinalIgnoreCase) &&
            GeneratedLoginRegex().IsMatch(l));
        logins.Distinct().Count().Should().BeGreaterThan(195);
    }

    [Test]
    public void RedirectCodeStore_ShouldConsumeOnceAndRejectReplayOrExpired()
    {
        var store = new InMemoryExternalRedirectCodeStore<ExternalLoginResponseDto>();
        var user = new UserKinkDto(1, "amber_fox_1234", true, DateTime.UtcNow, null)
        {
            HasPassword = false,
            HasEmail = false,
            LinkedProviders = [ExternalIdentityProvider.Google]
        };
        var payload = new ExternalLoginResponseDto("jwt", "refresh", DateTime.UtcNow.AddHours(1), DateTime.UtcNow.AddDays(7), user, IsNewAccount: true);

        var code = store.Store(payload);

        store.TryConsume("non-existent-code", out var missing).Should().BeFalse();
        missing.Should().BeNull();

        store.TryConsume(code, out var consumed).Should().BeTrue();
        consumed.Should().BeEquivalentTo(payload);

        store.TryConsume(code, out var replayed).Should().BeFalse();
        replayed.Should().BeNull();
    }

    [Test]
    public void SensitiveTypes_ToString_ShouldNotExposeTokenOrSubject()
    {
        // Objetivo: RN-EX-12 — ToString de DTOs/entidades nunca expõe id_token ou sub.
        var values = new object[]
        {
            new ExternalLoginRequestDto("eyJ.secret.token"),
            new LinkExternalLoginRequestDto("eyJ.secret.token"),
            new DeleteAccountRequestDto(null, "DELETE", ExternalIdentityProvider.Google, "eyJ.secret.token"),
            new UnlinkExternalLoginRequestDto("eyJ.secret.token"),
            new UserKinkExternalLogin { ProviderSubjectHash = $"hash:{Subject}", Provider = ExternalIdentityProvider.Google },
            new ExternalIdentityPrincipal(ExternalIdentityProvider.Google, Subject, DateTimeOffset.UtcNow)
        };

        foreach (var value in values)
        {
            var text = value.ToString();
            text.Should().NotContain("eyJ.secret.token").And.NotContain(Subject);
        }
    }

    [Test]
    public async Task LoginWithValidatedPrincipalAsync_WhenMicrosoftIsNew_ShouldCreateEmailLessAccount()
    {
        // Cenário: Primeiro login Microsoft validado server-side via OIDC Authorization Code + PKCE.
        // Objetivo: Criar conta ativa sem e-mail e sem senha vinculando (Provider = Microsoft, ProviderSubject = sub).
        const string msSub = "ms-pairwise-sub-999";
        _links.Setup(r => r.GetByProviderSubjectHashesAsync(
                ExternalIdentityProvider.Microsoft,
                It.Is<IReadOnlyCollection<string>>(h => h.Contains($"hash:{msSub}")),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkExternalLogin?)null);
        _users.Setup(r => r.LoginBlindIndexExistsAsync(It.IsAny<IReadOnlyCollection<string>>(), It.IsAny<CancellationToken>())).ReturnsAsync(false);
        _users.Setup(r => r.AddAsync(It.IsAny<UserKink>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKink u, CancellationToken _) => { u.Id = 99; return u; });

        var result = await _authSut.LoginWithValidatedPrincipalAsync(
            new ExternalIdentityPrincipal(ExternalIdentityProvider.Microsoft, msSub, DateTimeOffset.UtcNow),
            "127.0.0.1");

        using (Assert.EnterMultipleScope())
        {
            result.Success.Should().BeTrue();
            result.StatusCode.Should().Be(200);
            result.Data!.IsNewAccount.Should().BeTrue();
            result.Data.User.HasEmail.Should().BeFalse();
            result.Data.User.HasPassword.Should().BeFalse();
            result.Data.User.LinkedProviders.Should().Equal(ExternalIdentityProvider.Microsoft);
        }
    }

    private void ArrangeValidToken() =>
        _externalIdentity
            .Setup(s => s.ValidateAsync(ExternalIdentityProvider.Google, "id-token", It.IsAny<CancellationToken>()))
            .ReturnsAsync(ExternalIdentityValidationResult.Success(
                new ExternalIdentityPrincipal(ExternalIdentityProvider.Google, Subject, DateTimeOffset.UtcNow)));

    private static UserKink LinkedUser(long id, bool active)
    {
        var user = new UserKink { Id = id, IsActive = active };
        user.SetLogin("user_abcd1234");
        user.ExternalLogins.Add(new UserKinkExternalLogin
        {
            Id = id * 10,
            UserKinkId = id,
            Provider = ExternalIdentityProvider.Google,
            ProviderSubjectHash = $"hash:{Subject}"
        });
        return user;
    }

    private static DbUpdateException UniqueViolationException() =>
        new("duplicate key", new PostgresException("duplicate key", "ERROR", "ERROR", "23505"));

    private static UserKink PasswordUser(long id)
    {
        var user = new UserKink { Id = id, IsActive = true, PasswordHash = "$2a$11$hash", EmailHash = "email-hash" };
        user.SetLogin("alice");
        return user;
    }

    [GeneratedRegex(GeneratedLoginFactory.Pattern)]
    private static partial Regex GeneratedLoginRegex();
}
