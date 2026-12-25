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
using Microsoft.Extensions.Options;
using Moq;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Application.Transactions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.DTOs.Entities;
using SmartCoreHub.Core.SDK.Domain.Interfaces;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Localization;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;
using SmartCoreHub.Core.SDK.Domain.Security.Protection;
using SmartCoreHub.Core.SDK.Infrastructure.Helpers.Security;

namespace KinkConsentManager.Core.Tests.Service;

[TestFixture]
public sealed class AuthIdentityCacheLifecycleTests
{
    private const string ValidPassword = "StrongPassword123!";
    private static readonly string BcryptHash = PasswordHasherFactory.GetHasher(PasswordAlgorithm.Bcrypt).HashPassword(ValidPassword);

    [Test]
    public async Task LoginAsync_WhenPasswordIdentityCacheHitWithinThrottle_ShouldSkipDbLookupAndUserUpdate()
    {
        // Cenário: Cache hit em AuthIdentityLookup com LastLoginAt há 2 min (< 15 min throttle).
        // Objetivo: Não consultar UserKinks nem chamar UpdateAsync, emitindo sessão JWT normalmente.
        var userRepo = new Mock<IUserKinkRepository>();
        var refreshRepo = new Mock<IUserKinkRefreshTokenRepository>();
        var authCache = new Mock<IAuthIdentityCacheService>();
        var identityProtection = new Mock<IUserIdentityProtectionService>();
        var jwtService = new Mock<IJwtTokenService>();
        var cleanupScheduler = new Mock<IRefreshTokenCleanupScheduler>();
        var mapper = new Mock<ISmartCoreHubMapper>();
        var logger = new Mock<IAppLogger>();
        var messages = new Mock<IValidationMessageService>();
        var errors = new Mock<IErrorGetLocalizationService>();
        var tx = new Mock<IExecutionStrategyTransactionExecutor>();

        var cachedUser = new UserKink
        {
            Id = 15,
            PayloadId = Guid.NewGuid(),
            LoginProtected = "KCM1:login",
            LoginBlindIndex = "blind-15",
            PasswordHash = BcryptHash,
            IsActive = true,
            LastLoginAt = DateTime.UtcNow.AddMinutes(-2)
        };
        cachedUser.SetLogin("alice");

        identityProtection.Setup(p => p.ComputeLoginBlindIndexes("alice")).Returns(["blind-15"]);
        identityProtection.Setup(p => p.HydrateLogin(It.IsAny<UserKink?>())).Returns((UserKink? u) => u);
        authCache.Setup(c => c.TryGetByLoginBlindIndexAsync("blind-15", It.IsAny<CancellationToken>()))
            .ReturnsAsync(cachedUser);
        jwtService.Setup(j => j.GenerateSecureRefreshToken()).Returns(("raw-rt", "hash-rt"));
        jwtService.Setup(j => j.GenerateAccessToken(It.IsAny<UserKink>())).Returns("jwt-access");
        refreshRepo.Setup(r => r.AddAsync(It.IsAny<UserKinkRefreshToken>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkRefreshToken rt, CancellationToken _) => rt);
        mapper.Setup(m => m.Map<UserKinkDto>(It.IsAny<UserKink>()))
            .Returns(new UserKinkDto(15, "alice", true, DateTime.UtcNow, DateTime.UtcNow));
        messages.Setup(m => m.GetMessage(It.IsAny<string>(), It.IsAny<string>())).Returns("ok");

        var loginValidator = new Mock<IValidator<LoginDto>>();
        loginValidator.Setup(v => v.ValidateAsync(It.IsAny<LoginDto>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new ValidationResult());
        var pwdValidator = new Mock<IValidator<PasswordVerificationInput>>();
        pwdValidator.Setup(v => v.Validate(It.IsAny<PasswordVerificationInput>())).Returns(new ValidationResult());

        var sut = new AuthenticationService(
            new AuthenticationPersistenceDependencies(userRepo.Object, refreshRepo.Object, tx.Object, authCache.Object),
            new AuthenticationSecurityDependencies(jwtService.Object, CreateTokenConfig(), cleanupScheduler.Object, identityProtection.Object),
            new AuthenticationValidationDependencies(
                Mock.Of<IValidator<RegisterUserKinkRequestDto>>(),
                loginValidator.Object,
                Mock.Of<IValidator<RefreshTokenDto>>(),
                pwdValidator.Object,
                messages.Object,
                errors.Object),
            new AuthenticationAccountDependencies(
                Mock.Of<IAccountEmailDispatchService>(),
                Mock.Of<IOpaqueTokenGenerator>(),
                Mock.Of<IRandomPasswordGenerator>(),
                Options.Create(new AccountActivationOptions()),
                Options.Create(new PasswordRecoveryOptions()),
                Options.Create(new TermsOfUseOptions())),
            new AuthenticationAccountValidationDependencies(
                Mock.Of<IValidator<ActivateAccountRequestDto>>(),
                Mock.Of<IValidator<ResendActivationRequestDto>>(),
                Mock.Of<IValidator<ForgotPasswordRequestDto>>(),
                Mock.Of<IValidator<ResetPasswordWithTemporaryRequestDto>>()),
            mapper.Object,
            logger.Object);

        var response = await sut.LoginAsync(new LoginDto { LoginOrEmail = "alice", Password = ValidPassword });

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            response.Data!.AccessToken.Should().Be("jwt-access");
            userRepo.Verify(r => r.GetByLoginBlindIndexesAsync(It.IsAny<IReadOnlyCollection<string>>(), It.IsAny<CancellationToken>()), Times.Never);
            userRepo.Verify(r => r.UpdateAsync(It.IsAny<UserKink>(), It.IsAny<CancellationToken>()), Times.Never);
            refreshRepo.Verify(r => r.AddAsync(It.IsAny<UserKinkRefreshToken>(), It.IsAny<CancellationToken>()), Times.Once);
        }
    }

    [Test]
    public async Task ExternalLoginAsync_WhenExternalCacheHitWithinThrottle_ShouldSkipBothDbSelectsAndUpdate()
    {
        // Cenário: Cache hit externo Google com LastLoginAt há 3 min (< 15 min throttle).
        // Objetivo: Emitir sessão sem consultar ExternalLogins nem UserKinks e sem executar UpdateAsync.
        var externalIdentity = new Mock<IExternalIdentityService>();
        var userRepo = new Mock<IUserKinkRepository>();
        var extRepo = new Mock<IUserKinkExternalLoginRepository>();
        var refreshRepo = new Mock<IUserKinkRefreshTokenRepository>();
        var tx = new Mock<IExecutionStrategyTransactionExecutor>();
        var sessionIssuer = new Mock<IUserSessionIssuer>();
        var jwtService = new Mock<IJwtTokenService>();
        var identityProtection = new Mock<IUserIdentityProtectionService>();
        var authCache = new Mock<IAuthIdentityCacheService>();
        var validator = new Mock<IValidator<ExternalLoginRequestDto>>();
        var messages = new Mock<IValidationMessageService>();
        var errors = new Mock<IErrorGetLocalizationService>();
        var logger = new Mock<IAppLogger>();

        validator.Setup(v => v.ValidateAsync(It.IsAny<ExternalLoginRequestDto>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new ValidationResult());
        externalIdentity.Setup(s => s.ValidateAsync(ExternalIdentityProvider.Google, "id-tok", It.IsAny<CancellationToken>()))
            .ReturnsAsync(ExternalIdentityValidationResult.Success(
                new ExternalIdentityPrincipal(ExternalIdentityProvider.Google, "sub-123", DateTimeOffset.UtcNow)));
        identityProtection.Setup(p => p.ComputeExternalSubjectHashes(ExternalIdentityProvider.Google, "sub-123"))
            .Returns(["hash-sub-123"]);
        identityProtection.Setup(p => p.HydrateLogin(It.IsAny<UserKink?>())).Returns((UserKink? u) => u);
        authCache.Setup(c => c.TryGetExternalIdentityAsync(ExternalIdentityProvider.Google, "hash-sub-123", It.IsAny<CancellationToken>()))
            .ReturnsAsync(new AuthExternalLoginCacheEntry(
                UserKinkId: 22,
                ExternalLoginId: 8,
                Provider: ExternalIdentityProvider.Google,
                ProviderSubjectHash: "hash-sub-123",
                ProviderSubjectHashVersion: 1,
                PayloadId: Guid.NewGuid(),
                ProtectionFormat: 1,
                KekVersion: 1,
                LoginProtected: "KCM1:ext",
                LoginBlindIndex: "blind-22",
                IsActive: true,
                AccountKind: AccountKind.General,
                PlanTier: PlanTier.Free,
                LastLoginAt: DateTime.UtcNow.AddMinutes(-3),
                LastUsedAtUtc: DateTime.UtcNow.AddMinutes(-3)));
        sessionIssuer.Setup(i => i.IssueAsync(It.IsAny<UserKink>(), It.IsAny<string?>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new LoginResponseDto(
                "ext-jwt",
                "ext-rt",
                DateTime.UtcNow.AddHours(1),
                DateTime.UtcNow.AddDays(7),
                new UserKinkDto(22, "ext", true, DateTime.UtcNow, DateTime.UtcNow)));
        messages.Setup(m => m.GetMessage(It.IsAny<string>(), It.IsAny<string>())).Returns("ok");

        var deps = new ExternalAuthenticationDependencies(
            new ExternalAuthenticationPersistenceDependencies(userRepo.Object, extRepo.Object, refreshRepo.Object, tx.Object, null, null, authCache.Object),
            new ExternalAuthenticationSecurityDependencies(externalIdentity.Object, sessionIssuer.Object, jwtService.Object, identityProtection.Object),
            new ExternalAuthenticationValidationDependencies(
                validator.Object,
                Mock.Of<IValidator<LinkExternalLoginRequestDto>>(),
                Mock.Of<IValidator<ChangeLoginRequestDto>>(),
                messages.Object,
                errors.Object));

        var sut = new ExternalAuthenticationService(deps, logger.Object);
        var response = await sut.LoginAsync(ExternalIdentityProvider.Google, new ExternalLoginRequestDto("id-tok"));

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            response.Data!.AccessToken.Should().Be("ext-jwt");
            extRepo.Verify(r => r.GetByProviderSubjectHashesAsync(It.IsAny<ExternalIdentityProvider>(), It.IsAny<IReadOnlyCollection<string>>(), It.IsAny<CancellationToken>()), Times.Never);
            userRepo.Verify(r => r.GetByIdWithExternalLoginsAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()), Times.Never);
            userRepo.Verify(r => r.UpdateAsync(It.IsAny<UserKink>(), It.IsAny<CancellationToken>()), Times.Never);
        }
    }

    [Test]
    public async Task ChangePasswordAndDeleteAccount_ShouldInvalidateAuthIdentityCacheAfterCommit()
    {
        // Cenário: RN-02 / RN-03 — Alteração de senha e exclusão LGPD com AuthIdentityCache configurado.
        // Objetivo: Garantir que ambos invalidem o cache de autenticação (incluindo links externos no delete).
        var userRepo = new Mock<IUserKinkRepository>();
        var refreshRepo = new Mock<IUserKinkRefreshTokenRepository>();
        var shareCache = new Mock<ISharedChecklistCacheService>();
        var extRepo = new Mock<IUserKinkExternalLoginRepository>();
        var authCache = new Mock<IAuthIdentityCacheService>();
        var messages = new Mock<IValidationMessageService>();
        var errors = new Mock<IErrorGetLocalizationService>();
        var logger = new Mock<IAppLogger>();

        var user = new UserKink
        {
            Id = 50,
            LoginBlindIndex = "blind-50",
            EmailHash = "email-50",
            EmailHashPeppered = "pepper-50",
            PasswordHash = BcryptHash,
            IsActive = true
        };

        userRepo.Setup(r => r.GetByIdAsync(50, It.IsAny<CancellationToken>())).ReturnsAsync(user);
        userRepo.Setup(r => r.UpdateAsync(user, It.IsAny<CancellationToken>())).ReturnsAsync(user);
        userRepo.Setup(r => r.HardDeleteWithCascadeAsync(50, It.IsAny<CancellationToken>())).ReturnsAsync([Guid.NewGuid()]);
        extRepo.Setup(r => r.ListByUserAsync(50, It.IsAny<CancellationToken>()))
            .ReturnsAsync([new UserKinkExternalLogin { Id = 1, UserKinkId = 50, Provider = ExternalIdentityProvider.Google, ProviderSubjectHash = "sub-50" }]);
        messages.Setup(m => m.GetMessage(It.IsAny<string>(), It.IsAny<string>())).Returns("ok");

        var changePwdValidator = new Mock<IValidator<ChangePasswordRequestDto>>();
        changePwdValidator.Setup(v => v.ValidateAsync(It.IsAny<ChangePasswordRequestDto>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new ValidationResult());
        var deleteValidator = new Mock<IValidator<DeleteAccountRequestDto>>();
        deleteValidator.Setup(v => v.ValidateAsync(It.IsAny<DeleteAccountRequestDto>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new ValidationResult());

        var sut = new AccountService(
            new AccountPersistenceDependencies(
                userRepo.Object,
                refreshRepo.Object,
                shareCache.Object,
                new AccountTermsDependencies(),
                authIdentityCache: authCache.Object),
            new AccountValidationDependencies(changePwdValidator.Object, deleteValidator.Object, messages.Object, errors.Object),
            new AccountExternalIdentityDependencies(Mock.Of<IExternalIdentityService>(), extRepo.Object, Mock.Of<IUserIdentityProtectionService>()),
            logger.Object);

        var changeResp = await sut.ChangePasswordAsync(50, new ChangePasswordRequestDto(ValidPassword, "NewStrongPassword456!", "NewStrongPassword456!"));
        user.PasswordHash = BcryptHash;
        var deleteResp = await sut.DeleteAccountAsync(50, new DeleteAccountRequestDto(ValidPassword, "DELETE"));

        using (Assert.EnterMultipleScope())
        {
            changeResp.Success.Should().BeTrue();
            deleteResp.Success.Should().BeTrue();
            authCache.Verify(
                c => c.InvalidateUserAsync(
                    "blind-50",
                    It.Is<IEnumerable<string?>>(e => e.Contains("pepper-50") && e.Contains("email-50")),
                    null,
                    CancellationToken.None),
                Times.Once);
            authCache.Verify(
                c => c.InvalidateUserAsync(
                    "blind-50",
                    It.Is<IEnumerable<string?>>(e => e.Contains("pepper-50") && e.Contains("email-50")),
                    It.Is<IEnumerable<(ExternalIdentityProvider Provider, string ProviderSubjectHash)>>(l =>
                        l != null && l.Any(x => x.Provider == ExternalIdentityProvider.Google && x.ProviderSubjectHash == "sub-50")),
                    CancellationToken.None),
                Times.Once);
        }
    }

    private static TokenConfigurationDto CreateTokenConfig() =>
        new TokenConfigurationDto
        {
            Issuer = "issuer",
            Audience = "audience",
            Secret = Convert.ToBase64String(RandomNumberGenerator.GetBytes(64)),
            Minutes = 60,
            DaysToExpiry = 7
        };
}
