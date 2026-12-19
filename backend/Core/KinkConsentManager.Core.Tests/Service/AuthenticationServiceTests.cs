using System.Globalization;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Cryptography;
using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.DTOs.Compression;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Models;
using KinkConsentManager.Core.Domain.Options;
using KinkConsentManager.Core.Domain.Security;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;
using KinkConsentManager.Core.Domain.Validators.Authentication;
using KinkConsentManager.Core.Infrastructure.Data;
using KinkConsentManager.Core.Service.Localization;
using KinkConsentManager.Core.Service.Mappings;
using KinkConsentManager.Core.Service.Security;
using KinkConsentManager.Core.Service.Services;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Moq;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Application.Transactions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.DTOs.Entities;
using SmartCoreHub.Core.SDK.Domain.Interfaces;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Compression;
using SmartCoreHub.Core.SDK.Domain.ValueObjects;
using SmartCoreHub.Core.SDK.Infrastructure.DependencyInjection;
using SmartCoreHub.Core.SDK.Infrastructure.Helpers.Security;
using SmartCoreHub.Core.SDK.Infrastructure.Security;
using SmartCoreHub.Core.SDK.Service.Compression.DI;
using SmartCoreHub.Core.SDK.Service.Security;
using SmartCoreHub.Core.SDK.Domain.Security.Protection;
using SmartCoreHub.Core.SDK.Service.Security.Protection;

namespace KinkConsentManager.Core.Tests.Service;

[TestFixture]
public sealed class AuthenticationServiceTests
{
    private const string TestSecret = "KinkConsentManager_AuthService_Tests_Signing_Key_64_Bytes_Minimum!!";

    private ServiceProvider _serviceProvider = null!;
    private Mock<IUserKinkRepository> _userRepositoryMock = null!;
    private Mock<ITermsDocumentService> _termsDocumentsMock = null!;
    private Mock<IUserKinkRefreshTokenRepository> _refreshTokenRepositoryMock = null!;
    private Mock<IExecutionStrategyTransactionExecutor> _transactionExecutorMock = null!;
    private Mock<IRefreshTokenCleanupScheduler> _refreshTokenCleanupSchedulerMock = null!;
    private Mock<IAccountEmailDispatchService> _emailDispatchMock = null!;
    private OpaqueTokenGenerator _activationTokenGenerator = null!;
    private IUserIdentityProtectionService _identityProtection = null!;
    private JwtTokenService? _jwtTokenService;
    private AuthenticationService _sut = null!;

    private JwtTokenService JwtTokens =>
        _jwtTokenService ?? throw new InvalidOperationException("JwtTokenService was not initialized.");

    [SetUp]
    public void SetUp()
    {
        var tokenConfig = new TokenConfigurationDto
        {
            Secret = TestSecret,
            Issuer = "KinkConsentManager.API",
            Audience = "KinkConsentManager.Client",
            Minutes = 60,
            DaysToExpiry = 7
        };

        _userRepositoryMock = new Mock<IUserKinkRepository>();
        _termsDocumentsMock = new Mock<ITermsDocumentService>();
        _refreshTokenRepositoryMock = new Mock<IUserKinkRefreshTokenRepository>();
        _transactionExecutorMock = new Mock<IExecutionStrategyTransactionExecutor>();
        _transactionExecutorMock
            .Setup(t => t.ExecuteAsync(
                It.IsAny<Func<CancellationToken, Task<bool>>>(),
                It.IsAny<Func<bool, bool>?>(),
                It.IsAny<CancellationToken>()))
            .Returns((Func<CancellationToken, Task<bool>> operation, Func<bool, bool>? _, CancellationToken ct) => operation(ct));
        _refreshTokenCleanupSchedulerMock = new Mock<IRefreshTokenCleanupScheduler>();
        _emailDispatchMock = new Mock<IAccountEmailDispatchService>();
        _emailDispatchMock
            .Setup(d => d.SendActivationAsync(
                It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string?>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new AccountEmailDispatchResult(true, 202));
        _emailDispatchMock
            .Setup(d => d.SendTemporaryPasswordAsync(
                It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string?>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new AccountEmailDispatchResult(true, 202));
        _emailDispatchMock
            .Setup(d => d.SendPasswordChangedConfirmationAsync(
                It.IsAny<string>(), It.IsAny<string>(), It.IsAny<DateTime>(), It.IsAny<string?>(), It.IsAny<string?>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new AccountEmailDispatchResult(true, 202));
        _activationTokenGenerator = new OpaqueTokenGenerator();

        var services = new ServiceCollection();
        services.AddLogging();
        services.AddSmartCoreHubFunctionalMessages(
            options =>
            {
                options.DefaultCulture = new CultureInfo("en-US");
                options.SupportedCultures = new List<CultureInfo>
                {
                    new("en-US"),
                    new("pt-BR")
                };
            },
            typeof(KinkConsentManagerDbContext).Assembly,
            "KinkConsentManager.Core.Infrastructure.Localization.Resources");
        services.AddKinkConsentManagerMapper();
        services.AddScoped<IValidationMessageService, ValidationMessageService>();
        services.AddScoped<IErrorGetLocalizationService>(sp =>
            (ValidationMessageService)sp.GetRequiredService<IValidationMessageService>());
        services.AddCompressionServices();
        services.AddSingleton(_userRepositoryMock.Object);
        var crypto = new CryptoKeyRingOptions
        {
            Pepper = new KeyRingOptions
            {
                CurrentVersion = 1,
                Keys = new Dictionary<string, string> { ["1"] = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)) }
            },
            Kek = new KeyRingOptions
            {
                CurrentVersion = 1,
                Keys = new Dictionary<string, string> { ["1"] = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)) }
            }
        };
        var keyProvider = new ConfigurationVersionedKeyProvider(Options.Create(crypto));
        services.AddSingleton<IVersionedKeyProvider>(keyProvider);
        services.AddSingleton<IIdentifierHasher, IdentifierHasher>();
        services.AddSingleton<EnvelopePayloadCipher>();
        services.AddSingleton(Options.Create(new ApplicationCompressionOptions()));
        services.AddSingleton<IProfilePayloadProtector, ProfilePayloadProtector>();
        services.AddSingleton<IUserIdentityProtectionService, UserIdentityProtectionService>();
        services.AddValidatorsFromAssemblyContaining<RegisterUserKinkRequestValidator>();

        _serviceProvider = services.BuildServiceProvider();

        _identityProtection = _serviceProvider.GetRequiredService<IUserIdentityProtectionService>();
        var mapper = _serviceProvider.GetRequiredService<ISmartCoreHubMapper>();
        var validationMessages = _serviceProvider.GetRequiredService<IValidationMessageService>();
        var errorLocalization = _serviceProvider.GetRequiredService<IErrorGetLocalizationService>();
        var registerValidator = _serviceProvider.GetRequiredService<IValidator<RegisterUserKinkRequestDto>>();
        var loginValidator = _serviceProvider.GetRequiredService<IValidator<LoginDto>>();
        var refreshTokenValidator = _serviceProvider.GetRequiredService<IValidator<RefreshTokenDto>>();
        var passwordVerificationValidator = _serviceProvider.GetRequiredService<IValidator<PasswordVerificationInput>>();

        var securityFactory = new SecurityTokenAdapterFactory(new ConfigurationBuilder().Build(), tokenConfig);
        _jwtTokenService = new JwtTokenService(new JwtAccessTokenService(securityFactory));

        _sut = new AuthenticationService(
            new AuthenticationPersistenceDependencies(
                _userRepositoryMock.Object,
                _refreshTokenRepositoryMock.Object,
                _transactionExecutorMock.Object),
            new AuthenticationSecurityDependencies(
                JwtTokens,
                tokenConfig,
                _refreshTokenCleanupSchedulerMock.Object,
                _identityProtection),
            new AuthenticationValidationDependencies(
                registerValidator,
                loginValidator,
                refreshTokenValidator,
                passwordVerificationValidator,
                validationMessages,
                errorLocalization),
            new AuthenticationAccountDependencies(
                _emailDispatchMock.Object,
                _activationTokenGenerator,
                new RandomPasswordGenerator(),
                Options.Create(new AccountActivationOptions()),
                Options.Create(new PasswordRecoveryOptions()),
                termsDocuments: _termsDocumentsMock.Object),
            new AuthenticationAccountValidationDependencies(
                _serviceProvider.GetRequiredService<IValidator<ActivateAccountRequestDto>>(),
                _serviceProvider.GetRequiredService<IValidator<ResendActivationRequestDto>>(),
                _serviceProvider.GetRequiredService<IValidator<ForgotPasswordRequestDto>>(),
                _serviceProvider.GetRequiredService<IValidator<ResetPasswordWithTemporaryRequestDto>>()),
            mapper,
            NullAppLogger.Instance);
    }

    [TearDown]
    public void TearDown()
    {
        _serviceProvider.Dispose();
    }

    [Test]
    public async Task RegisterAsync_WhenValidRequestAndUniqueCredentials_ShouldReturn201PendingActivationWithBcryptHashAndActivationToken()
    {
        // Cenário: Cadastro de novo usuário com dados válidos e login/e-mail ainda não utilizados.
        // Objetivo: Verificar status 201, conta inativa, hash BCrypt, token de ativação (hash SHA-256 + 24h) e e-mail enfileirado.
        UserKink? persistedEntity = null;
        string? dispatchedToken = null;
        string? dispatchedEmail = null;
        SetupActiveLoginExists("Alex_Silva", false);
        SetupActiveEmailExists("Alex.Silva@Example.com", false);
        _emailDispatchMock
            .Setup(d => d.SendActivationAsync(
                It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string?>(), It.IsAny<CancellationToken>()))
            .Callback<string, string, string, string?, CancellationToken>((email, _, token, _, _) =>
            {
                dispatchedEmail = email;
                dispatchedToken = token;
            })
            .ReturnsAsync(new AccountEmailDispatchResult(true, 202));
        _userRepositoryMock
            .Setup(r => r.AddAsync(It.IsAny<UserKink>(), It.IsAny<CancellationToken>()))
            .Callback<UserKink, CancellationToken>((u, _) =>
            {
                u.Id = 101;
                persistedEntity = u;
            })
            .ReturnsAsync((UserKink u, CancellationToken _) => u);

        var request = new RegisterUserKinkRequestDto(
            Login: "Alex_Silva",
            Email: "Alex.Silva@Example.com",
            Password: "Strong@Password1",
            ConfirmPassword: "Strong@Password1",
            AcceptTerms: true);

        var response = await _sut.RegisterAsync(request, "203.0.113.42");

        response.Success.Should().BeTrue();
        response.StatusCode.Should().Be(201);
        response.MessageKey.Should().Be(AuthenticationMessageKeys.UserRegisteredPendingActivation);
        response.Data.Should().NotBeNull();
        response.Data!.Id.Should().Be(101);
        response.Data.Login.Should().Be("Alex_Silva");
        response.Data.IsActive.Should().BeFalse();
        response.Data.HasAcceptedCurrentTerms.Should().BeTrue();
        response.Data.AcceptedTermsVersion.Should().Be("1.1.0");
        response.Data.TermsAcceptedAtUtc.Should().NotBeNull();

        persistedEntity.Should().NotBeNull();
        persistedEntity!.AcceptedTerm.Should().NotBeNull();
        var acceptedTerm = persistedEntity.AcceptedTerm!;
        acceptedTerm.ConsentType.Should().Be(TermsConsentType.TermsOfUse);
        acceptedTerm.ConsentVersion.Should().Be(TermsConsentVersionType.V1_1_0);
        acceptedTerm.Accepted.Should().BeTrue();
        acceptedTerm.AcceptedIp.Should().Be("203.0.113.42");
        acceptedTerm.Source.Should().Be(TermsAcceptanceSourceType.EmailRegistration);
        acceptedTerm.LoginSnapshot.Should().Be("Alex_Silva");
        persistedEntity!.IsActive.Should().BeFalse();
        dispatchedToken.Should().NotBeNullOrWhiteSpace();
        dispatchedEmail.Should().Be("Alex.Silva@Example.com");
        persistedEntity.ActivationTokenHash.Should().Be(_activationTokenGenerator.ComputeHash(dispatchedToken!));
        persistedEntity.ActivationTokenHash.Should().NotBe(dispatchedToken);
        persistedEntity.ActivationTokenExpiresAtUtc.Should()
            .BeCloseTo(DateTime.UtcNow.AddHours(24), TimeSpan.FromMinutes(1));
        persistedEntity.TemporaryPasswordHash.Should().BeNull();
        persistedEntity!.Login.Should().Be("Alex_Silva");
        persistedEntity.EmailHash.Should().NotBe("alex.silva@example.com");
        persistedEntity.EmailHash.Should().Be(EmailHashHelper.ComputeHash("alex.silva@example.com"));
        EmailHashHelper.VerifyEmail("Alex.Silva@Example.com", persistedEntity.EmailHash).Should().BeTrue();
        persistedEntity.PasswordHash.Should().NotBe("Strong@Password1");
        PasswordHasherFactory.GetHasher(PasswordAlgorithm.Bcrypt)
            .VerifyPassword("Strong@Password1", persistedEntity.PasswordHash)
            .Should().BeTrue();
    }

    [Test]
    public async Task RegisterAsync_WhenRequestFailsValidation_ShouldReturn400WithoutPersisting()
    {
        // Cenário: Requisição de cadastro com senha fraca e confirmação divergente.
        // Objetivo: Garantir retorno HTTP 400 com erros mapeados e nenhuma chamada aos repositórios.
        var request = new RegisterUserKinkRequestDto(
            Login: "invalid login",
            Email: "not-an-email",
            Password: "weak",
            ConfirmPassword: "other");

        var response = await _sut.RegisterAsync(request);

        response.Success.Should().BeFalse();
        response.StatusCode.Should().Be(400);
        response.MessageKey.Should().Be(ValidationMessageKeys.Failed);
        response.Errors.Should().NotBeEmpty();

        _userRepositoryMock.Verify(r => r.AddAsync(It.IsAny<UserKink>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Test]
    public async Task RegisterAsync_WhenLoginAlreadyExists_ShouldReturn409Conflict()
    {
        // Cenário: Cadastro tentando utilizar um login já existente na base.
        // Objetivo: Garantir retorno HTTP 409 com MessageKey LoginAlreadyExists.
        SetupActiveLoginExists("Alex_Silva", true);

        var request = new RegisterUserKinkRequestDto(
            Login: "Alex_Silva",
            Email: "alex@example.com",
            Password: "Strong@Password1",
            ConfirmPassword: "Strong@Password1",
            AcceptTerms: true);

        var response = await _sut.RegisterAsync(request);

        response.Success.Should().BeFalse();
        response.StatusCode.Should().Be(409);
        response.MessageKey.Should().Be(AuthenticationMessageKeys.LoginAlreadyExists);
        _userRepositoryMock.Verify(r => r.AddAsync(It.IsAny<UserKink>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Test]
    public async Task RegisterAsync_WhenEmailAlreadyExists_ShouldReturn409Conflict()
    {
        // Cenário: Cadastro com login inédito mas e-mail já cadastrado.
        // Objetivo: Garantir retorno HTTP 409 com MessageKey EmailAlreadyExists.
        SetupActiveLoginExists("Alex_Silva", false);
        SetupActiveEmailExists("alex@example.com", true);

        var request = new RegisterUserKinkRequestDto(
            Login: "Alex_Silva",
            Email: "alex@example.com",
            Password: "Strong@Password1",
            ConfirmPassword: "Strong@Password1",
            AcceptTerms: true);

        var response = await _sut.RegisterAsync(request);

        response.Success.Should().BeFalse();
        response.StatusCode.Should().Be(409);
        response.MessageKey.Should().Be(AuthenticationMessageKeys.EmailAlreadyExists);
        _userRepositoryMock.Verify(r => r.AddAsync(It.IsAny<UserKink>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Test]
    public async Task RegisterAsync_WhenBothLoginAndEmailAlreadyExist_ShouldReturn409WithBothErrors()
    {
        // Cenário: Cadastro com login e e-mail simultaneamente já cadastrados na base.
        // Objetivo: Garantir retorno HTTP 409 reportando ambos os erros de unicidade de forma independente.
        SetupActiveLoginExists("Alex_Silva", true);
        SetupActiveEmailExists("alex@example.com", true);

        var request = new RegisterUserKinkRequestDto(
            Login: "Alex_Silva",
            Email: "alex@example.com",
            Password: "Strong@Password1",
            ConfirmPassword: "Strong@Password1",
            AcceptTerms: true);

        var response = await _sut.RegisterAsync(request);

        response.Success.Should().BeFalse();
        response.StatusCode.Should().Be(409);
        response.Errors.Should().HaveCount(2);
        response.Errors.Select(e => e.MessageKey).Should().Contain(AuthenticationMessageKeys.LoginAlreadyExists);
        response.Errors.Select(e => e.MessageKey).Should().Contain(AuthenticationMessageKeys.EmailAlreadyExists);
        _userRepositoryMock.Verify(r => r.AddAsync(It.IsAny<UserKink>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [TestCase("alex_silva")]
    [TestCase("ALEX_SILVA")]
    [TestCase("alex.silva@example.com")]
    [TestCase("ALEX.SILVA@EXAMPLE.COM")]
    public async Task LoginAsync_WhenCredentialsMatchByLoginOrEmailCaseInsensitively_ShouldSucceedAndPersistTokenHash(string loginOrEmail)
    {
        // Cenário: Login bem-sucedido usando login ou e-mail com variação de caixa.
        // Objetivo: Verificar emissão de tokens, atualização de LastLoginAt e persistência do hash SHA-256 do refresh token.
        var user = CreateActiveUser(id: 55, login: "Alex_Silva", email: "alex.silva@example.com", password: "Strong@Password1");
        UserKinkRefreshToken? savedToken = null;

        SetupGetByLoginOrEmail(loginOrEmail, user);
        _userRepositoryMock
            .Setup(r => r.UpdateAsync(user, It.IsAny<CancellationToken>()))
            .ReturnsAsync(user);
        _refreshTokenRepositoryMock
            .Setup(r => r.AddAsync(It.IsAny<UserKinkRefreshToken>(), It.IsAny<CancellationToken>()))
            .Callback<UserKinkRefreshToken, CancellationToken>((t, _) => savedToken = t)
            .ReturnsAsync((UserKinkRefreshToken t, CancellationToken _) => t);

        var response = await _sut.LoginAsync(
            new LoginDto { LoginOrEmail = loginOrEmail, Password = "Strong@Password1" },
            remoteIp: "127.0.0.1");

        response.Success.Should().BeTrue();
        response.StatusCode.Should().Be(200);
        response.MessageKey.Should().Be(AuthenticationMessageKeys.LoginSuccessful);
        response.Data.Should().NotBeNull();
        response.Data!.TokenType.Should().Be("Bearer");
        response.Data.User.Id.Should().Be(55);
        user.LastLoginAt.Should().NotBeNull();

        var jwt = new JwtSecurityTokenHandler().ReadJwtToken(response.Data.AccessToken);
        jwt.Header.Alg.Should().Be("HS512");
        jwt.Claims.Should().Contain(c => c.Type == JwtRegisteredClaimNames.NameId && c.Value == "55");
        jwt.Claims.Should().Contain(c => c.Type == "login" && c.Value == "Alex_Silva");

        savedToken.Should().NotBeNull();
        savedToken!.UserKinkId.Should().Be(55);
        savedToken.CreatedByIp.Should().Be("127.0.0.1");
        savedToken.TokenHash.Should().Be(JwtTokens.ComputeTokenHash(response.Data.RefreshToken));
        savedToken.TokenHash.Should().NotBe(response.Data.RefreshToken);
    }

    [Test]
    public async Task LoginAsync_WhenPasswordIsWrong_ShouldReturn401InvalidCredentials()
    {
        // Cenário: Tentativa de login com senha incorreta para usuário ativo existente.
        // Objetivo: Retornar HTTP 401 com chave anti-enumeração InvalidCredentials.
        var user = CreateActiveUser(id: 55, login: "Alex_Silva", email: "alex@example.com", password: "Strong@Password1");
        SetupGetByLogin("Alex_Silva", user);

        var response = await _sut.LoginAsync(new LoginDto { LoginOrEmail = "Alex_Silva", Password = "Wrong@Password1" });

        response.Success.Should().BeFalse();
        response.Unauthorized.Should().BeTrue();
        response.StatusCode.Should().Be(401);
        response.MessageKey.Should().Be(AuthenticationMessageKeys.InvalidCredentials);
        _refreshTokenRepositoryMock.Verify(r => r.AddAsync(It.IsAny<UserKinkRefreshToken>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Test]
    public async Task LoginAsync_WhenUserDoesNotExist_ShouldReturn401InvalidCredentials()
    {
        // Cenário: Tentativa de login com identificador inexistente.
        // Objetivo: Retornar HTTP 401 com chave anti-enumeração InvalidCredentials.
        SetupGetByLogin("unknown_user", null);

        var response = await _sut.LoginAsync(new LoginDto { LoginOrEmail = "unknown_user", Password = "Strong@Password1" });

        response.Success.Should().BeFalse();
        response.Unauthorized.Should().BeTrue();
        response.StatusCode.Should().Be(401);
        response.MessageKey.Should().Be(AuthenticationMessageKeys.InvalidCredentials);
    }

    [Test]
    public async Task LoginAsync_WhenAccountHasNoPassword_ShouldReturn401InvalidCredentials()
    {
        // Cenário: Conta criada por identidade externa (sem senha) recebe tentativa de login por senha.
        // Objetivo: RN-EX-09 — 401 genérico (anti-enumeração) sem emissão de tokens.
        var user = new UserKink { Id = 77, IsActive = true, PasswordHash = null, EmailHash = null };
        user.SetLogin("user_ab12cd34");
        SetupGetByLogin("user_ab12cd34", user);

        var response = await _sut.LoginAsync(new LoginDto { LoginOrEmail = "user_ab12cd34", Password = "Strong@Password1" });

        response.StatusCode.Should().Be(401);
        response.MessageKey.Should().Be(AuthenticationMessageKeys.InvalidCredentials);
        _refreshTokenRepositoryMock.Verify(
            r => r.AddAsync(It.IsAny<UserKinkRefreshToken>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Test]
    public async Task LoginAsync_WhenAccountIsPendingActivationAndPasswordIsCorrect_ShouldReturn403WithoutTokens()
    {
        // Cenário: Login por login (sem e-mail) para conta pendente de ativação com senha correta.
        // Objetivo: Retornar HTTP 403 AccountPendingActivation, sem emitir tokens e sem reenvio (não há e-mail em claro).
        var user = CreateActiveUser(id: 55, login: "Alex_Silva", email: "alex@example.com", password: "Strong@Password1");
        user.Deactivate();

        SetupGetByLogin("Alex_Silva", user);

        var response = await _sut.LoginAsync(new LoginDto { LoginOrEmail = "Alex_Silva", Password = "Strong@Password1" });

        response.Success.Should().BeFalse();
        response.StatusCode.Should().Be(403);
        response.MessageKey.Should().Be(AuthenticationMessageKeys.AccountPendingActivation);
        response.Data.Should().BeNull();
        _refreshTokenRepositoryMock.Verify(r => r.AddAsync(It.IsAny<UserKinkRefreshToken>(), It.IsAny<CancellationToken>()), Times.Never);
        VerifyActivationEmailNeverSent();
    }

    [Test]
    public async Task LoginAsync_WhenAccountIsPendingAndIdentifierIsEmailWithExpiredToken_ShouldRegenerateTokenAndResend()
    {
        // Cenário: Login por e-mail para conta pendente com token expirado e senha correta.
        // Objetivo: Retornar 403, gerar novo token (hash diferente) e enfileirar novo e-mail de ativação.
        var user = CreateActiveUser(id: 55, login: "Alex_Silva", email: "alex@example.com", password: "Strong@Password1");
        user.Deactivate();
        user.ActivationTokenHash = "OLDHASH";
        user.ActivationTokenExpiresAtUtc = DateTime.UtcNow.AddHours(-1);

        SetupGetByEmail("alex@example.com", user);
        _userRepositoryMock
            .Setup(r => r.UpdateAsync(user, It.IsAny<CancellationToken>()))
            .ReturnsAsync(user);

        var response = await _sut.LoginAsync(new LoginDto { LoginOrEmail = "alex@example.com", Password = "Strong@Password1" });

        response.StatusCode.Should().Be(403);
        response.MessageKey.Should().Be(AuthenticationMessageKeys.AccountPendingActivation);
        user.ActivationTokenHash.Should().NotBe("OLDHASH");
        user.ActivationTokenExpiresAtUtc.Should().BeAfter(DateTime.UtcNow);
        _emailDispatchMock.Verify(
            d => d.SendActivationAsync("alex@example.com", "Alex_Silva", It.IsAny<string>(), It.IsAny<string?>(), It.IsAny<CancellationToken>()),
            Times.Once);
    }

    [Test]
    public async Task LoginAsync_WhenAccountIsPendingAndPasswordIsWrong_ShouldReturn401InvalidCredentials()
    {
        // Cenário: Conta pendente com senha incorreta.
        // Objetivo: Preservar anti-enumeração (401 InvalidCredentials) e não enviar e-mail.
        var user = CreateActiveUser(id: 55, login: "Alex_Silva", email: "alex@example.com", password: "Strong@Password1");
        user.Deactivate();
        SetupGetByEmail("alex@example.com", user);

        var response = await _sut.LoginAsync(new LoginDto { LoginOrEmail = "alex@example.com", Password = "Wrong@Password1" });

        response.StatusCode.Should().Be(401);
        response.MessageKey.Should().Be(AuthenticationMessageKeys.InvalidCredentials);
        VerifyActivationEmailNeverSent();
    }

    [Test]
    public async Task LoginAsync_WhenTemporaryPasswordIsPending_ShouldNotAuthenticateWithTemporaryPassword()
    {
        // Cenário: Usuário ativo com senha temporária vigente tenta logar com a senha temporária.
        // Objetivo: Garantir 401 InvalidCredentials (CA-AE-10): a temporária só vale em password/reset.
        var user = CreateActiveUser(id: 55, login: "Alex_Silva", email: "alex@example.com", password: "Strong@Password1");
        user.TemporaryPasswordHash = PasswordHasherFactory.GetHasher(PasswordAlgorithm.Bcrypt).HashPassword("Temp@Password9");
        user.TemporaryPasswordExpiresAtUtc = DateTime.UtcNow.AddMinutes(10);
        SetupGetByLogin("Alex_Silva", user);

        var response = await _sut.LoginAsync(new LoginDto { LoginOrEmail = "Alex_Silva", Password = "Temp@Password9" });

        response.StatusCode.Should().Be(401);
        response.MessageKey.Should().Be(AuthenticationMessageKeys.InvalidCredentials);
    }

    [Test]
    public async Task RegisterAsync_WhenAccountWithSameEmailIsPending_ShouldReturn409PendingActivationAndResend()
    {
        // Cenário: Recadastro com e-mail de uma conta ainda não ativada.
        // Objetivo: Retornar 409 AccountPendingActivation, não criar usuário e reenviar o link (novo token).
        var pending = CreateActiveUser(id: 77, login: "Alex_Silva", email: "alex@example.com", password: "Strong@Password1");
        pending.Deactivate();
        pending.ActivationTokenHash = "OLDHASH";
        SetupGetByEmail("alex@example.com", pending);
        _userRepositoryMock.Setup(r => r.UpdateAsync(pending, It.IsAny<CancellationToken>())).ReturnsAsync(pending);

        var response = await _sut.RegisterAsync(new RegisterUserKinkRequestDto(
            "Another_Login", "alex@example.com", "Strong@Password1", "Strong@Password1", AcceptTerms: true));

        response.Success.Should().BeFalse();
        response.StatusCode.Should().Be(409);
        response.MessageKey.Should().Be(AuthenticationMessageKeys.AccountPendingActivation);
        pending.ActivationTokenHash.Should().NotBe("OLDHASH");
        _userRepositoryMock.Verify(r => r.AddAsync(It.IsAny<UserKink>(), It.IsAny<CancellationToken>()), Times.Never);
        _emailDispatchMock.Verify(
            d => d.SendActivationAsync("alex@example.com", "Alex_Silva", It.IsAny<string>(), It.IsAny<string?>(), It.IsAny<CancellationToken>()),
            Times.Once);
    }

    [Test]
    public async Task RegisterAsync_WhenAccountWithSameLoginIsPendingWithDifferentEmail_ShouldReturn409WithoutResend()
    {
        // Cenário: Recadastro com login de conta pendente, porém com outro e-mail.
        // Objetivo: Retornar 409 AccountPendingActivation sem reenviar link (e-mail não comprova posse).
        var pending = CreateActiveUser(id: 77, login: "Alex_Silva", email: "alex@example.com", password: "Strong@Password1");
        pending.Deactivate();
        SetupGetByLogin("Alex_Silva", pending);

        var response = await _sut.RegisterAsync(new RegisterUserKinkRequestDto(
            "Alex_Silva", "other@example.com", "Strong@Password1", "Strong@Password1", AcceptTerms: true));

        response.StatusCode.Should().Be(409);
        response.MessageKey.Should().Be(AuthenticationMessageKeys.AccountPendingActivation);
        VerifyActivationEmailNeverSent();
        _userRepositoryMock.Verify(r => r.AddAsync(It.IsAny<UserKink>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Test]
    public async Task RegisterAsync_WhenActivationEmailDispatchFails_ShouldStillReturn201AndKeepUser()
    {
        // Cenário: Fila do SmartCoreHub indisponível durante o cadastro.
        // Objetivo: Usuário permanece persistido e a resposta continua 201 (RN-AE-03).
        _userRepositoryMock
            .Setup(r => r.AddAsync(It.IsAny<UserKink>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKink u, CancellationToken _) => u);
        _emailDispatchMock
            .Setup(d => d.SendActivationAsync(
                It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string?>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new AccountEmailDispatchResult(false, 503));

        var response = await _sut.RegisterAsync(new RegisterUserKinkRequestDto(
            "Alex_Silva", "alex@example.com", "Strong@Password1", "Strong@Password1", AcceptTerms: true));

        response.Success.Should().BeTrue();
        response.StatusCode.Should().Be(201);
        _userRepositoryMock.Verify(r => r.AddAsync(It.IsAny<UserKink>(), It.IsAny<CancellationToken>()), Times.Once);
    }

    [Test]
    public async Task RegisterAsync_WhenTermsLanguageIsSupported_ShouldStoreLanguageAndHashOnAcceptedTerm()
    {
        // Cenário: Cadastro informa o idioma exibido nos Termos (en-US) e o texto da versão está gravado.
        // Objetivo: O aceite do cadastro grava idioma, hash, data de publicação e o conteúdo comprimido apresentado.
        UserKink? persisted = null;
        _userRepositoryMock
            .Setup(r => r.AddAsync(It.IsAny<UserKink>(), It.IsAny<CancellationToken>()))
            .Callback<UserKink, CancellationToken>((u, _) =>
            {
                u.Id = 301;
                persisted = u;
            })
            .ReturnsAsync((UserKink u, CancellationToken _) => u);
        _termsDocumentsMock
            .Setup(s => s.ResolveEvidenceAsync(TermsConsentVersionType.V1_1_0, "en-US", It.IsAny<CancellationToken>()))
            .ReturnsAsync(new TermsAcceptanceEvidence("en-US", new string('c', 64), null, [1, 2, 3], ECompressionType.Zstd));

        var response = await _sut.RegisterAsync(new RegisterUserKinkRequestDto(
            "Lang_User", "lang.user@example.com", "Strong@Password1", "Strong@Password1",
            AcceptTerms: true, TermsVersion: "1.1.0", TermsLanguage: "en-US"));

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            persisted!.AcceptedTerm!.TermsLanguage.Should().Be("en-US");
            persisted.AcceptedTerm.TermsContentSha256.Should().Be(new string('c', 64));
            persisted.AcceptedTerm.Content!.AcceptedContentCompressed.Should().Equal(1, 2, 3);
            persisted.AcceptedTerm.Content.AcceptedContentCompression.Should().Be(ECompressionType.Zstd);
            persisted.AcceptedTerm.TermsPublishedAtUtc.Should().BeNull();
        }
    }

    [TestCase(null)]
    [TestCase("xx-XX")]
    public async Task RegisterAsync_WhenTermsLanguageIsMissingOrUnsupported_ShouldStoreNullLanguageAndHashAndStillRegister(string? language)
    {
        // Cenário: Cadastro de cliente antigo (sem idioma) ou com idioma não suportado.
        // Objetivo: O cadastro e o aceite são gravados, com idioma, hash e data nulos.
        UserKink? persisted = null;
        _userRepositoryMock
            .Setup(r => r.AddAsync(It.IsAny<UserKink>(), It.IsAny<CancellationToken>()))
            .Callback<UserKink, CancellationToken>((u, _) =>
            {
                u.Id = 302;
                persisted = u;
            })
            .ReturnsAsync((UserKink u, CancellationToken _) => u);

        var response = await _sut.RegisterAsync(new RegisterUserKinkRequestDto(
            "Lang_User2", "lang.user2@example.com", "Strong@Password1", "Strong@Password1",
            AcceptTerms: true, TermsLanguage: language));

        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            persisted!.AcceptedTerm.Should().NotBeNull();
            persisted.AcceptedTerm!.TermsLanguage.Should().BeNull();
            persisted.AcceptedTerm.TermsContentSha256.Should().BeNull();
            persisted.AcceptedTerm.TermsPublishedAtUtc.Should().BeNull();
        }
    }

    [Test]
    public async Task RegisterAsync_WhenTermsNotAccepted_ShouldReturn400WithoutPersisting()
    {
        // Cenário: Tentativa de cadastro por e-mail sem marcar o aceite dos Termos de Uso.
        // Objetivo: Bloquear persistência com 400 BadRequest e erro TermsAcceptanceRequired.
        var request = new RegisterUserKinkRequestDto(
            Login: "Alex_Silva",
            Email: "alex@example.com",
            Password: "Strong@Password1",
            ConfirmPassword: "Strong@Password1",
            AcceptTerms: false);

        var response = await _sut.RegisterAsync(request);

        response.Success.Should().BeFalse();
        response.StatusCode.Should().Be(400);
        response.Errors.Should().Contain(e => e.MessageKey == ValidationMessageKeys.TermsAcceptanceRequired);
        _userRepositoryMock.Verify(r => r.AddAsync(It.IsAny<UserKink>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Test]
    public async Task ActivateAccountAsync_WhenTokenIsValid_ShouldActivateAndClearToken()
    {
        // Cenário: Token cru válido e dentro da validade.
        // Objetivo: IsActive=true, hash/expiração limpos, 200 AccountActivated.
        var (rawToken, hash) = _activationTokenGenerator.Generate();
        var user = CreateActiveUser(id: 5, login: "Alex_Silva", email: "alex@example.com", password: "Strong@Password1");
        user.Deactivate();
        user.ActivationTokenHash = hash;
        user.ActivationTokenExpiresAtUtc = DateTime.UtcNow.AddHours(1);
        _userRepositoryMock.Setup(r => r.GetByActivationTokenHashAsync(hash, It.IsAny<CancellationToken>())).ReturnsAsync(user);
        _userRepositoryMock.Setup(r => r.UpdateAsync(user, It.IsAny<CancellationToken>())).ReturnsAsync(user);

        var response = await _sut.ActivateAccountAsync(new ActivateAccountRequestDto(rawToken));

        response.Success.Should().BeTrue();
        response.StatusCode.Should().Be(200);
        response.MessageKey.Should().Be(AuthenticationMessageKeys.AccountActivated);
        user.IsActive.Should().BeTrue();
        user.ActivationTokenHash.Should().BeNull();
        user.ActivationTokenExpiresAtUtc.Should().BeNull();
        _userRepositoryMock.Verify(r => r.UpdateAsync(user, It.IsAny<CancellationToken>()), Times.Once);
    }

    [Test]
    public async Task ActivateAccountAsync_WhenTokenIsExpired_ShouldReturn400Expired()
    {
        // Cenário: Token válido porém fora da validade de 24h.
        // Objetivo: 400 ActivationTokenExpired e conta continua inativa.
        var (rawToken, hash) = _activationTokenGenerator.Generate();
        var user = CreateActiveUser(id: 5, login: "Alex_Silva", email: "alex@example.com", password: "Strong@Password1");
        user.Deactivate();
        user.ActivationTokenHash = hash;
        user.ActivationTokenExpiresAtUtc = DateTime.UtcNow.AddMinutes(-1);
        _userRepositoryMock.Setup(r => r.GetByActivationTokenHashAsync(hash, It.IsAny<CancellationToken>())).ReturnsAsync(user);

        var response = await _sut.ActivateAccountAsync(new ActivateAccountRequestDto(rawToken));

        response.Success.Should().BeFalse();
        response.StatusCode.Should().Be(400);
        response.MessageKey.Should().Be(AuthenticationMessageKeys.ActivationTokenExpired);
        user.IsActive.Should().BeFalse();
        _userRepositoryMock.Verify(r => r.UpdateAsync(It.IsAny<UserKink>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Test]
    public async Task ActivateAccountAsync_WhenTokenIsUnknownOrEmpty_ShouldReturn400()
    {
        // Cenário: Token inexistente e token vazio.
        // Objetivo: 400 ActivationTokenInvalid para desconhecido e 400 de validação para vazio.
        _userRepositoryMock
            .Setup(r => r.GetByActivationTokenHashAsync(It.IsAny<string>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKink?)null);

        var unknown = await _sut.ActivateAccountAsync(new ActivateAccountRequestDto("unknown-token"));
        var empty = await _sut.ActivateAccountAsync(new ActivateAccountRequestDto(""));

        unknown.StatusCode.Should().Be(400);
        unknown.MessageKey.Should().Be(AuthenticationMessageKeys.ActivationTokenInvalid);
        empty.StatusCode.Should().Be(400);
        empty.MessageKey.Should().Be(ValidationMessageKeys.Failed);
    }

    [Test]
    public async Task ActivateAccountAsync_WhenAccountIsAlreadyActive_ShouldBeIdempotentAndClearResidualToken()
    {
        // Cenário: Token residual encontrado em conta já ativa.
        // Objetivo: Resposta 200 idempotente e token limpo.
        var (rawToken, hash) = _activationTokenGenerator.Generate();
        var user = CreateActiveUser(id: 5, login: "Alex_Silva", email: "alex@example.com", password: "Strong@Password1");
        user.ActivationTokenHash = hash;
        user.ActivationTokenExpiresAtUtc = DateTime.UtcNow.AddHours(1);
        _userRepositoryMock.Setup(r => r.GetByActivationTokenHashAsync(hash, It.IsAny<CancellationToken>())).ReturnsAsync(user);
        _userRepositoryMock.Setup(r => r.UpdateAsync(user, It.IsAny<CancellationToken>())).ReturnsAsync(user);

        var response = await _sut.ActivateAccountAsync(new ActivateAccountRequestDto(rawToken));

        response.Success.Should().BeTrue();
        user.ActivationTokenHash.Should().BeNull();
    }

    [Test]
    public async Task ResendActivationAsync_WhenAccountIsPending_ShouldIssueNewTokenAndEnqueueEmail()
    {
        // Cenário: Reenvio para conta pendente.
        // Objetivo: Novo token (invalida o anterior), expiração renovada, e-mail enfileirado e resposta genérica 200.
        var user = CreateActiveUser(id: 5, login: "Alex_Silva", email: "alex@example.com", password: "Strong@Password1");
        user.Deactivate();
        user.ActivationTokenHash = "OLDHASH";
        user.ActivationTokenExpiresAtUtc = DateTime.UtcNow.AddHours(-5);
        SetupGetByEmail("alex@example.com", user);
        _userRepositoryMock.Setup(r => r.UpdateAsync(user, It.IsAny<CancellationToken>())).ReturnsAsync(user);

        var response = await _sut.ResendActivationAsync(new ResendActivationRequestDto("alex@example.com"));

        response.Success.Should().BeTrue();
        response.StatusCode.Should().Be(200);
        response.MessageKey.Should().Be(AuthenticationMessageKeys.ActivationResendAccepted);
        user.ActivationTokenHash.Should().NotBe("OLDHASH");
        user.ActivationTokenExpiresAtUtc.Should().BeAfter(DateTime.UtcNow.AddHours(23));
        _emailDispatchMock.Verify(
            d => d.SendActivationAsync("alex@example.com", "Alex_Silva", It.IsAny<string>(), It.IsAny<string?>(), It.IsAny<CancellationToken>()),
            Times.Once);
    }

    [Test]
    public async Task ResendActivationAsync_WhenAccountIsMissingOrAlreadyActive_ShouldReturnSameGenericResponseWithoutEmail()
    {
        // Cenário: Reenvio para e-mail inexistente e para conta já ativa.
        // Objetivo: Respostas idênticas e genéricas (anti-enumeração) sem envio de e-mail.
        var active = CreateActiveUser(id: 6, login: "Active_User", email: "active@example.com", password: "Strong@Password1");
        SetupGetByEmail("missing@example.com", null);
        SetupGetByEmail("active@example.com", active);

        var missing = await _sut.ResendActivationAsync(new ResendActivationRequestDto("missing@example.com"));
        var alreadyActive = await _sut.ResendActivationAsync(new ResendActivationRequestDto("active@example.com"));

        missing.Success.Should().BeTrue();
        alreadyActive.Success.Should().BeTrue();
        missing.StatusCode.Should().Be(alreadyActive.StatusCode);
        missing.MessageKey.Should().Be(alreadyActive.MessageKey);
        missing.Message.Should().Be(alreadyActive.Message);
        VerifyActivationEmailNeverSent();
    }

    [Test]
    public async Task ResendActivationAsync_WhenEmailIsInvalid_ShouldReturn400Validation()
    {
        // Cenário: E-mail com formato inválido.
        // Objetivo: 400 de validação (formato não revela existência de conta).
        var response = await _sut.ResendActivationAsync(new ResendActivationRequestDto("not-an-email"));

        response.Success.Should().BeFalse();
        response.StatusCode.Should().Be(400);
        response.MessageKey.Should().Be(ValidationMessageKeys.Failed);
    }

    [Test]
    public async Task ForgotPasswordAsync_WhenAccountIsActive_ShouldStoreOnlyHashedTemporaryPasswordAndEnqueueEmail()
    {
        // Cenário: Forgot para conta ativa.
        // Objetivo: Persistir hash BCrypt da temporária + expiração (30 min), preservar PasswordHash, enviar plaintext só ao e-mail.
        var user = CreateActiveUser(id: 5, login: "Alex_Silva", email: "alex@example.com", password: "Strong@Password1");
        var originalPasswordHash = user.PasswordHash;
        string? temporaryPassword = null;
        SetupGetByEmail("alex@example.com", user);
        _userRepositoryMock.Setup(r => r.UpdateAsync(user, It.IsAny<CancellationToken>())).ReturnsAsync(user);
        _emailDispatchMock
            .Setup(d => d.SendTemporaryPasswordAsync(
                It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string?>(), It.IsAny<CancellationToken>()))
            .Callback<string, string, string, string?, CancellationToken>((_, _, password, _, _) => temporaryPassword = password)
            .ReturnsAsync(new AccountEmailDispatchResult(true, 202));

        var response = await _sut.ForgotPasswordAsync(new ForgotPasswordRequestDto("alex@example.com"));

        response.Success.Should().BeTrue();
        response.MessageKey.Should().Be(AuthenticationMessageKeys.PasswordRecoveryAccepted);
        temporaryPassword.Should().NotBeNullOrWhiteSpace();
        temporaryPassword!.Length.Should().Be(16);
        user.PasswordHash.Should().Be(originalPasswordHash);
        user.TemporaryPasswordHash.Should().NotBeNullOrEmpty().And.NotBe(temporaryPassword);
        PasswordHasherFactory.GetHasher(PasswordAlgorithm.Bcrypt)
            .VerifyPassword(temporaryPassword, user.TemporaryPasswordHash!)
            .Should().BeTrue();
        user.TemporaryPasswordExpiresAtUtc.Should().BeCloseTo(DateTime.UtcNow.AddMinutes(30), TimeSpan.FromMinutes(1));
        _emailDispatchMock.Verify(
            d => d.SendTemporaryPasswordAsync("alex@example.com", "Alex_Silva", temporaryPassword, It.IsAny<string?>(), It.IsAny<CancellationToken>()),
            Times.Once);
    }

    [Test]
    public async Task ForgotPasswordAsync_WhenAccountIsMissingOrPending_ShouldReturnSameGenericResponseWithoutEmail()
    {
        // Cenário: Forgot para e-mail inexistente e para conta inativa.
        // Objetivo: Mesma resposta genérica e nenhum e-mail enviado (RN-AE-09).
        var pending = CreateActiveUser(id: 6, login: "Pending_User", email: "pending@example.com", password: "Strong@Password1");
        pending.Deactivate();
        SetupGetByEmail("missing@example.com", null);
        SetupGetByEmail("pending@example.com", pending);

        var missing = await _sut.ForgotPasswordAsync(new ForgotPasswordRequestDto("missing@example.com"));
        var inactive = await _sut.ForgotPasswordAsync(new ForgotPasswordRequestDto("pending@example.com"));

        missing.Success.Should().BeTrue();
        inactive.Success.Should().BeTrue();
        missing.StatusCode.Should().Be(inactive.StatusCode);
        missing.MessageKey.Should().Be(inactive.MessageKey);
        missing.Message.Should().Be(inactive.Message);
        pending.TemporaryPasswordHash.Should().BeNull();
        _emailDispatchMock.Verify(
            d => d.SendTemporaryPasswordAsync(
                It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string?>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Test]
    public async Task ForgotPasswordAsync_WhenDispatchThrows_ShouldStillReturnGenericSuccess()
    {
        // Cenário: Falha inesperada no despacho durante o forgot.
        // Objetivo: Resposta pública permanece genérica (sem vazar a falha).
        var user = CreateActiveUser(id: 5, login: "Alex_Silva", email: "alex@example.com", password: "Strong@Password1");
        SetupGetByEmail("alex@example.com", user);
        _userRepositoryMock.Setup(r => r.UpdateAsync(user, It.IsAny<CancellationToken>())).ReturnsAsync(user);
        _emailDispatchMock
            .Setup(d => d.SendTemporaryPasswordAsync(
                It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string?>(), It.IsAny<CancellationToken>()))
            .ThrowsAsync(new InvalidOperationException("boom"));

        var response = await _sut.ForgotPasswordAsync(new ForgotPasswordRequestDto("alex@example.com"));

        response.Success.Should().BeTrue();
        response.MessageKey.Should().Be(AuthenticationMessageKeys.PasswordRecoveryAccepted);
    }

    [Test]
    public async Task ResetPasswordWithTemporaryAsync_WhenTemporaryPasswordIsValid_ShouldChangePasswordClearTemporaryRevokeSessionsAndSendConfirmationEmail()
    {
        // Cenário: Reset com temporária válida, nova senha forte e confirmação igual.
        // Objetivo: Atualizar PasswordHash, limpar temporária, revogar todos os refresh tokens, enviar e-mail de confirmação e retornar 200.
        var user = CreateActiveUser(id: 5, login: "Alex_Silva", email: "alex@example.com", password: "Strong@Password1");
        var hasher = PasswordHasherFactory.GetHasher(PasswordAlgorithm.Bcrypt);
        user.TemporaryPasswordHash = hasher.HashPassword("Temp@Password9");
        user.TemporaryPasswordExpiresAtUtc = DateTime.UtcNow.AddMinutes(10);
        SetupGetByEmail("alex@example.com", user);
        _userRepositoryMock.Setup(r => r.UpdateAsync(user, It.IsAny<CancellationToken>())).ReturnsAsync(user);

        var response = await _sut.ResetPasswordWithTemporaryAsync(
            new ResetPasswordWithTemporaryRequestDto(
                "alex@example.com", "Temp@Password9", "Brand@NewPass1", "Brand@NewPass1"),
            remoteIp: "203.0.113.42");

        response.Success.Should().BeTrue();
        response.StatusCode.Should().Be(200);
        response.MessageKey.Should().Be(AuthenticationMessageKeys.PasswordResetSuccessful);
        hasher.VerifyPassword("Brand@NewPass1", user.PasswordHash!).Should().BeTrue();
        hasher.VerifyPassword("Strong@Password1", user.PasswordHash!).Should().BeFalse();
        user.TemporaryPasswordHash.Should().BeNull();
        user.TemporaryPasswordExpiresAtUtc.Should().BeNull();
        _refreshTokenRepositoryMock.Verify(
            r => r.RevokeAllActiveByUserKinkIdAsync(5, It.IsAny<DateTime>(), It.IsAny<CancellationToken>()),
            Times.Once);
        _emailDispatchMock.Verify(
            d => d.SendPasswordChangedConfirmationAsync(
                "alex@example.com",
                "Alex_Silva",
                It.IsAny<DateTime>(),
                "203.0.113.42",
                It.IsAny<string?>(),
                It.IsAny<CancellationToken>()),
            Times.Once);
    }

    [Test]
    public async Task ResetPasswordWithTemporaryAsync_WhenConfirmationEmailDispatchFailsOrThrows_ShouldStillReturn200()
    {
        // Cenário: Despacho do e-mail de confirmação falha (Success=false) ou lança exceção após a alteração persistida.
        // Objetivo: Não falhar nem reverter a troca de senha concluída; retornar 200 PasswordResetSuccessful.
        var hasher = PasswordHasherFactory.GetHasher(PasswordAlgorithm.Bcrypt);

        var userFail = CreateActiveUser(id: 5, login: "Alex_Silva", email: "alex@example.com", password: "Strong@Password1");
        userFail.TemporaryPasswordHash = hasher.HashPassword("Temp@Password9");
        userFail.TemporaryPasswordExpiresAtUtc = DateTime.UtcNow.AddMinutes(10);
        SetupGetByEmail("alex@example.com", userFail);
        _userRepositoryMock.Setup(r => r.UpdateAsync(userFail, It.IsAny<CancellationToken>())).ReturnsAsync(userFail);
        _emailDispatchMock
            .Setup(d => d.SendPasswordChangedConfirmationAsync(
                It.IsAny<string>(), It.IsAny<string>(), It.IsAny<DateTime>(), It.IsAny<string?>(), It.IsAny<string?>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new AccountEmailDispatchResult(false, 503));

        var failDispatchResponse = await _sut.ResetPasswordWithTemporaryAsync(
            new ResetPasswordWithTemporaryRequestDto("alex@example.com", "Temp@Password9", "Brand@NewPass1", "Brand@NewPass1"));

        failDispatchResponse.Success.Should().BeTrue();
        failDispatchResponse.StatusCode.Should().Be(200);
        failDispatchResponse.MessageKey.Should().Be(AuthenticationMessageKeys.PasswordResetSuccessful);
        hasher.VerifyPassword("Brand@NewPass1", userFail.PasswordHash!).Should().BeTrue();
        _refreshTokenRepositoryMock.Verify(
            r => r.RevokeAllActiveByUserKinkIdAsync(5, It.IsAny<DateTime>(), It.IsAny<CancellationToken>()),
            Times.Once);

        var userThrow = CreateActiveUser(id: 6, login: "Alex_Two", email: "alextwo@example.com", password: "Strong@Password1");
        userThrow.TemporaryPasswordHash = hasher.HashPassword("Temp@Password9");
        userThrow.TemporaryPasswordExpiresAtUtc = DateTime.UtcNow.AddMinutes(10);
        SetupGetByEmail("alextwo@example.com", userThrow);
        _userRepositoryMock.Setup(r => r.UpdateAsync(userThrow, It.IsAny<CancellationToken>())).ReturnsAsync(userThrow);
        _emailDispatchMock
            .Setup(d => d.SendPasswordChangedConfirmationAsync(
                It.IsAny<string>(), It.IsAny<string>(), It.IsAny<DateTime>(), It.IsAny<string?>(), It.IsAny<string?>(), It.IsAny<CancellationToken>()))
            .ThrowsAsync(new InvalidOperationException("dispatch boom"));

        var throwDispatchResponse = await _sut.ResetPasswordWithTemporaryAsync(
            new ResetPasswordWithTemporaryRequestDto("alextwo@example.com", "Temp@Password9", "Brand@NewPass2", "Brand@NewPass2"));

        throwDispatchResponse.Success.Should().BeTrue();
        throwDispatchResponse.StatusCode.Should().Be(200);
        throwDispatchResponse.MessageKey.Should().Be(AuthenticationMessageKeys.PasswordResetSuccessful);
        hasher.VerifyPassword("Brand@NewPass2", userThrow.PasswordHash!).Should().BeTrue();
        _refreshTokenRepositoryMock.Verify(
            r => r.RevokeAllActiveByUserKinkIdAsync(6, It.IsAny<DateTime>(), It.IsAny<CancellationToken>()),
            Times.Once);
    }

    [Test]
    public async Task ResetPasswordWithTemporaryAsync_WhenTemporaryPasswordIsExpired_ShouldReturn400Expired()
    {
        // Cenário: Temporária correta porém expirada.
        // Objetivo: 400 TemporaryPasswordExpired sem alterar a senha, sem revogar sessões e sem enviar confirmação.
        var user = CreateActiveUser(id: 5, login: "Alex_Silva", email: "alex@example.com", password: "Strong@Password1");
        var originalHash = user.PasswordHash;
        user.TemporaryPasswordHash = PasswordHasherFactory.GetHasher(PasswordAlgorithm.Bcrypt).HashPassword("Temp@Password9");
        user.TemporaryPasswordExpiresAtUtc = DateTime.UtcNow.AddMinutes(-1);
        SetupGetByEmail("alex@example.com", user);

        var response = await _sut.ResetPasswordWithTemporaryAsync(new ResetPasswordWithTemporaryRequestDto(
            "alex@example.com", "Temp@Password9", "Brand@NewPass1", "Brand@NewPass1"));

        response.Success.Should().BeFalse();
        response.StatusCode.Should().Be(400);
        response.MessageKey.Should().Be(AuthenticationMessageKeys.TemporaryPasswordExpired);
        user.PasswordHash.Should().Be(originalHash);
        _refreshTokenRepositoryMock.Verify(
            r => r.RevokeAllActiveByUserKinkIdAsync(It.IsAny<long>(), It.IsAny<DateTime>(), It.IsAny<CancellationToken>()),
            Times.Never);
        VerifyPasswordChangedConfirmationNeverSent();
    }

    [Test]
    public async Task ResetPasswordWithTemporaryAsync_WhenTemporaryPasswordIsWrongOrAccountIsUnknown_ShouldReturn400Invalid()
    {
        // Cenário: Temporária incorreta para conta existente e e-mail inexistente.
        // Objetivo: Mesmo 400 TemporaryPasswordInvalid, sem enumerar, sem alterar dados e sem enviar confirmação.
        var user = CreateActiveUser(id: 5, login: "Alex_Silva", email: "alex@example.com", password: "Strong@Password1");
        user.TemporaryPasswordHash = PasswordHasherFactory.GetHasher(PasswordAlgorithm.Bcrypt).HashPassword("Temp@Password9");
        user.TemporaryPasswordExpiresAtUtc = DateTime.UtcNow.AddMinutes(10);
        SetupGetByEmail("alex@example.com", user);
        SetupGetByEmail("missing@example.com", null);

        var wrong = await _sut.ResetPasswordWithTemporaryAsync(new ResetPasswordWithTemporaryRequestDto(
            "alex@example.com", "Wrong@Password9", "Brand@NewPass1", "Brand@NewPass1"));
        var unknown = await _sut.ResetPasswordWithTemporaryAsync(new ResetPasswordWithTemporaryRequestDto(
            "missing@example.com", "Temp@Password9", "Brand@NewPass1", "Brand@NewPass1"));

        wrong.StatusCode.Should().Be(400);
        wrong.MessageKey.Should().Be(AuthenticationMessageKeys.TemporaryPasswordInvalid);
        unknown.StatusCode.Should().Be(400);
        unknown.MessageKey.Should().Be(AuthenticationMessageKeys.TemporaryPasswordInvalid);
        user.TemporaryPasswordHash.Should().NotBeNull();
        _userRepositoryMock.Verify(r => r.UpdateAsync(It.IsAny<UserKink>(), It.IsAny<CancellationToken>()), Times.Never);
        VerifyPasswordChangedConfirmationNeverSent();
    }

    [Test]
    public async Task ResetPasswordWithTemporaryAsync_WhenConfirmationDoesNotMatchOrPasswordIsWeak_ShouldReturn400Validation()
    {
        // Cenário: Confirmação divergente e nova senha fraca.
        // Objetivo: 400 de validação antes de qualquer acesso ao repositório e sem enviar confirmação.
        var response = await _sut.ResetPasswordWithTemporaryAsync(new ResetPasswordWithTemporaryRequestDto(
            "alex@example.com", "Temp@Password9", "weak", "different"));

        response.Success.Should().BeFalse();
        response.StatusCode.Should().Be(400);
        response.MessageKey.Should().Be(ValidationMessageKeys.Failed);
        response.Errors.Should().NotBeEmpty();
        _userRepositoryMock.Verify(
            r => r.GetByEmailHashesAsync(It.IsAny<IReadOnlyCollection<string>>(), It.IsAny<string>(), It.IsAny<CancellationToken>()),
            Times.Never);
        VerifyPasswordChangedConfirmationNeverSent();
    }

    [Test]
    public async Task RefreshTokenAsync_WhenTokenIsValid_ShouldRotateTokenInsideTransactionAndReturn200()
    {
        // Cenário: Refresh token válido e ativo submetido para renovação de sessão.
        // Objetivo: Revogar o token antigo com ReplacedByTokenHash, criar novo token em transação e retornar novos AccessToken/RefreshToken.
        var user = CreateActiveUser(id: 88, login: "Alex_Silva", email: "alex@example.com", password: "Strong@Password1");
        var rawToken = "valid-raw-refresh-token";
        var tokenHash = JwtTokens.ComputeTokenHash(rawToken);
        var existingToken = new UserKinkRefreshToken
        {
            Id = 10,
            UserKinkId = user.Id,
            UserKink = user,
            TokenHash = tokenHash,
            ExpiresAtUtc = DateTime.UtcNow.AddDays(3),
            RevokedAtUtc = null,
            IsActive = true
        };

        UserKinkRefreshToken? newlyAddedToken = null;
        _refreshTokenRepositoryMock
            .Setup(r => r.GetByTokenHashAsync(tokenHash, It.IsAny<CancellationToken>()))
            .ReturnsAsync(existingToken);
        _refreshTokenRepositoryMock
            .Setup(r => r.UpdateAsync(existingToken, It.IsAny<CancellationToken>()))
            .ReturnsAsync(existingToken);
        _refreshTokenRepositoryMock
            .Setup(r => r.AddAsync(It.IsAny<UserKinkRefreshToken>(), It.IsAny<CancellationToken>()))
            .Callback<UserKinkRefreshToken, CancellationToken>((t, _) => newlyAddedToken = t)
            .ReturnsAsync((UserKinkRefreshToken t, CancellationToken _) => t);

        var response = await _sut.RefreshTokenAsync(new RefreshTokenDto { Token = rawToken }, remoteIp: "10.0.0.1");

        response.Success.Should().BeTrue();
        response.StatusCode.Should().Be(200);
        response.MessageKey.Should().Be(AuthenticationMessageKeys.TokenRefreshed);
        response.Data.Should().NotBeNull();
        response.Data!.RefreshToken.Should().NotBe(rawToken);

        existingToken.RevokedAtUtc.Should().NotBeNull();
        existingToken.IsActive.Should().BeFalse();
        existingToken.ReplacedByTokenHash.Should().Be(JwtTokens.ComputeTokenHash(response.Data.RefreshToken));

        newlyAddedToken.Should().NotBeNull();
        newlyAddedToken!.TokenHash.Should().Be(existingToken.ReplacedByTokenHash);
        newlyAddedToken.CreatedByIp.Should().Be("10.0.0.1");

        _transactionExecutorMock.Verify(
            t => t.ExecuteAsync(
                It.IsAny<Func<CancellationToken, Task<bool>>>(),
                It.IsAny<Func<bool, bool>?>(),
                It.IsAny<CancellationToken>()),
            Times.Once);
        _transactionExecutorMock.Verify(t => t.BeginAsync(It.IsAny<CancellationToken>()), Times.Never);
        _refreshTokenCleanupSchedulerMock.Verify(s => s.TrySchedule(), Times.Once);
    }

    [Test]
    public async Task RefreshTokenAsync_WhenTokenDoesNotExist_ShouldReturn401InvalidRefreshToken()
    {
        // Cenário: Refresh token cujo hash não existe no repositório.
        // Objetivo: Garantir retorno HTTP 401 com MessageKey InvalidRefreshToken.
        _refreshTokenRepositoryMock
            .Setup(r => r.GetByTokenHashAsync(It.IsAny<string>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkRefreshToken?)null);

        var response = await _sut.RefreshTokenAsync(new RefreshTokenDto { Token = "missing-token" });

        response.Success.Should().BeFalse();
        response.Unauthorized.Should().BeTrue();
        response.StatusCode.Should().Be(401);
        response.MessageKey.Should().Be(AuthenticationMessageKeys.InvalidRefreshToken);
        _refreshTokenCleanupSchedulerMock.Verify(s => s.TrySchedule(), Times.Never);
    }

    [Test]
    public async Task RefreshTokenAsync_WhenTokenIsExpired_ShouldReturn401InvalidRefreshToken()
    {
        // Cenário: Refresh token existente porém com ExpiresAtUtc no passado.
        // Objetivo: Garantir rejeição HTTP 401 com MessageKey InvalidRefreshToken.
        var user = CreateActiveUser(id: 88, login: "Alex_Silva", email: "alex@example.com", password: "Strong@Password1");
        const string rawToken = "expired-raw-token";
        var tokenHash = JwtTokens.ComputeTokenHash(rawToken);

        _refreshTokenRepositoryMock
            .Setup(r => r.GetByTokenHashAsync(tokenHash, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new UserKinkRefreshToken
            {
                Id = 11,
                UserKinkId = user.Id,
                UserKink = user,
                TokenHash = tokenHash,
                ExpiresAtUtc = DateTime.UtcNow.AddMinutes(-1),
                RevokedAtUtc = null,
                IsActive = true
            });

        var response = await _sut.RefreshTokenAsync(new RefreshTokenDto { Token = rawToken });

        response.Success.Should().BeFalse();
        response.Unauthorized.Should().BeTrue();
        response.StatusCode.Should().Be(401);
        response.MessageKey.Should().Be(AuthenticationMessageKeys.InvalidRefreshToken);
    }

    [Test]
    public async Task RefreshTokenAsync_WhenTokenWasAlreadyRevoked_ShouldTriggerReuseDetectionAndRevokeAllSessions()
    {
        // Cenário: Reapresentação de refresh token já revogado anteriormente (RevokedAtUtc != null).
        // Objetivo: Acionar Reuse Detection revogando todas as sessões ativas do usuário e retornar 401 RefreshTokenReused.
        var user = CreateActiveUser(id: 88, login: "Alex_Silva", email: "alex@example.com", password: "Strong@Password1");
        const string rawToken = "reused-raw-token";
        var tokenHash = JwtTokens.ComputeTokenHash(rawToken);

        _refreshTokenRepositoryMock
            .Setup(r => r.GetByTokenHashAsync(tokenHash, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new UserKinkRefreshToken
            {
                Id = 12,
                UserKinkId = user.Id,
                UserKink = user,
                TokenHash = tokenHash,
                ExpiresAtUtc = DateTime.UtcNow.AddDays(5),
                RevokedAtUtc = DateTime.UtcNow.AddMinutes(-10),
                IsActive = false
            });

        var response = await _sut.RefreshTokenAsync(new RefreshTokenDto { Token = rawToken });

        response.Success.Should().BeFalse();
        response.Unauthorized.Should().BeTrue();
        response.StatusCode.Should().Be(401);
        response.MessageKey.Should().Be(AuthenticationMessageKeys.RefreshTokenReused);

        _refreshTokenRepositoryMock.Verify(
            r => r.RevokeAllActiveByUserKinkIdAsync(88, It.IsAny<DateTime>(), It.IsAny<CancellationToken>()),
            Times.Once);
        _transactionExecutorMock.Verify(
            t => t.ExecuteAsync(
                It.IsAny<Func<CancellationToken, Task<bool>>>(),
                It.IsAny<Func<bool, bool>?>(),
                It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Test]
    public async Task RefreshTokenAsync_WhenUserIsInactive_ShouldReturn401UserInactive()
    {
        // Cenário: Refresh token válido porém pertencente a usuário desativado.
        // Objetivo: Bloquear renovação retornando HTTP 401 com MessageKey UserInactive.
        var user = CreateActiveUser(id: 88, login: "Alex_Silva", email: "alex@example.com", password: "Strong@Password1");
        user.Deactivate();
        const string rawToken = "inactive-user-token";
        var tokenHash = JwtTokens.ComputeTokenHash(rawToken);

        _refreshTokenRepositoryMock
            .Setup(r => r.GetByTokenHashAsync(tokenHash, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new UserKinkRefreshToken
            {
                Id = 13,
                UserKinkId = user.Id,
                UserKink = user,
                TokenHash = tokenHash,
                ExpiresAtUtc = DateTime.UtcNow.AddDays(5),
                RevokedAtUtc = null,
                IsActive = true
            });

        var response = await _sut.RefreshTokenAsync(new RefreshTokenDto { Token = rawToken });

        response.Success.Should().BeFalse();
        response.Unauthorized.Should().BeTrue();
        response.StatusCode.Should().Be(401);
        response.MessageKey.Should().Be(AuthenticationMessageKeys.UserInactive);
    }

    [Test]
    public async Task LogoutAsync_WhenSpecificTokenBelongsToUser_ShouldRevokeOnlyThatToken()
    {
        // Cenário: Logout solicitando revogação de um refresh token específico pertencente ao usuário autenticado.
        // Objetivo: Revogar o token via UpdateAsync sem chamar RevokeAllActiveByUserKinkIdAsync.
        const string rawToken = "current-session-token";
        var tokenHash = JwtTokens.ComputeTokenHash(rawToken);
        var tokenEntity = new UserKinkRefreshToken
        {
            Id = 20,
            UserKinkId = 55,
            TokenHash = tokenHash,
            ExpiresAtUtc = DateTime.UtcNow.AddDays(5),
            RevokedAtUtc = null,
            IsActive = true
        };

        _refreshTokenRepositoryMock
            .Setup(r => r.GetByTokenHashAsync(tokenHash, It.IsAny<CancellationToken>()))
            .ReturnsAsync(tokenEntity);
        _refreshTokenRepositoryMock
            .Setup(r => r.UpdateAsync(tokenEntity, It.IsAny<CancellationToken>()))
            .ReturnsAsync(tokenEntity);

        var response = await _sut.LogoutAsync(55, new LogoutRequestDto(rawToken, RevokeAllSessions: false));

        response.Success.Should().BeTrue();
        response.StatusCode.Should().Be(200);
        response.Data.Should().BeTrue();
        response.MessageKey.Should().Be(AuthenticationMessageKeys.LogoutSuccessful);
        tokenEntity.RevokedAtUtc.Should().NotBeNull();
        tokenEntity.IsActive.Should().BeFalse();

        _refreshTokenRepositoryMock.Verify(r => r.UpdateAsync(tokenEntity, It.IsAny<CancellationToken>()), Times.Once);
        _refreshTokenRepositoryMock.Verify(
            r => r.RevokeAllActiveByUserKinkIdAsync(It.IsAny<long>(), It.IsAny<DateTime>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Test]
    public async Task LogoutAsync_WhenRevokeAllSessionsIsTrue_ShouldRevokeAllActiveTokensForUser()
    {
        // Cenário: Logout com RevokeAllSessions = true.
        // Objetivo: Invocar RevokeAllActiveByUserKinkIdAsync para encerrar todas as sessões do usuário.
        var response = await _sut.LogoutAsync(55, new LogoutRequestDto(null, RevokeAllSessions: true));

        response.Success.Should().BeTrue();
        response.StatusCode.Should().Be(200);
        response.Data.Should().BeTrue();
        response.MessageKey.Should().Be(AuthenticationMessageKeys.LogoutSuccessful);

        _refreshTokenRepositoryMock.Verify(
            r => r.RevokeAllActiveByUserKinkIdAsync(55, It.IsAny<DateTime>(), It.IsAny<CancellationToken>()),
            Times.Once);
    }

    [Test]
    public async Task LogoutAsync_WhenTokenBelongsToAnotherUser_ShouldNotRevokeToken()
    {
        // Cenário: Usuário 55 tenta revogar um refresh token cujo proprietário é o usuário 999.
        // Objetivo: Garantir isolamento multi-usuário impedindo a revogação de sessões de terceiros.
        const string rawToken = "other-user-token";
        var tokenHash = JwtTokens.ComputeTokenHash(rawToken);
        var otherUserToken = new UserKinkRefreshToken
        {
            Id = 21,
            UserKinkId = 999,
            TokenHash = tokenHash,
            ExpiresAtUtc = DateTime.UtcNow.AddDays(5),
            RevokedAtUtc = null,
            IsActive = true
        };

        _refreshTokenRepositoryMock
            .Setup(r => r.GetByTokenHashAsync(tokenHash, It.IsAny<CancellationToken>()))
            .ReturnsAsync(otherUserToken);

        var response = await _sut.LogoutAsync(55, new LogoutRequestDto(rawToken, RevokeAllSessions: false));

        response.Success.Should().BeTrue();
        response.StatusCode.Should().Be(200);
        otherUserToken.RevokedAtUtc.Should().BeNull();
        otherUserToken.IsActive.Should().BeTrue();
        _refreshTokenRepositoryMock.Verify(r => r.UpdateAsync(It.IsAny<UserKinkRefreshToken>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Test]
    public async Task GetCurrentUserAsync_WhenUserExistsAndIsActive_ShouldReturn200WithDto()
    {
        // Cenário: Consulta do perfil autenticado para usuário ativo existente.
        // Objetivo: Retornar HTTP 200 com UserKinkDto mapeado e MessageKey CurrentUserRetrieved.
        var user = CreateActiveUser(id: 55, login: "Alex_Silva", email: "alex@example.com", password: "Strong@Password1");
        _userRepositoryMock.Setup(r => r.GetByIdWithExternalLoginsAsync(55, It.IsAny<CancellationToken>())).ReturnsAsync(user);

        var response = await _sut.GetCurrentUserAsync(55);

        response.Success.Should().BeTrue();
        response.StatusCode.Should().Be(200);
        response.MessageKey.Should().Be(AuthenticationMessageKeys.CurrentUserRetrieved);
        response.Data.Should().NotBeNull();
        response.Data!.Id.Should().Be(55);
        response.Data.Login.Should().Be("Alex_Silva");
        response.Data.HasPassword.Should().BeTrue();
        response.Data.HasEmail.Should().BeTrue();
        response.Data.LinkedProviders.Should().BeEmpty();
    }

    [Test]
    public async Task GetCurrentUserAsync_WhenExternalOnlyAccount_ShouldExposeFlagsAndProvidersWithoutSubject()
    {
        // Cenário: Conta criada pelo Google (sem e-mail e sem senha) consulta /me.
        // Objetivo: RF-EX-09 — hasPassword/hasEmail falsos e linkedProviders = [Google]; Subject nunca exposto.
        var user = new UserKink { Id = 56, IsActive = true };
        user.SetLogin("user_k3x9a2qp");
        user.ExternalLogins.Add(new UserKinkExternalLogin
        {
            UserKinkId = 56,
            Provider = ExternalIdentityProvider.Google,
            ProviderSubjectHash = "google-sub-secret-hash"
        });
        _userRepositoryMock.Setup(r => r.GetByIdWithExternalLoginsAsync(56, It.IsAny<CancellationToken>())).ReturnsAsync(user);

        var response = await _sut.GetCurrentUserAsync(56);

        response.StatusCode.Should().Be(200);
        response.Data!.HasPassword.Should().BeFalse();
        response.Data.HasEmail.Should().BeFalse();
        response.Data.LinkedProviders.Should().Equal(ExternalIdentityProvider.Google);
        System.Text.Json.JsonSerializer.Serialize(response.Data).Should().NotContain("google-sub-secret");
    }

    [Test]
    public async Task GetCurrentUserAsync_WhenUserIsMissingOrInactive_ShouldReturn401UserInactive()
    {
        // Cenário: Consulta do usuário atual quando o ID não existe ou a conta está desativada.
        // Objetivo: Retornar HTTP 401 com MessageKey UserInactive em ambos os casos.
        _userRepositoryMock.Setup(r => r.GetByIdWithExternalLoginsAsync(404, It.IsAny<CancellationToken>())).ReturnsAsync((UserKink?)null);

        var inactiveUser = CreateActiveUser(id: 405, login: "Inactive_User", email: "inactive@example.com", password: "Strong@Password1");
        inactiveUser.Deactivate();
        _userRepositoryMock.Setup(r => r.GetByIdWithExternalLoginsAsync(405, It.IsAny<CancellationToken>())).ReturnsAsync(inactiveUser);

        var missingResponse = await _sut.GetCurrentUserAsync(404);
        var inactiveResponse = await _sut.GetCurrentUserAsync(405);

        missingResponse.Success.Should().BeFalse();
        missingResponse.Unauthorized.Should().BeTrue();
        missingResponse.StatusCode.Should().Be(401);
        missingResponse.MessageKey.Should().Be(AuthenticationMessageKeys.UserInactive);

        inactiveResponse.Success.Should().BeFalse();
        inactiveResponse.Unauthorized.Should().BeTrue();
        inactiveResponse.StatusCode.Should().Be(401);
        inactiveResponse.MessageKey.Should().Be(AuthenticationMessageKeys.UserInactive);
    }

    [Test]
    public async Task LoginAndRefresh_WhenUserHasExternalLogins_ShouldPopulateLinkedProviders()
    {
        var user = CreateActiveUser(id: 92, login: "Alex_Ext", email: "alex_ext@example.com", password: "Strong@Password1");
        user.ExternalLogins.Add(new UserKinkExternalLogin
        {
            UserKinkId = 92,
            Provider = ExternalIdentityProvider.Google,
            ProviderSubjectHash = "sub-92-hash"
        });
        SetupGetByLogin("Alex_Ext", user);
        _userRepositoryMock.Setup(r => r.UpdateAsync(user, It.IsAny<CancellationToken>())).ReturnsAsync(user);
        _refreshTokenRepositoryMock.Setup(r => r.AddAsync(It.IsAny<UserKinkRefreshToken>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkRefreshToken t, CancellationToken _) => t);

        var loginResponse = await _sut.LoginAsync(new LoginDto { LoginOrEmail = "Alex_Ext", Password = "Strong@Password1" });

        var rawToken = "fallback-refresh";
        var tokenHash = JwtTokens.ComputeTokenHash(rawToken);
        var stored = new UserKinkRefreshToken
        {
            Id = 93,
            UserKinkId = 92,
            UserKink = null!,
            TokenHash = tokenHash,
            ExpiresAtUtc = DateTime.UtcNow.AddDays(3),
            IsActive = true
        };
        _refreshTokenRepositoryMock.Setup(r => r.GetByTokenHashAsync(tokenHash, It.IsAny<CancellationToken>())).ReturnsAsync(stored);
        _refreshTokenRepositoryMock.Setup(r => r.UpdateAsync(stored, It.IsAny<CancellationToken>())).ReturnsAsync(stored);
        _userRepositoryMock.Setup(r => r.GetByIdWithExternalLoginsAsync(92, It.IsAny<CancellationToken>())).ReturnsAsync(user);

        var refreshResponse = await _sut.RefreshTokenAsync(new RefreshTokenDto { Token = rawToken });

        using (Assert.EnterMultipleScope())
        {
            loginResponse.StatusCode.Should().Be(200);
            loginResponse.Data!.User.LinkedProviders.Should().Equal(ExternalIdentityProvider.Google);
            refreshResponse.StatusCode.Should().Be(200);
            refreshResponse.Data!.User.LinkedProviders.Should().Equal(ExternalIdentityProvider.Google);
        }
    }

    private void VerifyActivationEmailNeverSent() =>
        _emailDispatchMock.Verify(
            d => d.SendActivationAsync(
                It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string?>(), It.IsAny<CancellationToken>()),
            Times.Never);

    private void VerifyPasswordChangedConfirmationNeverSent() =>
        _emailDispatchMock.Verify(
            d => d.SendPasswordChangedConfirmationAsync(
                It.IsAny<string>(), It.IsAny<string>(), It.IsAny<DateTime>(), It.IsAny<string?>(), It.IsAny<string?>(), It.IsAny<CancellationToken>()),
            Times.Never);

    [Test]
    public async Task LoginAsync_WhenLegacyUserAuthenticatesByEmail_ShouldUpdateEmailPepperAndVersion()
    {
        var user = CreateActiveUser(id: 61, login: "Legacy_User", email: "legacy@example.com", password: "Strong@Password1");
        user.EmailHashPeppered = null;
        user.EmailHashPepperedVersion = null;

        SetupGetByEmail("legacy@example.com", user);
        _userRepositoryMock.Setup(r => r.UpdateAsync(user, It.IsAny<CancellationToken>())).ReturnsAsync(user);
        _refreshTokenRepositoryMock
            .Setup(r => r.AddAsync(It.IsAny<UserKinkRefreshToken>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkRefreshToken t, CancellationToken _) => t);

        var response = await _sut.LoginAsync(new LoginDto { LoginOrEmail = "  LEGACY@example.com ", Password = "Strong@Password1" });

        var (expectedHash, expectedVersion) = _identityProtection.ComputeCurrentPepperedEmailHash(new Email("legacy@example.com"));
        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            user.EmailHashPeppered.Should().Be(expectedHash);
            user.EmailHashPepperedVersion.Should().Be(expectedVersion);
        }
        _userRepositoryMock.Verify(r => r.UpdateAsync(user, It.IsAny<CancellationToken>()), Times.Once);
    }

    [Test]
    public async Task LoginAsync_WhenLegacyUserProvidesWrongPassword_ShouldNotUpdateEmailPepper()
    {
        var user = CreateActiveUser(id: 62, login: "Legacy_User", email: "legacy@example.com", password: "Strong@Password1");
        user.EmailHashPeppered = null;
        user.EmailHashPepperedVersion = null;

        SetupGetByEmail("legacy@example.com", user);

        var response = await _sut.LoginAsync(new LoginDto { LoginOrEmail = "legacy@example.com", Password = "Wrong@Password1" });

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(401);
            user.EmailHashPeppered.Should().BeNull();
            user.EmailHashPepperedVersion.Should().BeNull();
        }
        _userRepositoryMock.Verify(r => r.UpdateAsync(It.IsAny<UserKink>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Test]
    public async Task ForgotPasswordAsync_WhenLegacyActiveUserRequestsRecovery_ShouldUpdateEmailPepperAndVersion()
    {
        var user = CreateActiveUser(id: 63, login: "Legacy_User", email: "legacy@example.com", password: "Strong@Password1");
        user.EmailHashPeppered = null;
        user.EmailHashPepperedVersion = null;

        SetupGetByEmail("legacy@example.com", user);
        _userRepositoryMock.Setup(r => r.UpdateAsync(user, It.IsAny<CancellationToken>())).ReturnsAsync(user);

        var response = await _sut.ForgotPasswordAsync(new ForgotPasswordRequestDto("legacy@example.com"));

        var (expectedHash, expectedVersion) = _identityProtection.ComputeCurrentPepperedEmailHash(new Email("legacy@example.com"));
        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            user.EmailHashPeppered.Should().Be(expectedHash);
            user.EmailHashPepperedVersion.Should().Be(expectedVersion);
        }
        _userRepositoryMock.Verify(r => r.UpdateAsync(user, It.IsAny<CancellationToken>()), Times.Once);
    }

    [Test]
    public async Task ResetPasswordWithTemporaryAsync_WhenLegacyUserCompletesReset_ShouldUpdateEmailPepperAndVersion()
    {
        var user = CreateActiveUser(id: 64, login: "Legacy_User", email: "legacy@example.com", password: "Strong@Password1");
        user.EmailHashPeppered = null;
        user.EmailHashPepperedVersion = null;
        user.TemporaryPasswordHash = PasswordHasherFactory.GetHasher(PasswordAlgorithm.Bcrypt).HashPassword("Temp@Password9");
        user.TemporaryPasswordExpiresAtUtc = DateTime.UtcNow.AddMinutes(10);

        SetupGetByEmail("legacy@example.com", user);
        _userRepositoryMock.Setup(r => r.UpdateAsync(user, It.IsAny<CancellationToken>())).ReturnsAsync(user);

        var response = await _sut.ResetPasswordWithTemporaryAsync(
            new ResetPasswordWithTemporaryRequestDto("legacy@example.com", "Temp@Password9", "Brand@NewPass1", "Brand@NewPass1"));

        var (expectedHash, expectedVersion) = _identityProtection.ComputeCurrentPepperedEmailHash(new Email("legacy@example.com"));
        using (Assert.EnterMultipleScope())
        {
            response.Success.Should().BeTrue();
            user.EmailHashPeppered.Should().Be(expectedHash);
            user.EmailHashPepperedVersion.Should().Be(expectedVersion);
        }
        _userRepositoryMock.Verify(r => r.UpdateAsync(user, It.IsAny<CancellationToken>()), Times.Once);
    }

    [Test]
    public async Task ResetPasswordWithTemporaryAsync_WhenLegacyUserProvidesWrongTempPassword_ShouldNotUpdateEmailPepper()
    {
        var user = CreateActiveUser(id: 65, login: "Legacy_User", email: "legacy@example.com", password: "Strong@Password1");
        user.EmailHashPeppered = null;
        user.EmailHashPepperedVersion = null;
        user.TemporaryPasswordHash = PasswordHasherFactory.GetHasher(PasswordAlgorithm.Bcrypt).HashPassword("Temp@Password9");
        user.TemporaryPasswordExpiresAtUtc = DateTime.UtcNow.AddMinutes(10);

        SetupGetByEmail("legacy@example.com", user);

        var response = await _sut.ResetPasswordWithTemporaryAsync(
            new ResetPasswordWithTemporaryRequestDto("legacy@example.com", "Wrong@Password9", "Brand@NewPass1", "Brand@NewPass1"));

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(400);
            user.EmailHashPeppered.Should().BeNull();
            user.EmailHashPepperedVersion.Should().BeNull();
        }
        _userRepositoryMock.Verify(r => r.UpdateAsync(It.IsAny<UserKink>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    private void SetupActiveLoginExists(string login, bool exists)
    {
        var indexes = _identityProtection.ComputeLoginBlindIndexes(login);
        _userRepositoryMock
            .Setup(r => r.ActiveLoginBlindIndexExistsAsync(
                It.Is<IReadOnlyCollection<string>>(c => c.SequenceEqual(indexes)),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(exists);
    }

    private void SetupActiveEmailExists(string email, bool exists)
    {
        var vo = new Email(email);
        var peppered = _identityProtection.ComputePepperedEmailHashes(vo);
        var legacy = _identityProtection.ComputeLegacyEmailHash(vo);
        _userRepositoryMock
            .Setup(r => r.ActiveEmailHashExistsAsync(
                It.Is<IReadOnlyCollection<string>>(c => c.SequenceEqual(peppered)),
                legacy,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(exists);
    }

    private void SetupGetByLogin(string login, UserKink? user)
    {
        var indexes = _identityProtection.ComputeLoginBlindIndexes(login);
        _userRepositoryMock
            .Setup(r => r.GetByLoginBlindIndexesAsync(
                It.Is<IReadOnlyCollection<string>>(c => c.SequenceEqual(indexes)),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(user);
    }

    private void SetupGetByEmail(string email, UserKink? user)
    {
        var vo = new Email(email);
        var peppered = _identityProtection.ComputePepperedEmailHashes(vo);
        var legacy = _identityProtection.ComputeLegacyEmailHash(vo);
        _userRepositoryMock
            .Setup(r => r.GetByEmailHashesAsync(
                It.Is<IReadOnlyCollection<string>>(c => c.SequenceEqual(peppered)),
                legacy,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(user);
    }

    private void SetupGetByLoginOrEmail(string loginOrEmail, UserKink? user)
    {
        if (loginOrEmail.Contains('@'))
        {
            SetupGetByEmail(loginOrEmail, user);
        }
        else
        {
            SetupGetByLogin(loginOrEmail, user);
        }
    }

    private static UserKink CreateActiveUser(long id, string login, string email, string password)
    {
        var hash = PasswordHasherFactory.GetHasher(PasswordAlgorithm.Bcrypt).HashPassword(password);
        var user = new UserKink
        {
            Id = id,
            PasswordHash = hash,
            IsActive = true
        };
        user.SetLogin(login);
        user.SetEmail(email);
        return user;
    }
}
