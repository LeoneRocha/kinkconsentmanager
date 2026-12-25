using System.Security.Cryptography;
using FluentValidation;
using FluentValidation.Results;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Entities;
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
using SmartCoreHub.Core.SDK.Domain.Security.Protection;
using SmartCoreHub.Core.SDK.Domain.ValueObjects;
using SmartCoreHub.Core.SDK.Infrastructure.Helpers.Security;

namespace KinkConsentManager.Core.Tests.Service;

[TestFixture]
public sealed class AuthenticationServiceLoginPathTests
{
    private const string ValidPassword = "StrongPassword123!";
    private const string EmailAddress = "alice@example.com";
    private static readonly string BcryptHash = PasswordHasherFactory.GetHasher(PasswordAlgorithm.Bcrypt).HashPassword(ValidPassword);

    private Mock<IUserKinkRepository> _userRepo = null!;
    private Mock<IUserKinkRefreshTokenRepository> _refreshRepo = null!;
    private Mock<IAuthIdentityCacheService> _authCache = null!;
    private Mock<IUserIdentityProtectionService> _identityProtection = null!;
    private Mock<IValidator<PasswordVerificationInput>> _passwordValidator = null!;
    private AuthenticationService _sut = null!;

    [SetUp]
    public void SetUp()
    {
        _userRepo = new Mock<IUserKinkRepository>();
        _refreshRepo = new Mock<IUserKinkRefreshTokenRepository>();
        _authCache = new Mock<IAuthIdentityCacheService>();
        _identityProtection = new Mock<IUserIdentityProtectionService>();
        _passwordValidator = new Mock<IValidator<PasswordVerificationInput>>();

        var jwtService = new Mock<IJwtTokenService>();
        jwtService.Setup(j => j.GenerateSecureRefreshToken()).Returns(("raw-rt", "hash-rt"));
        jwtService.Setup(j => j.GenerateAccessToken(It.IsAny<UserKink>())).Returns("jwt-access");
        var mapper = new Mock<ISmartCoreHubMapper>();
        mapper.Setup(m => m.Map<UserKinkDto>(It.IsAny<UserKink>()))
            .Returns(new UserKinkDto(15, "alice", true, DateTime.UtcNow, DateTime.UtcNow));
        var messages = new Mock<IValidationMessageService>();
        messages.Setup(m => m.GetMessage(It.IsAny<string>(), It.IsAny<string>())).Returns("ok");
        var loginValidator = new Mock<IValidator<LoginDto>>();
        loginValidator.Setup(v => v.ValidateAsync(It.IsAny<LoginDto>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new ValidationResult());
        _passwordValidator.Setup(v => v.Validate(It.IsAny<PasswordVerificationInput>())).Returns(new ValidationResult());

        var email = new Email(EmailAddress);
        Email? parsedEmail = email;
        _identityProtection.Setup(p => p.TryParseEmail(EmailAddress, out parsedEmail)).Returns(true);
        _identityProtection.Setup(p => p.ComputePepperedEmailHashes(It.IsAny<Email>())).Returns(["pepper-2", "pepper-1"]);
        _identityProtection.Setup(p => p.ComputeLegacyEmailHash(It.IsAny<Email>())).Returns("legacy");
        _identityProtection.Setup(p => p.ComputeLoginBlindIndexes("alice")).Returns(["blind-15"]);
        _identityProtection.Setup(p => p.HydrateLogin(It.IsAny<UserKink?>())).Returns((UserKink? u) => u);

        _sut = new AuthenticationService(
            new AuthenticationPersistenceDependencies(
                _userRepo.Object,
                _refreshRepo.Object,
                Mock.Of<IExecutionStrategyTransactionExecutor>(),
                _authCache.Object),
            new AuthenticationSecurityDependencies(
                jwtService.Object,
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
                Mock.Of<IValidator<RegisterUserKinkRequestDto>>(),
                loginValidator.Object,
                Mock.Of<IValidator<RefreshTokenDto>>(),
                _passwordValidator.Object,
                messages.Object,
                Mock.Of<IErrorGetLocalizationService>()),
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
            Mock.Of<IAppLogger>());
    }

    [Test]
    public async Task LoginAsync_WhenEmailIsNotCached_ShouldQueryCacheThenDatabaseAndCacheTheUpdatedUser()
    {
        // Cenário: Login por e-mail sem entrada em cache.
        // Objetivo: Consultar hashes com pepper antes do legado, depois o banco, gravando LastLoginAt antes do cache.
        var user = CreateUser(lastLoginAt: null);
        var calls = new List<string>();
        _authCache.Setup(c => c.TryGetByEmailHashAsync(It.IsAny<string>(), It.IsAny<CancellationToken>()))
            .Callback<string, CancellationToken>((hash, _) => calls.Add($"cache:{hash}"));
        _userRepo.Setup(r => r.GetByEmailHashesAsync(It.IsAny<IReadOnlyCollection<string>>(), "legacy", It.IsAny<CancellationToken>()))
            .Callback(() => calls.Add("db"))
            .ReturnsAsync(user);
        _userRepo.Setup(r => r.UpdateAsync(user, It.IsAny<CancellationToken>()))
            .Callback(() => calls.Add("update"))
            .ReturnsAsync(user);
        _authCache.Setup(c => c.SetPasswordIdentityAsync(user, It.IsAny<CancellationToken>()))
            .Callback(() => calls.Add("set"));

        var response = await LoginAsync(EmailAddress, ValidPassword);

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            calls.Should().Equal("cache:pepper-2", "cache:pepper-1", "cache:legacy", "db", "update", "set");
            user.LastLoginAt.Should().NotBeNull();
        }
    }

    [Test]
    public async Task LoginAsync_WhenCachedUserIsOutsideThrottle_ShouldReloadUpdateAndCacheTheTrackedUser()
    {
        // Cenário: Cache hit com LastLoginAt fora da janela de 15 minutos.
        // Objetivo: Reler o usuário rastreado e gravar no cache a instância atualizada.
        SetupCachedLogin(CreateUser(DateTime.UtcNow.AddHours(-1)));
        var tracked = CreateUser(DateTime.UtcNow.AddHours(-1));
        _userRepo.Setup(r => r.GetByIdAsync(15, It.IsAny<CancellationToken>())).ReturnsAsync(tracked);

        var response = await LoginAsync("alice", ValidPassword);

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            tracked.LastLoginAt.Should().BeAfter(DateTime.UtcNow.AddMinutes(-1));
            _userRepo.Verify(r => r.UpdateAsync(tracked, It.IsAny<CancellationToken>()), Times.Once);
            _authCache.Verify(c => c.SetPasswordIdentityAsync(tracked, It.IsAny<CancellationToken>()), Times.Once);
        }
    }

    [TestCase(true)]
    [TestCase(false)]
    public async Task LoginAsync_WhenCachedUserIsGoneOrInactiveInDatabase_ShouldReturn401WithoutSession(bool exists)
    {
        // Cenário: Entrada em cache obsoleta para usuário removido ou desativado.
        // Objetivo: 401 sem atualizar usuário, sem gravar cache e sem refresh token.
        SetupCachedLogin(CreateUser(DateTime.UtcNow.AddHours(-1)));
        var tracked = CreateUser(null);
        tracked.Deactivate();
        _userRepo.Setup(r => r.GetByIdAsync(15, It.IsAny<CancellationToken>())).ReturnsAsync(exists ? tracked : null);

        var response = await LoginAsync("alice", ValidPassword);

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(401);
            _userRepo.Verify(r => r.UpdateAsync(It.IsAny<UserKink>(), It.IsAny<CancellationToken>()), Times.Never);
            _authCache.Verify(c => c.SetPasswordIdentityAsync(It.IsAny<UserKink>(), It.IsAny<CancellationToken>()), Times.Never);
            _refreshRepo.Verify(r => r.AddAsync(It.IsAny<UserKinkRefreshToken>(), It.IsAny<CancellationToken>()), Times.Never);
        }
    }

    [TestCase("unknown")]
    [TestCase("not-an@email")]
    [TestCase(EmailAddress)]
    [TestCase("alice")]
    public async Task LoginAsync_WhenThereIsNoUserOrNoPassword_ShouldStillVerifyAgainstDummyHash(string identifier)
    {
        // Cenário: Identificador inexistente, e-mail inválido, e-mail sem conta ou conta sem senha.
        // Objetivo: Executar uma verificação de senha com hash dummy (anti-enumeração).
        _identityProtection.Setup(p => p.ComputeLoginBlindIndexes("unknown")).Returns([]);
        var passwordless = CreateUser(null);
        passwordless.PasswordHash = null;
        _userRepo.Setup(r => r.GetByLoginBlindIndexesAsync(It.IsAny<IReadOnlyCollection<string>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(passwordless);

        var response = await LoginAsync(identifier, ValidPassword);

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(401);
            _passwordValidator.Verify(
                v => v.Validate(It.Is<PasswordVerificationInput>(i => i.Password == ValidPassword && i.Hash.StartsWith("$2"))),
                Times.Once);
        }
    }

    private Task<ServiceResponse<LoginResponseDto>> LoginAsync(
        string identifier,
        string password) =>
        _sut.LoginAsync(new LoginDto { LoginOrEmail = identifier, Password = password });

    private void SetupCachedLogin(UserKink cached) =>
        _authCache.Setup(c => c.TryGetByLoginBlindIndexAsync("blind-15", It.IsAny<CancellationToken>()))
            .ReturnsAsync(cached);

    private static UserKink CreateUser(DateTime? lastLoginAt)
    {
        var user = new UserKink
        {
            Id = 15,
            PasswordHash = BcryptHash,
            IsActive = true,
            LastLoginAt = lastLoginAt
        };
        user.SetLogin("alice");
        return user;
    }
}
