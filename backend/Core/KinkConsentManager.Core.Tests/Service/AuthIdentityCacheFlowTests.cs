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
using KinkConsentManager.Core.Infrastructure.Caching;
using KinkConsentManager.Core.Infrastructure.Caching.MultiTier;
using KinkConsentManager.Core.Service.API.DI;
using KinkConsentManager.Core.Service.Mappings;
using KinkConsentManager.Core.Service.Security;
using KinkConsentManager.Core.Service.Services;
using KinkConsentManager.Core.Tests.Infrastructure;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Moq;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Application.Transactions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.DTOs.Entities;
using SmartCoreHub.Core.SDK.Domain.Interfaces;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Compression;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Localization;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;
using SmartCoreHub.Core.SDK.Domain.Security.Protection;
using SmartCoreHub.Core.SDK.Domain.ValueObjects;
using SmartCoreHub.Core.SDK.Infrastructure.Helpers.Security;
using SmartCoreHub.Core.SDK.Service.Compression.DI;
using SmartCoreHub.Core.SDK.Domain.Security.Cryptography;
using SmartCoreHub.Core.SDK.Infrastructure.Caching.Common;

namespace KinkConsentManager.Core.Tests.Service;

/// <summary>
/// Fluxos completos de autenticação com o perfil <c>AuthIdentityLookup</c> ligado e o serviço de cache real.
/// </summary>
[TestFixture]
public sealed class AuthIdentityCacheFlowTests
{
    private const long UserId = 61;
    private const string ValidPassword = "StrongPassword123!";
    private const string EmailAddress = "alice@example.com";
    private const string CurrentTermsVersion = "1.1.0";
    private static readonly string BcryptHash = PasswordHasherFactory.GetHasher(PasswordAlgorithm.Bcrypt).HashPassword(ValidPassword);

    private Mock<IUserKinkRepository> _userRepo = null!;
    private Mock<IUserKinkAcceptedTermRepository> _termRepo = null!;
    private Mock<IUserIdentityProtectionService> _identityProtection = null!;
    private Mock<IAccountEmailDispatchService> _emailDispatch = null!;
    private Mock<IJwtTokenService> _jwt = null!;
    private Mock<IValidationMessageService> _messages = null!;
    private ISmartCoreHubMapper _mapper = null!;

    [SetUp]
    public void SetUp()
    {
        _userRepo = new Mock<IUserKinkRepository>();
        _termRepo = new Mock<IUserKinkAcceptedTermRepository>();
        _identityProtection = new Mock<IUserIdentityProtectionService>();
        _emailDispatch = new Mock<IAccountEmailDispatchService>();
        _jwt = new Mock<IJwtTokenService>();
        _jwt.Setup(j => j.GenerateSecureRefreshToken()).Returns(("raw-rt", "hash-rt"));
        _jwt.Setup(j => j.GenerateAccessToken(It.IsAny<UserKink>())).Returns("jwt-access");
        _messages = new Mock<IValidationMessageService>();
        _messages.Setup(m => m.GetMessage(It.IsAny<string>(), It.IsAny<string>())).Returns("ok");

        var realMapper = new KinkConsentManagerMapperlyMapper();
        var mapper = new Mock<ISmartCoreHubMapper>();
        mapper.Setup(m => m.Map<UserKinkDto>(It.IsAny<UserKink>()))
            .Returns((object source) => realMapper.MapToUserKinkDto((UserKink)source));
        _mapper = mapper.Object;

        Email? parsedEmail = new Email(EmailAddress);
        _identityProtection.Setup(p => p.TryParseEmail(EmailAddress, out parsedEmail)).Returns(true);
        _identityProtection.Setup(p => p.ComputePepperedEmailHashes(It.IsAny<Email>())).Returns(["pepper"]);
        _identityProtection.Setup(p => p.ComputeLegacyEmailHash(It.IsAny<Email>())).Returns("legacy");
        _identityProtection.Setup(p => p.ComputeLoginBlindIndexes("alice")).Returns(["blind"]);
        _identityProtection.Setup(p => p.ComputeExternalSubjectHashes(ExternalIdentityProvider.Google, "sub-123")).Returns(["sub-hash"]);
        _identityProtection.Setup(p => p.HydrateLogin(It.IsAny<UserKink?>())).Returns((UserKink? u) => u);
    }

    [Test]
    public async Task AcceptTermsAsync_WhenEntryHasOldAcceptance_ShouldMakeNextLoginReturnAccepted()
    {
        // Cenário: Entrada em cache com aceite antigo e aceite vigente já gravado no banco.
        // Objetivo: Aceitar de novo não grava, mas descarta a entrada; o login seguinte devolve os Termos aceitos.
        var identityCache = CreateRealMemoryCache();
        await identityCache.SetAsync(CreateUser(TermsConsentVersionType.V1_0_0));
        SetupDatabase(CreateUser(TermsConsentVersionType.V1_1_0));
        _termRepo.Setup(r => r.RecordAcceptanceAsync(It.IsAny<UserKinkAcceptedTerm>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new UserKinkAcceptedTerm
            {
                ConsentVersion = TermsConsentVersionType.V1_1_0,
                IsActive = true,
                AcceptedAtUtc = DateTime.UtcNow.AddDays(-1)
            });
        var authentication = CreateAuthenticationService(identityCache);

        var stale = await LoginAsync(authentication, "alice");
        var accept = await CreateAccountService(identityCache).AcceptTermsAsync(UserId, new AcceptTermsRequestDto(true));
        var fresh = await LoginAsync(authentication, "alice");
        var cached = await LoginAsync(authentication, "alice");

        using (Assert.EnterMultipleScope())
        {
            stale.Data!.User.HasAcceptedCurrentTerms.Should().BeFalse();
            accept.Success.Should().BeTrue();
            fresh.Data!.User.HasAcceptedCurrentTerms.Should().BeTrue();
            cached.Data!.User.HasAcceptedCurrentTerms.Should().BeTrue();
            // Uma releitura pelo aceite e uma pelo primeiro login sem entrada; o último login usa o cache.
            _userRepo.Verify(r => r.GetByIdWithExternalLoginsAsync(UserId, It.IsAny<CancellationToken>()), Times.Exactly(2));
        }
    }

    [TestCase(false)]
    [TestCase(true)]
    public async Task LoginAsync_WhenCacheEngineFailsOnReadAndWrite_ShouldStillSignIn(bool canceled)
    {
        // Cenário: Motor de cache lançando na leitura e na gravação (falha ou cancelamento vindo do SDK).
        // Objetivo: Login por senha e externo concluem pelo banco.
        Exception failure = canceled ? new OperationCanceledException() : new TimeoutException();
        var engine = new Mock<IResilientMultiTierCacheService>();
        engine.Setup(e => e.TryGetAsync<AuthIdentityCacheEntry>(It.IsAny<string>(), It.IsAny<string>(), It.IsAny<CancellationToken>()))
            .ThrowsAsync(failure);
        engine.Setup(e => e.SetAsync(It.IsAny<string>(), It.IsAny<string>(), It.IsAny<AuthIdentityCacheEntry>(), It.IsAny<CancellationToken>()))
            .ThrowsAsync(failure);
        var identityCache = new AuthIdentityCacheService(engine.Object, CreateEnabledResolver());
        var user = CreateUser(TermsConsentVersionType.V1_1_0);
        user.ExternalLogins.Add(new UserKinkExternalLogin { Provider = ExternalIdentityProvider.Google });
        SetupDatabase(user);

        var byPassword = await LoginAsync(CreateAuthenticationService(identityCache), "alice");
        var byProvider = await CreateExternalService(identityCache)
            .LoginAsync(ExternalIdentityProvider.Google, new ExternalLoginRequestDto("id-tok"));

        using (Assert.EnterMultipleScope())
        {
            byPassword.Success.Should().BeTrue();
            byProvider.Success.Should().BeTrue();
            engine.Verify(
                e => e.TryGetAsync<AuthIdentityCacheEntry>(It.IsAny<string>(), It.IsAny<string>(), It.IsAny<CancellationToken>()),
                Times.Exactly(2));
            engine.Verify(
                e => e.SetAsync(It.IsAny<string>(), It.IsAny<string>(), It.IsAny<AuthIdentityCacheEntry>(), It.IsAny<CancellationToken>()),
                Times.Exactly(2));
        }
    }

    [Test]
    public async Task LoginAsync_WhenAccountIsPendingAndProfileEnabled_ShouldResendActivationAndReturn403()
    {
        // Cenário: Conta pendente, perfil ligado, login por e-mail com senha correta.
        // Objetivo: Reenviar a ativação gravando a entidade sem relações e responder 403.
        var identity = CreateUser(null);
        identity.Deactivate();
        _userRepo.Setup(r => r.GetIdentityByEmailHashesAsync(It.IsAny<IReadOnlyCollection<string>>(), "legacy", It.IsAny<CancellationToken>()))
            .ReturnsAsync(identity);
        _emailDispatch.Setup(e => e.SendActivationAsync(
                EmailAddress, It.IsAny<string>(), "raw-activation", It.IsAny<string?>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new AccountEmailDispatchResult(true));

        var response = await LoginAsync(CreateAuthenticationService(CreateRealMemoryCache()), EmailAddress);

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(403);
            identity.ActivationTokenHash.Should().Be("hash-activation");
            _userRepo.Verify(r => r.UpdateAsync(identity, It.IsAny<CancellationToken>()), Times.Once);
            _emailDispatch.VerifyAll();
        }
    }

    private static Task<ServiceResponse<LoginResponseDto>> LoginAsync(AuthenticationService sut, string identifier) =>
        sut.LoginAsync(new LoginDto { LoginOrEmail = identifier, Password = ValidPassword });

    private void SetupDatabase(UserKink full)
    {
        _userRepo.Setup(r => r.GetIdentityByLoginBlindIndexesAsync(It.IsAny<IReadOnlyCollection<string>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(() => CreateUser(null));
        _userRepo.Setup(r => r.GetIdentityByExternalSubjectHashesAsync(
                ExternalIdentityProvider.Google, It.IsAny<IReadOnlyCollection<string>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(() => CreateUser(null));
        _userRepo.Setup(r => r.GetByIdWithExternalLoginsAsync(UserId, It.IsAny<CancellationToken>())).ReturnsAsync(full);
    }

    private static UserKink CreateUser(TermsConsentVersionType? terms)
    {
        var user = new UserKink { Id = UserId, PasswordHash = BcryptHash, IsActive = true, LastLoginAt = DateTime.UtcNow };
        user.SetLogin("alice");
        if (terms is { } version)
        {
            user.AcceptedTerm = new UserKinkAcceptedTerm { ConsentVersion = version, IsActive = true, AcceptedAtUtc = DateTime.UtcNow };
        }

        return user;
    }

    private static IMultiTierCacheProfileResolver CreateEnabledResolver()
    {
        var options = new MultiTierCacheOptions();
        options.Defaults.Protection.CryptographyKey = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
        options.Defaults.L2Distributed.Enabled = false;
        return MultiTierCacheProfileResolver.CreateStatic(options);
    }

    private static AuthIdentityCacheService CreateRealMemoryCache()
    {
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { ["Compression:Algorithm"] = "Zstd" })
            .Build();
        var services = new ServiceCollection();
        services.AddSingleton<IConfiguration>(configuration);
        services.AddCompressionServices();
        services.AddApplicationCompression(configuration);
        using var provider = services.BuildServiceProvider();
        var transform = new CachePayloadTransformService(
            provider.GetRequiredService<ICompressionService>(),
            new CryptoService(configuration, new CryptoAdapterFactory()));
        var resolver = CreateEnabledResolver();
        var engine = new ResilientMultiTierCacheService(
            new TestCacheService(),
            resolver,
            new MultiTierCacheResiliencePolicyRegistry(),
            payloadTransformService: transform);

        return new AuthIdentityCacheService(engine, resolver);
    }

    private static IValidator<T> Valid<T>()
    {
        var validator = new Mock<IValidator<T>>();
        validator.Setup(v => v.ValidateAsync(It.IsAny<T>(), It.IsAny<CancellationToken>())).ReturnsAsync(new ValidationResult());
        return validator.Object;
    }

    private static TokenConfigurationDto CreateTokenConfig() =>
        new()
        {
            Issuer = "issuer",
            Audience = "audience",
            Secret = Convert.ToBase64String(RandomNumberGenerator.GetBytes(64)),
            Minutes = 60,
            DaysToExpiry = 7
        };

    private static TermsOfUseOptions CreateTermsOptions() =>
        new() { CurrentVersion = CurrentTermsVersion, MinimumRequiredVersion = CurrentTermsVersion };

    private AccountService CreateAccountService(IAuthIdentityCacheService identityCache) =>
        new(
            new AccountPersistenceDependencies(
                _userRepo.Object,
                Mock.Of<IUserKinkRefreshTokenRepository>(),
                Mock.Of<ISharedChecklistCacheService>(),
                new AccountTermsDependencies(_termRepo.Object, Options.Create(CreateTermsOptions())),
                _mapper,
                identityCache),
            new AccountValidationDependencies(
                Valid<ChangePasswordRequestDto>(),
                Valid<DeleteAccountRequestDto>(),
                _messages.Object,
                Mock.Of<IErrorGetLocalizationService>(),
                Valid<AcceptTermsRequestDto>()),
            new AccountExternalIdentityDependencies(
                Mock.Of<IExternalIdentityService>(),
                Mock.Of<IUserKinkExternalLoginRepository>(),
                _identityProtection.Object),
            Mock.Of<IAppLogger>());

    private ExternalAuthenticationService CreateExternalService(IAuthIdentityCacheService identityCache)
    {
        var externalIdentity = new Mock<IExternalIdentityService>();
        externalIdentity.Setup(s => s.ValidateAsync(ExternalIdentityProvider.Google, "id-tok", It.IsAny<CancellationToken>()))
            .ReturnsAsync(ExternalIdentityValidationResult.Success(
                new ExternalIdentityPrincipal(ExternalIdentityProvider.Google, "sub-123", DateTimeOffset.UtcNow)));
        var issuer = new UserSessionIssuer(_jwt.Object, CreateTokenConfig(), Mock.Of<IUserKinkRefreshTokenRepository>(), _mapper);

        return new ExternalAuthenticationService(
            new ExternalAuthenticationDependencies(
                new ExternalAuthenticationPersistenceDependencies(
                    _userRepo.Object,
                    Mock.Of<IUserKinkExternalLoginRepository>(),
                    Mock.Of<IUserKinkRefreshTokenRepository>(),
                    Mock.Of<IExecutionStrategyTransactionExecutor>(),
                    authIdentityCache: identityCache),
                new ExternalAuthenticationSecurityDependencies(externalIdentity.Object, issuer, _jwt.Object, _identityProtection.Object),
                new ExternalAuthenticationValidationDependencies(
                    Valid<ExternalLoginRequestDto>(),
                    Valid<LinkExternalLoginRequestDto>(),
                    Valid<ChangeLoginRequestDto>(),
                    _messages.Object,
                    Mock.Of<IErrorGetLocalizationService>())),
            Mock.Of<IAppLogger>());
    }

    private AuthenticationService CreateAuthenticationService(IAuthIdentityCacheService identityCache)
    {
        var tokenGenerator = new Mock<IOpaqueTokenGenerator>();
        tokenGenerator.Setup(g => g.Generate()).Returns(("raw-activation", "hash-activation"));
        var passwordValidator = new Mock<IValidator<PasswordVerificationInput>>();
        passwordValidator.Setup(v => v.Validate(It.IsAny<PasswordVerificationInput>())).Returns(new ValidationResult());

        return new AuthenticationService(
            new AuthenticationPersistenceDependencies(
                _userRepo.Object,
                Mock.Of<IUserKinkRefreshTokenRepository>(),
                Mock.Of<IExecutionStrategyTransactionExecutor>(),
                identityCache),
            new AuthenticationSecurityDependencies(
                _jwt.Object,
                CreateTokenConfig(),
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
                _emailDispatch.Object,
                tokenGenerator.Object,
                Mock.Of<IRandomPasswordGenerator>(),
                Options.Create(new AccountActivationOptions()),
                Options.Create(new PasswordRecoveryOptions()),
                Options.Create(CreateTermsOptions())),
            new AuthenticationAccountValidationDependencies(
                Valid<ActivateAccountRequestDto>(),
                Valid<ResendActivationRequestDto>(),
                Valid<ForgotPasswordRequestDto>(),
                Valid<ResetPasswordWithTemporaryRequestDto>()),
            _mapper,
            Mock.Of<IAppLogger>());
    }
}
