using System.Security.Cryptography;
using FluentValidation;
using FluentValidation.Results;
using KinkConsentManager.Core.Domain.DTOs.Account;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Options;
using KinkConsentManager.Core.Domain.Validators.Authentication;
using KinkConsentManager.Core.Service.Security;
using KinkConsentManager.Core.Service.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Moq;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Application.Transactions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.Security.Protection;
using SmartCoreHub.Core.SDK.Domain.DTOs.Entities;
using SmartCoreHub.Core.SDK.Domain.Interfaces;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Localization;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;
using SmartCoreHub.Core.SDK.Domain.ValueObjects;
using SmartCoreHub.Core.SDK.Infrastructure.Helpers.Security;

namespace KinkConsentManager.Core.Tests.Service;

/// <summary>
/// Invalidação do cache por usuário: acontece só depois de o banco confirmar a mutação.
/// </summary>
[TestFixture]
public sealed class AuthIdentityCacheLifecycleTests
{
    private const long UserId = 50;
    private const string ValidPassword = "StrongPassword123!";
    private const string NewPassword = "NewStrongPassword456!";
    private const string EmailAddress = "alice@example.com";
    private static readonly string BcryptHash = PasswordHasherFactory.GetHasher(PasswordAlgorithm.Bcrypt).HashPassword(ValidPassword);

    private Mock<IUserKinkRepository> _userRepo = null!;
    private Mock<IUserKinkRefreshTokenRepository> _refreshRepo = null!;
    private Mock<IUserKinkExternalLoginRepository> _linkRepo = null!;
    private Mock<IUserKinkAcceptedTermRepository> _termRepo = null!;
    private Mock<IAuthIdentityCacheService> _authCache = null!;
    private Mock<IUserIdentityProtectionService> _identityProtection = null!;
    private Mock<IExternalIdentityService> _externalIdentity = null!;
    private Mock<IExecutionStrategyTransactionExecutor> _transaction = null!;
    private Mock<IValidationMessageService> _messages = null!;
    private UserKink _user = null!;

    [SetUp]
    public void SetUp()
    {
        _userRepo = new Mock<IUserKinkRepository>();
        _refreshRepo = new Mock<IUserKinkRefreshTokenRepository>();
        _linkRepo = new Mock<IUserKinkExternalLoginRepository>();
        _termRepo = new Mock<IUserKinkAcceptedTermRepository>();
        _authCache = new Mock<IAuthIdentityCacheService>();
        _identityProtection = new Mock<IUserIdentityProtectionService>();
        _externalIdentity = new Mock<IExternalIdentityService>();
        _transaction = new Mock<IExecutionStrategyTransactionExecutor>();
        _messages = new Mock<IValidationMessageService>();
        _messages.Setup(m => m.GetMessage(It.IsAny<string>(), It.IsAny<string>())).Returns("ok");
        _messages.Setup(m => m.GetMessage(It.IsAny<string>(), It.IsAny<string>(), It.IsAny<object[]>())).Returns("ok");

        _user = new UserKink { Id = UserId, PasswordHash = BcryptHash, IsActive = true };
        _user.SetLogin("alice");
        _userRepo.Setup(r => r.GetByIdAsync(UserId, It.IsAny<CancellationToken>())).ReturnsAsync(_user);
        _userRepo.Setup(r => r.GetByIdWithExternalLoginsAsync(UserId, It.IsAny<CancellationToken>())).ReturnsAsync(_user);
        _userRepo.Setup(r => r.HardDeleteWithCascadeAsync(UserId, It.IsAny<CancellationToken>())).ReturnsAsync([]);

        _identityProtection.Setup(p => p.HydrateLogin(It.IsAny<UserKink?>())).Returns((UserKink? u) => u);
        _identityProtection.Setup(p => p.ReadLogin(It.IsAny<UserKink>())).Returns((UserKink u) => u.Login);
        _identityProtection.Setup(p => p.ComputeLoginBlindIndexes(It.IsAny<string>())).Returns(["blind"]);
        _identityProtection.Setup(p => p.ComputeExternalSubjectHashes(It.IsAny<ExternalIdentityProvider>(), It.IsAny<string>())).Returns(["sub-hash"]);
        _identityProtection.Setup(p => p.ComputePepperedEmailHashes(It.IsAny<Email>())).Returns(["pepper"]);
        _identityProtection.Setup(p => p.ComputeLegacyEmailHash(It.IsAny<Email>())).Returns("legacy");
        _externalIdentity.Setup(s => s.ValidateAsync(ExternalIdentityProvider.Google, "id-tok", It.IsAny<CancellationToken>()))
            .ReturnsAsync(ExternalIdentityValidationResult.Success(
                new ExternalIdentityPrincipal(ExternalIdentityProvider.Google, "sub-123", DateTimeOffset.UtcNow)));
        _transaction.Setup(t => t.ExecuteAsync(
                It.IsAny<Func<CancellationToken, Task<bool>>>(),
                It.IsAny<Func<bool, bool>?>(),
                It.IsAny<CancellationToken>()))
            .Returns((Func<CancellationToken, Task<bool>> operation, Func<bool, bool>? _, CancellationToken ct) => operation(ct));
    }

    [TestCase(false)]
    [TestCase(true)]
    public async Task DeleteAccountAsync_ShouldInvalidateOnlyWhenDatabaseConfirms(bool databaseFails)
    {
        // Cenário: Exclusão definitiva com e sem falha no banco.
        // Objetivo: Invalidar só após a exclusão confirmada, sem listar vínculos.
        if (databaseFails)
        {
            _userRepo.Setup(r => r.HardDeleteWithCascadeAsync(UserId, It.IsAny<CancellationToken>())).ThrowsAsync(new DbUpdateException());
        }

        var response = await CreateAccountService().DeleteAccountAsync(UserId, new DeleteAccountRequestDto(ValidPassword, "DELETE"));

        AssertOutcome(response.Success, databaseFails);
        _linkRepo.Verify(r => r.ListByUserAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [TestCase(false)]
    [TestCase(true)]
    public async Task ChangePasswordAsync_ShouldInvalidateOnlyWhenDatabaseConfirms(bool databaseFails)
    {
        // Cenário: Troca de senha com e sem falha no banco.
        // Objetivo: Invalidar só após o UpdateAsync.
        SetupUpdate(databaseFails);

        var response = await ChangePasswordAsync();

        AssertOutcome(response, databaseFails);
    }

    [Test]
    public async Task ChangePasswordAsync_WhenSessionRevocationFails_ShouldStillInvalidate()
    {
        // Cenário: Senha gravada e revogação de sessões falhando.
        // Objetivo: O cache é invalidado antes da revogação.
        SetupRevocationFailure();

        var response = await ChangePasswordAsync();

        AssertOutcome(response, databaseFails: false, expectedSuccess: false);
    }

    [TestCase(false)]
    [TestCase(true)]
    public async Task ResetPasswordAsync_ShouldInvalidateOnlyWhenDatabaseConfirms(bool databaseFails)
    {
        // Cenário: Redefinição por senha temporária com e sem falha no banco.
        // Objetivo: Invalidar só após o UpdateAsync.
        ArrangeTemporaryPassword();
        SetupUpdate(databaseFails);

        var response = await ResetPasswordAsync();

        AssertOutcome(response, databaseFails);
    }

    [Test]
    public async Task ResetPasswordAsync_WhenSessionRevocationFails_ShouldStillInvalidate()
    {
        // Cenário: Senha redefinida e revogação de sessões falhando.
        // Objetivo: O cache é invalidado antes da revogação.
        ArrangeTemporaryPassword();
        SetupRevocationFailure();

        var response = await ResetPasswordAsync();

        AssertOutcome(response, databaseFails: false, expectedSuccess: false);
    }

    [TestCase(false)]
    [TestCase(true)]
    public async Task ActivateAccountAsync_ShouldInvalidateOnlyWhenDatabaseConfirms(bool databaseFails)
    {
        // Cenário: Ativação de conta pendente com e sem falha no banco.
        // Objetivo: Invalidar só após o UpdateAsync.
        _user.Deactivate();
        _user.ActivationTokenExpiresAtUtc = DateTime.UtcNow.AddHours(1);
        _userRepo.Setup(r => r.GetByActivationTokenHashAsync("token-hash", It.IsAny<CancellationToken>())).ReturnsAsync(_user);
        SetupUpdate(databaseFails);

        var response = await CreateAuthenticationService().ActivateAccountAsync(new ActivateAccountRequestDto("token"));

        AssertOutcome(response.Success, databaseFails);
    }

    [TestCase(false)]
    [TestCase(true)]
    public async Task LinkAsync_ShouldInvalidateOnlyWhenDatabaseConfirms(bool databaseFails)
    {
        // Cenário: Vínculo de provedor com e sem falha no banco.
        // Objetivo: Invalidar só após o AddAsync.
        if (databaseFails)
        {
            _linkRepo.Setup(r => r.AddAsync(It.IsAny<UserKinkExternalLogin>(), It.IsAny<CancellationToken>())).ThrowsAsync(new DbUpdateException());
        }

        var response = await CreateExternalAccountService().LinkAsync(
            UserId, ExternalIdentityProvider.Google, new LinkExternalLoginRequestDto("id-tok"));

        AssertOutcome(response.Success, databaseFails);
    }

    [TestCase(false)]
    [TestCase(true)]
    public async Task UnlinkAsync_ShouldInvalidateOnlyWhenDatabaseConfirms(bool databaseFails)
    {
        // Cenário: Desvínculo com e sem falha no banco.
        // Objetivo: Invalidar só após a transação confirmada.
        ArrangeLinkRemoval(databaseFails);

        var response = await CreateExternalAccountService().UnlinkAsync(UserId, ExternalIdentityProvider.Google, "refresh");

        AssertOutcome(response.Success, databaseFails);
    }

    [TestCase(false)]
    [TestCase(true)]
    public async Task UnlinkAllAsync_ShouldInvalidateOnlyWhenDatabaseConfirms(bool databaseFails)
    {
        // Cenário: Desvínculo total com e sem falha no banco.
        // Objetivo: Invalidar só após a transação confirmada.
        ArrangeLinkRemoval(databaseFails);

        var response = await CreateExternalAccountService().UnlinkAllAsync(UserId, "refresh");

        AssertOutcome(response.Success, databaseFails);
    }

    [TestCase(false)]
    [TestCase(true)]
    public async Task ChangeLoginAsync_ShouldInvalidateOnceOnlyWhenDatabaseConfirms(bool databaseFails)
    {
        // Cenário: Troca de login com e sem falha no banco.
        // Objetivo: Uma única invalidação após o UpdateAsync.
        SetupUpdate(databaseFails);

        var response = await CreateExternalAccountService().ChangeLoginAsync(UserId, new ChangeLoginRequestDto("alice_new"));

        AssertOutcome(response.Success, databaseFails);
    }

    [TestCase(false)]
    [TestCase(true)]
    public async Task AcceptTermsAsync_ShouldInvalidateOnlyWhenDatabaseConfirms(bool databaseFails)
    {
        // Cenário: Aceite gravado com e sem falha no banco.
        // Objetivo: Invalidar só quando o aceite for gravado.
        var setup = _termRepo.Setup(r => r.RecordAcceptanceAsync(It.IsAny<UserKinkAcceptedTerm>(), It.IsAny<CancellationToken>()));
        if (databaseFails)
        {
            setup.ThrowsAsync(new DbUpdateException());
        }
        else
        {
            setup.ReturnsAsync((UserKinkAcceptedTerm t, CancellationToken _) => t);
        }

        var response = await CreateAccountService().AcceptTermsAsync(UserId, new AcceptTermsRequestDto(true));

        AssertOutcome(response.Success, databaseFails);
    }

    [Test]
    public async Task AcceptTermsAsync_WhenNothingIsWritten_ShouldStillInvalidate()
    {
        // Cenário: Aceite da mesma versão já gravado.
        // Objetivo: Sucesso sem gravação também invalida, para descartar uma entrada com aceite antigo.
        _termRepo.Setup(r => r.RecordAcceptanceAsync(It.IsAny<UserKinkAcceptedTerm>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkAcceptedTerm t, CancellationToken _) =>
                new UserKinkAcceptedTerm { ConsentVersion = t.ConsentVersion, AcceptedAtUtc = t.AcceptedAtUtc.AddDays(-1) });

        var response = await CreateAccountService().AcceptTermsAsync(UserId, new AcceptTermsRequestDto(true));

        AssertOutcome(response.Success, databaseFails: false);
    }

    [TestCase(false)]
    [TestCase(true)]
    public async Task AcceptTermsAsync_WhenRefused_ShouldNotInvalidate(bool accountGone)
    {
        // Cenário: Validação recusada ou conta que sumiu antes de gravar.
        // Objetivo: Falha não invalida.
        var validator = new Mock<IValidator<AcceptTermsRequestDto>>();
        var failures = accountGone ? [] : new List<ValidationFailure> { new("Accepted", "required") };
        validator.Setup(v => v.ValidateAsync(It.IsAny<AcceptTermsRequestDto>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new ValidationResult(failures));
        var errors = new Mock<IErrorGetLocalizationService>();

        var response = await CreateAccountService(validator.Object, errors.Object)
            .AcceptTermsAsync(UserId, new AcceptTermsRequestDto(true));

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeFalse();
            _authCache.Verify(c => c.InvalidateUserAsync(It.IsAny<long>()), Times.Never);
        }
    }

    private void AssertOutcome(bool success, bool databaseFails, bool? expectedSuccess = null)
    {
        using (Assert.EnterMultipleScope())
        {
            success.Should().Be(expectedSuccess ?? !databaseFails);
            _authCache.Verify(c => c.InvalidateUserAsync(UserId), databaseFails ? Times.Never() : Times.Once());
        }
    }

    private void SetupUpdate(bool fails)
    {
        if (fails)
        {
            _userRepo.Setup(r => r.UpdateAsync(It.IsAny<UserKink>(), It.IsAny<CancellationToken>())).ThrowsAsync(new InvalidOperationException("db"));
        }
    }

    private void SetupRevocationFailure() =>
        _refreshRepo.Setup(r => r.RevokeAllActiveByUserKinkIdAsync(UserId, It.IsAny<DateTime>(), It.IsAny<CancellationToken>()))
            .ThrowsAsync(new TimeoutException());

    private void ArrangeTemporaryPassword()
    {
        _user.TemporaryPasswordHash = BcryptHash;
        _user.TemporaryPasswordExpiresAtUtc = DateTime.UtcNow.AddMinutes(10);
        _userRepo.Setup(r => r.GetByEmailHashesAsync(It.IsAny<IReadOnlyCollection<string>>(), "legacy", It.IsAny<CancellationToken>()))
            .ReturnsAsync(_user);
    }

    private void ArrangeLinkRemoval(bool databaseFails)
    {
        _user.ExternalLogins.Add(new UserKinkExternalLogin { UserKinkId = UserId, Provider = ExternalIdentityProvider.Google });
        if (databaseFails)
        {
            _linkRepo.Setup(r => r.RemoveAsync(It.IsAny<UserKinkExternalLogin>(), It.IsAny<CancellationToken>())).ThrowsAsync(new DbUpdateException());
        }
    }

    private async Task<bool> ChangePasswordAsync() =>
        (await CreateAccountService().ChangePasswordAsync(
            UserId, new ChangePasswordRequestDto(ValidPassword, NewPassword, NewPassword))).Success;

    private async Task<bool> ResetPasswordAsync() =>
        (await CreateAuthenticationService().ResetPasswordWithTemporaryAsync(
            new ResetPasswordWithTemporaryRequestDto(EmailAddress, ValidPassword, NewPassword, NewPassword))).Success;

    private static IValidator<T> Valid<T>()
    {
        var validator = new Mock<IValidator<T>>();
        validator.Setup(v => v.ValidateAsync(It.IsAny<T>(), It.IsAny<CancellationToken>())).ReturnsAsync(new ValidationResult());
        return validator.Object;
    }

    private static ISmartCoreHubMapper CreateMapper()
    {
        var mapper = new Mock<ISmartCoreHubMapper>();
        mapper.Setup(m => m.Map<UserKinkDto>(It.IsAny<UserKink>()))
            .Returns(new UserKinkDto(UserId, "alice", true, DateTime.UtcNow, DateTime.UtcNow));
        return mapper.Object;
    }

    private AccountService CreateAccountService(
        IValidator<AcceptTermsRequestDto>? termsValidator = null,
        IErrorGetLocalizationService? errorLocalization = null) =>
        new(
            new AccountPersistenceDependencies(
                _userRepo.Object,
                _refreshRepo.Object,
                Mock.Of<ISharedChecklistCacheService>(),
                new AccountTermsDependencies(_termRepo.Object),
                CreateMapper(),
                _authCache.Object),
            new AccountValidationDependencies(
                Valid<ChangePasswordRequestDto>(),
                Valid<DeleteAccountRequestDto>(),
                _messages.Object,
                errorLocalization ?? Mock.Of<IErrorGetLocalizationService>(),
                termsValidator ?? Valid<AcceptTermsRequestDto>()),
            new AccountExternalIdentityDependencies(_externalIdentity.Object, _linkRepo.Object, _identityProtection.Object),
            Mock.Of<IAppLogger>());

    private ExternalLoginAccountService CreateExternalAccountService()
    {
        var linkingOptions = new Mock<IOptionsMonitor<ExternalLinkingOptions>>();
        linkingOptions.Setup(o => o.CurrentValue).Returns(new ExternalLinkingOptions());
        return new ExternalLoginAccountService(
            new ExternalAuthenticationDependencies(
                new ExternalAuthenticationPersistenceDependencies(
                    _userRepo.Object,
                    _linkRepo.Object,
                    _refreshRepo.Object,
                    _transaction.Object,
                    authIdentityCache: _authCache.Object),
                new ExternalAuthenticationSecurityDependencies(
                    _externalIdentity.Object,
                    Mock.Of<IUserSessionIssuer>(),
                    Mock.Of<IJwtTokenService>(),
                    _identityProtection.Object),
                new ExternalAuthenticationValidationDependencies(
                    Valid<ExternalLoginRequestDto>(),
                    Valid<LinkExternalLoginRequestDto>(),
                    Valid<ChangeLoginRequestDto>(),
                    _messages.Object,
                    Mock.Of<IErrorGetLocalizationService>())),
            CreateMapper(),
            Mock.Of<IAppLogger>(),
            linkingOptions.Object,
            Mock.Of<IAccountService>());
    }

    private AuthenticationService CreateAuthenticationService()
    {
        var tokenGenerator = new Mock<IOpaqueTokenGenerator>();
        tokenGenerator.Setup(g => g.ComputeHash("token")).Returns("token-hash");
        var emailDispatch = new Mock<IAccountEmailDispatchService>();
        var passwordValidator = new Mock<IValidator<PasswordVerificationInput>>();
        passwordValidator.Setup(v => v.Validate(It.IsAny<PasswordVerificationInput>())).Returns(new ValidationResult());

        return new AuthenticationService(
            new AuthenticationPersistenceDependencies(_userRepo.Object, _refreshRepo.Object, _transaction.Object, _authCache.Object),
            new AuthenticationSecurityDependencies(
                Mock.Of<IJwtTokenService>(),
                new TokenConfigurationDto
                {
                    Issuer = "issuer",
                    Audience = "audience",
                    Secret = Convert.ToBase64String(RandomNumberGenerator.GetBytes(64)),
                    Minutes = 60,
                    DaysToExpiry = 7
                },
                Mock.Of<IRefreshTokenCleanupScheduler>(),
                _identityProtection.Object),
            new AuthenticationValidationDependencies(
                Valid<RegisterUserKinkRequestDto>(),
                Valid<LoginDto>(),
                Valid<RefreshTokenDto>(),
                passwordValidator.Object,
                _messages.Object,
                Mock.Of<IErrorGetLocalizationService>()),
            new AuthenticationAccountDependencies(
                emailDispatch.Object,
                tokenGenerator.Object,
                Mock.Of<IRandomPasswordGenerator>(),
                Options.Create(new AccountActivationOptions()),
                Options.Create(new PasswordRecoveryOptions()),
                Options.Create(new TermsOfUseOptions())),
            new AuthenticationAccountValidationDependencies(
                Valid<ActivateAccountRequestDto>(),
                Valid<ResendActivationRequestDto>(),
                Valid<ForgotPasswordRequestDto>(),
                Valid<ResetPasswordWithTemporaryRequestDto>()),
            CreateMapper(),
            Mock.Of<IAppLogger>());
    }
}
