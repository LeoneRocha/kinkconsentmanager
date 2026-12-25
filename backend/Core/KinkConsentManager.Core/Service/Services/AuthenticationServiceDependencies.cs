using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Options;
using KinkConsentManager.Core.Service.Security;
using Microsoft.Extensions.Options;
using SmartCoreHub.Core.SDK.Application.Transactions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.DTOs.Entities;
using SmartCoreHub.Core.SDK.Domain.Interfaces;
using SmartCoreHub.Core.SDK.Service.Validation;
using SmartCoreHub.Core.SDK.Domain.Security.Protection;

namespace KinkConsentManager.Core.Service.Services;

/// <summary>
/// Dependências de persistência e transação do <see cref="AuthenticationService"/>.
/// </summary>
public sealed class AuthenticationPersistenceDependencies
{
    /// <summary>Repositório de usuários.</summary>
    public IUserKinkRepository UserKinkRepository { get; }

    /// <summary>Repositório de refresh tokens.</summary>
    public IUserKinkRefreshTokenRepository RefreshTokenRepository { get; }

    /// <summary>Executor de transações compatível com <c>EnableRetryOnFailure</c> (<c>IExecutionStrategy</c>).</summary>
    public IExecutionStrategyTransactionExecutor TransactionExecutor { get; }

    /// <summary>Cache multi-tier opcional de identidade na autenticação (<c>AuthIdentityLookup</c>).</summary>
    public IAuthIdentityCacheService? AuthIdentityCache { get; }

    /// <summary>
    /// Inicializa uma nova instância de <see cref="AuthenticationPersistenceDependencies"/>.
    /// </summary>
    public AuthenticationPersistenceDependencies(
        IUserKinkRepository userKinkRepository,
        IUserKinkRefreshTokenRepository refreshTokenRepository,
        IExecutionStrategyTransactionExecutor transactionExecutor,
        IAuthIdentityCacheService? authIdentityCache = null)
    {
        UserKinkRepository = userKinkRepository ?? throw new ArgumentNullException(nameof(userKinkRepository));
        RefreshTokenRepository = refreshTokenRepository ?? throw new ArgumentNullException(nameof(refreshTokenRepository));
        TransactionExecutor = transactionExecutor ?? throw new ArgumentNullException(nameof(transactionExecutor));
        AuthIdentityCache = authIdentityCache;
    }
}

/// <summary>
/// Dependências de segurança e token do <see cref="AuthenticationService"/>.
/// </summary>
public sealed class AuthenticationSecurityDependencies
{
    /// <summary>Serviço JWT.</summary>
    public IJwtTokenService JwtTokenService { get; }

    /// <summary>Configuração de tokens.</summary>
    public ITokenConfigurationDto TokenConfig { get; }

    /// <summary>Scheduler fire-and-forget da limpeza de refresh tokens.</summary>
    public IRefreshTokenCleanupScheduler RefreshTokenCleanupScheduler { get; }

    /// <summary>Serviço especializado de proteção e lookup criptográfico de identidade.</summary>
    public IUserIdentityProtectionService IdentityProtection { get; }

    /// <summary>
    /// Inicializa uma nova instância de <see cref="AuthenticationSecurityDependencies"/>.
    /// </summary>
    public AuthenticationSecurityDependencies(
        IJwtTokenService jwtTokenService,
        ITokenConfigurationDto tokenConfig,
        IRefreshTokenCleanupScheduler refreshTokenCleanupScheduler,
        IUserIdentityProtectionService identityProtection)
    {
        JwtTokenService = jwtTokenService ?? throw new ArgumentNullException(nameof(jwtTokenService));
        TokenConfig = tokenConfig ?? throw new ArgumentNullException(nameof(tokenConfig));
        RefreshTokenCleanupScheduler = refreshTokenCleanupScheduler
            ?? throw new ArgumentNullException(nameof(refreshTokenCleanupScheduler));
        IdentityProtection = identityProtection ?? throw new ArgumentNullException(nameof(identityProtection));
    }
}

/// <summary>
/// Dependências de validação e localização do <see cref="AuthenticationService"/>.
/// </summary>
public sealed class AuthenticationValidationDependencies
{
    /// <summary>Validador de cadastro.</summary>
    public IValidator<RegisterUserKinkRequestDto> RegisterValidator { get; }

    /// <summary>Validador de login.</summary>
    public IValidator<LoginDto> LoginValidator { get; }

    /// <summary>Validador de refresh token.</summary>
    public IValidator<RefreshTokenDto> RefreshTokenValidator { get; }

    /// <summary>Validador de verificação de senha.</summary>
    public IValidator<PasswordVerificationInput> PasswordVerificationValidator { get; }

    /// <summary>Mensagens de validação localizadas.</summary>
    public IValidationMessageService ValidationMessages { get; }

    /// <summary>Localização de erros do SDK.</summary>
    public IErrorGetLocalizationService ErrorLocalizationService { get; }

    /// <summary>
    /// Inicializa uma nova instância de <see cref="AuthenticationValidationDependencies"/>.
    /// </summary>
    public AuthenticationValidationDependencies(
        IValidator<RegisterUserKinkRequestDto> registerValidator,
        IValidator<LoginDto> loginValidator,
        IValidator<RefreshTokenDto> refreshTokenValidator,
        IValidator<PasswordVerificationInput> passwordVerificationValidator,
        IValidationMessageService validationMessages,
        IErrorGetLocalizationService errorLocalizationService)
    {
        RegisterValidator = registerValidator ?? throw new ArgumentNullException(nameof(registerValidator));
        LoginValidator = loginValidator ?? throw new ArgumentNullException(nameof(loginValidator));
        RefreshTokenValidator = refreshTokenValidator ?? throw new ArgumentNullException(nameof(refreshTokenValidator));
        PasswordVerificationValidator = passwordVerificationValidator
            ?? throw new ArgumentNullException(nameof(passwordVerificationValidator));
        ValidationMessages = validationMessages ?? throw new ArgumentNullException(nameof(validationMessages));
        ErrorLocalizationService = errorLocalizationService
            ?? throw new ArgumentNullException(nameof(errorLocalizationService));
    }
}

/// <summary>
/// Dependências de ativação de conta, recuperação de senha e despacho de e-mail do <see cref="AuthenticationService"/>.
/// </summary>
public sealed class AuthenticationAccountDependencies
{
    /// <summary>Serviço de despacho de e-mails de conta (SmartCoreHub Notification Dispatch).</summary>
    public IAccountEmailDispatchService EmailDispatch { get; }

    /// <summary>Gerador de token de ativação (Base64URL + SHA-256).</summary>
    public IOpaqueTokenGenerator ActivationTokenGenerator { get; }

    /// <summary>Gerador de senha temporária compatível com a política de senha.</summary>
    public IRandomPasswordGenerator TemporaryPasswordGenerator { get; }

    /// <summary>Opções de ativação de conta.</summary>
    public AccountActivationOptions ActivationOptions { get; }

    /// <summary>Opções de recuperação de senha.</summary>
    public PasswordRecoveryOptions RecoveryOptions { get; }

    /// <summary>Opções de versionamento dos Termos de Uso.</summary>
    public TermsOfUseOptions TermsOptions { get; }

    /// <summary>Texto versionado dos Termos, usado para gravar idioma e hash no aceite (opcional em testes legados).</summary>
    public ITermsDocumentService? TermsDocuments { get; }

    /// <summary>
    /// Inicializa uma nova instância de <see cref="AuthenticationAccountDependencies"/>.
    /// </summary>
    public AuthenticationAccountDependencies(
        IAccountEmailDispatchService emailDispatch,
        IOpaqueTokenGenerator activationTokenGenerator,
        IRandomPasswordGenerator temporaryPasswordGenerator,
        IOptions<AccountActivationOptions> activationOptions,
        IOptions<PasswordRecoveryOptions> recoveryOptions,
        IOptions<TermsOfUseOptions>? termsOptions = null,
        ITermsDocumentService? termsDocuments = null)
    {
        EmailDispatch = emailDispatch ?? throw new ArgumentNullException(nameof(emailDispatch));
        ActivationTokenGenerator = activationTokenGenerator
            ?? throw new ArgumentNullException(nameof(activationTokenGenerator));
        TemporaryPasswordGenerator = temporaryPasswordGenerator
            ?? throw new ArgumentNullException(nameof(temporaryPasswordGenerator));
        ActivationOptions = activationOptions?.Value ?? throw new ArgumentNullException(nameof(activationOptions));
        RecoveryOptions = recoveryOptions?.Value ?? throw new ArgumentNullException(nameof(recoveryOptions));
        TermsOptions = termsOptions?.Value ?? new TermsOfUseOptions();
        TermsDocuments = termsDocuments;
    }
}

/// <summary>
/// Validadores dos fluxos de ativação de conta e recuperação de senha do <see cref="AuthenticationService"/>.
/// </summary>
public sealed class AuthenticationAccountValidationDependencies
{
    /// <summary>Validador de ativação de conta.</summary>
    public IValidator<ActivateAccountRequestDto> ActivateValidator { get; }

    /// <summary>Validador de reenvio de ativação.</summary>
    public IValidator<ResendActivationRequestDto> ResendActivationValidator { get; }

    /// <summary>Validador de solicitação de recuperação de senha.</summary>
    public IValidator<ForgotPasswordRequestDto> ForgotPasswordValidator { get; }

    /// <summary>Validador de troca de senha com senha temporária.</summary>
    public IValidator<ResetPasswordWithTemporaryRequestDto> ResetPasswordValidator { get; }

    /// <summary>
    /// Inicializa uma nova instância de <see cref="AuthenticationAccountValidationDependencies"/>.
    /// </summary>
    public AuthenticationAccountValidationDependencies(
        IValidator<ActivateAccountRequestDto> activateValidator,
        IValidator<ResendActivationRequestDto> resendActivationValidator,
        IValidator<ForgotPasswordRequestDto> forgotPasswordValidator,
        IValidator<ResetPasswordWithTemporaryRequestDto> resetPasswordValidator)
    {
        ActivateValidator = activateValidator ?? throw new ArgumentNullException(nameof(activateValidator));
        ResendActivationValidator = resendActivationValidator
            ?? throw new ArgumentNullException(nameof(resendActivationValidator));
        ForgotPasswordValidator = forgotPasswordValidator
            ?? throw new ArgumentNullException(nameof(forgotPasswordValidator));
        ResetPasswordValidator = resetPasswordValidator
            ?? throw new ArgumentNullException(nameof(resetPasswordValidator));
    }
}