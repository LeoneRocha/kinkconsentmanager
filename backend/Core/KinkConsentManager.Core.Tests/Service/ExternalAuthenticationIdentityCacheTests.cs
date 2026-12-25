using FluentValidation;
using FluentValidation.Results;
using KinkConsentManager.Core.Domain.DTOs.Account;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Service.Mappings;
using KinkConsentManager.Core.Service.Security;
using KinkConsentManager.Core.Service.Services;
using Moq;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Application.Transactions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Entities;
using SmartCoreHub.Core.SDK.Domain.Interfaces;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Localization;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;

namespace KinkConsentManager.Core.Tests.Service;

[TestFixture]
public sealed class ExternalAuthenticationIdentityCacheTests
{
    private const long UserId = 22;
    private const string SubjectHash = "hash-sub";

    private Mock<IUserKinkRepository> _userRepo = null!;
    private Mock<IUserKinkRefreshTokenRepository> _refreshRepo = null!;
    private Mock<IAuthIdentityCacheService> _authCache = null!;
    private ExternalAuthenticationService _sut = null!;

    [SetUp]
    public void SetUp()
    {
        _userRepo = new Mock<IUserKinkRepository>();
        _refreshRepo = new Mock<IUserKinkRefreshTokenRepository>();
        _authCache = new Mock<IAuthIdentityCacheService>();
        _authCache.Setup(c => c.IsEnabled).Returns(true);

        var externalIdentity = new Mock<IExternalIdentityService>();
        externalIdentity.Setup(s => s.ValidateAsync(ExternalIdentityProvider.Google, "id-tok", It.IsAny<CancellationToken>()))
            .ReturnsAsync(ExternalIdentityValidationResult.Success(
                new ExternalIdentityPrincipal(ExternalIdentityProvider.Google, "sub-123", DateTimeOffset.UtcNow)));
        var identityProtection = new Mock<IUserIdentityProtectionService>();
        identityProtection.Setup(p => p.ComputeExternalSubjectHashes(ExternalIdentityProvider.Google, "sub-123"))
            .Returns([SubjectHash]);
        identityProtection.Setup(p => p.HydrateLogin(It.IsAny<UserKink?>())).Returns((UserKink? u) => u);

        var jwt = new Mock<IJwtTokenService>();
        jwt.Setup(j => j.GenerateSecureRefreshToken()).Returns(("raw-rt", "hash-rt"));
        jwt.Setup(j => j.GenerateAccessToken(It.IsAny<UserKink>())).Returns("jwt-access");
        var realMapper = new KinkConsentManagerMapperlyMapper();
        var mapper = new Mock<ISmartCoreHubMapper>();
        mapper.Setup(m => m.Map<UserKinkDto>(It.IsAny<UserKink>()))
            .Returns((object source) => realMapper.MapToUserKinkDto((UserKink)source));
        var issuer = new UserSessionIssuer(
            jwt.Object,
            new TokenConfigurationDto { Issuer = "issuer", Audience = "audience", Secret = new string('S', 64), Minutes = 60, DaysToExpiry = 7 },
            _refreshRepo.Object,
            mapper.Object);

        var validator = new Mock<IValidator<ExternalLoginRequestDto>>();
        validator.Setup(v => v.ValidateAsync(It.IsAny<ExternalLoginRequestDto>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new ValidationResult());
        var messages = new Mock<IValidationMessageService>();
        messages.Setup(m => m.GetMessage(It.IsAny<string>(), It.IsAny<string>())).Returns("ok");

        _sut = new ExternalAuthenticationService(
            new ExternalAuthenticationDependencies(
                new ExternalAuthenticationPersistenceDependencies(
                    _userRepo.Object,
                    Mock.Of<IUserKinkExternalLoginRepository>(),
                    _refreshRepo.Object,
                    Mock.Of<IExecutionStrategyTransactionExecutor>(),
                    authIdentityCache: _authCache.Object),
                new ExternalAuthenticationSecurityDependencies(externalIdentity.Object, issuer, jwt.Object, identityProtection.Object),
                new ExternalAuthenticationValidationDependencies(
                    validator.Object,
                    Mock.Of<IValidator<LinkExternalLoginRequestDto>>(),
                    Mock.Of<IValidator<ChangeLoginRequestDto>>(),
                    messages.Object,
                    Mock.Of<IErrorGetLocalizationService>())),
            Mock.Of<IAppLogger>());
    }

    [Test]
    public async Task LoginAsync_WhenCacheHits_ShouldReturnFullDtoWithoutWriting()
    {
        // Cenário: Vínculo identificado no banco, último login recente e entrada em cache.
        // Objetivo: DTO completo (vínculos, senha, e-mail, criação e termos) sem releitura nem UpdateAsync.
        var identity = CreateUser(DateTime.UtcNow.AddMinutes(-3));
        SetupIdentity(identity);
        SetupEntry();

        var response = await LoginAsync();

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            var dto = response.Data!.User;
            dto.LinkedProviders.Should().Equal(ExternalIdentityProvider.Google);
            dto.HasPassword.Should().BeTrue();
            dto.HasEmail.Should().BeTrue();
            dto.CreatedAt.Should().Be(identity.CreatedAt);
            dto.AcceptedTermsVersion.Should().NotBeNull();
            _userRepo.Verify(r => r.GetByIdWithExternalLoginsAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()), Times.Never);
            _userRepo.Verify(r => r.UpdateAsync(It.IsAny<UserKink>(), It.IsAny<CancellationToken>()), Times.Never);
        }
    }

    [Test]
    public async Task LoginAsync_WhenLinkWasRemovedAndEntryExists_ShouldNotSignIntoTheCachedAccount()
    {
        // Cenário: Vínculo removido no banco com a entrada da conta ainda no cache.
        // Objetivo: O cache não é consultado e a conta antiga não recebe sessão.
        SetupEntry();
        _userRepo.Setup(r => r.AddAsync(It.IsAny<UserKink>(), It.IsAny<CancellationToken>()))
            .ThrowsAsync(new InvalidOperationException("new-account-path"));

        var response = await LoginAsync();

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeFalse();
            _authCache.Verify(c => c.TryGetAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()), Times.Never);
            _refreshRepo.Verify(r => r.AddAsync(It.IsAny<UserKinkRefreshToken>(), It.IsAny<CancellationToken>()), Times.Never);
        }
    }

    [Test]
    public async Task LoginAsync_WhenAccountIsInactive_ShouldReturn403WithoutCache()
    {
        // Cenário: Conta inativa com vínculo válido.
        // Objetivo: 403 sem ler nem gravar o cache.
        var identity = CreateUser(DateTime.UtcNow);
        identity.Deactivate();
        SetupIdentity(identity);
        SetupEntry();
        _userRepo.Setup(r => r.GetByIdWithExternalLoginsAsync(UserId, It.IsAny<CancellationToken>())).ReturnsAsync(identity);

        var response = await LoginAsync();

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(403);
            _authCache.Verify(c => c.TryGetAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()), Times.Never);
            _authCache.Verify(c => c.SetAsync(It.IsAny<UserKink>(), It.IsAny<CancellationToken>()), Times.Never);
        }
    }

    [Test]
    public async Task LoginAsync_WhenCacheMisses_ShouldSignInByFullReadAndCache()
    {
        // Cenário: Vínculo identificado sem entrada em cache.
        // Objetivo: Seguir o caminho completo, atualizar e gravar o cache.
        var tracked = CreateUser(DateTime.UtcNow);
        tracked.ExternalLogins.Add(new UserKinkExternalLogin { Provider = ExternalIdentityProvider.Google });
        SetupIdentity(CreateUser(DateTime.UtcNow));
        _userRepo.Setup(r => r.GetByIdWithExternalLoginsAsync(UserId, It.IsAny<CancellationToken>())).ReturnsAsync(tracked);

        var response = await LoginAsync();

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            _userRepo.Verify(r => r.UpdateAsync(tracked, It.IsAny<CancellationToken>()), Times.Once);
            _authCache.Verify(c => c.SetAsync(tracked, It.IsAny<CancellationToken>()), Times.Once);
        }
    }

    [Test]
    public async Task LoginAsync_WhenLastLoginIsStaleAndEntryExists_ShouldIgnoreEntryUpdateAndCacheAgain()
    {
        // Cenário: LastLoginAt acima de 15 minutos com entrada presente.
        // Objetivo: Não usar a entrada, atualizar LastLoginAt e regravar o cache.
        var lastLogin = DateTime.UtcNow.AddMinutes(-16);
        var tracked = CreateUser(lastLogin);
        tracked.ExternalLogins.Add(new UserKinkExternalLogin { Provider = ExternalIdentityProvider.Google });
        SetupIdentity(CreateUser(lastLogin));
        SetupEntry();
        _userRepo.Setup(r => r.GetByIdWithExternalLoginsAsync(UserId, It.IsAny<CancellationToken>())).ReturnsAsync(tracked);

        var response = await LoginAsync();

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            tracked.LastLoginAt.Should().BeAfter(DateTime.UtcNow.AddMinutes(-1));
            _authCache.Verify(c => c.TryGetAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()), Times.Never);
            _userRepo.Verify(r => r.UpdateAsync(tracked, It.IsAny<CancellationToken>()), Times.Once);
            _authCache.Verify(c => c.SetAsync(tracked, It.IsAny<CancellationToken>()), Times.Once);
        }
    }

    private Task<SmartCoreHub.Core.SDK.Domain.DTOs.Common.ServiceResponse<ExternalLoginResponseDto>> LoginAsync() =>
        _sut.LoginAsync(ExternalIdentityProvider.Google, new ExternalLoginRequestDto("id-tok"));

    private void SetupIdentity(UserKink identity) =>
        _userRepo.Setup(r => r.GetIdentityByExternalSubjectHashesAsync(
                ExternalIdentityProvider.Google,
                It.IsAny<IReadOnlyCollection<string>>(),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(identity);

    private void SetupEntry() =>
        _authCache.Setup(c => c.TryGetAsync(UserId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new AuthIdentityCacheEntry(
                UserId,
                [ExternalIdentityProvider.Google],
                new AuthTermsCacheSummary(
                    TermsConsentType.TermsOfUse,
                    TermsConsentVersionType.V1_0_0,
                    true,
                    true,
                    DateTime.UtcNow.AddDays(-1))));

    private static UserKink CreateUser(DateTime lastLoginAt)
    {
        var user = new UserKink
        {
            Id = UserId,
            PasswordHash = "$2a$11$hash",
            EmailHash = "legacy",
            IsActive = true,
            CreatedAt = DateTime.UtcNow.AddDays(-10),
            LastLoginAt = lastLoginAt
        };
        user.SetLogin("ext-user");
        return user;
    }
}
