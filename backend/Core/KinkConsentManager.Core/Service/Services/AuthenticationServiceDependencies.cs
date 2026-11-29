using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Service.Security;
using SmartCoreHub.Core.SDK.Application.Transactions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.DTOs.Entities;
using SmartCoreHub.Core.SDK.Domain.Interfaces;
using SmartCoreHub.Core.SDK.Service.Validation;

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

    /// <summary>Executor de transações.</summary>
    public ITransactionExecutor TransactionExecutor { get; }

    /// <summary>
    /// Inicializa uma nova instância de <see cref="AuthenticationPersistenceDependencies"/>.
    /// </summary>
    public AuthenticationPersistenceDependencies(
        IUserKinkRepository userKinkRepository,
        IUserKinkRefreshTokenRepository refreshTokenRepository,
        ITransactionExecutor transactionExecutor)
    {
        UserKinkRepository = userKinkRepository ?? throw new ArgumentNullException(nameof(userKinkRepository));
        RefreshTokenRepository = refreshTokenRepository ?? throw new ArgumentNullException(nameof(refreshTokenRepository));
        TransactionExecutor = transactionExecutor ?? throw new ArgumentNullException(nameof(transactionExecutor));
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

    /// <summary>
    /// Inicializa uma nova instância de <see cref="AuthenticationSecurityDependencies"/>.
    /// </summary>
    public AuthenticationSecurityDependencies(
        IJwtTokenService jwtTokenService,
        ITokenConfigurationDto tokenConfig,
        IRefreshTokenCleanupScheduler refreshTokenCleanupScheduler)
    {
        JwtTokenService = jwtTokenService ?? throw new ArgumentNullException(nameof(jwtTokenService));
        TokenConfig = tokenConfig ?? throw new ArgumentNullException(nameof(tokenConfig));
        RefreshTokenCleanupScheduler = refreshTokenCleanupScheduler
            ?? throw new ArgumentNullException(nameof(refreshTokenCleanupScheduler));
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
