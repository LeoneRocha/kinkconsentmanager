using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Account;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;
using KinkConsentManager.Core.Service.Security;
using SmartCoreHub.Core.SDK.Application.Transactions;
using SmartCoreHub.Core.SDK.Domain.Interfaces;

namespace KinkConsentManager.Core.Service.Services;

/// <summary>
/// Dependências de persistência compartilhadas por <see cref="ExternalAuthenticationService"/> e <see cref="ExternalLoginAccountService"/>.
/// </summary>
public sealed class ExternalAuthenticationPersistenceDependencies
{
    /// <summary>
    /// Inicializa uma nova instância de <see cref="ExternalAuthenticationPersistenceDependencies"/>.
    /// </summary>
    public ExternalAuthenticationPersistenceDependencies(
        IUserKinkRepository userKinkRepository,
        IUserKinkExternalLoginRepository externalLoginRepository,
        IUserKinkRefreshTokenRepository refreshTokenRepository,
        IExecutionStrategyTransactionExecutor transactionExecutor,
        IUserKinkChecklistShareRepository? checklistShareRepository = null,
        ISharedChecklistCacheService? sharedChecklistCache = null,
        IAuthIdentityCacheService? authIdentityCache = null)
    {
        UserKinkRepository = userKinkRepository ?? throw new ArgumentNullException(nameof(userKinkRepository));
        ExternalLoginRepository = externalLoginRepository ?? throw new ArgumentNullException(nameof(externalLoginRepository));
        RefreshTokenRepository = refreshTokenRepository ?? throw new ArgumentNullException(nameof(refreshTokenRepository));
        TransactionExecutor = transactionExecutor ?? throw new ArgumentNullException(nameof(transactionExecutor));
        ChecklistShareRepository = checklistShareRepository;
        SharedChecklistCache = sharedChecklistCache;
        AuthIdentityCache = authIdentityCache;
    }

    /// <summary>Repositório de usuários.</summary>
    public IUserKinkRepository UserKinkRepository { get; }

    /// <summary>Repositório de vínculos externos.</summary>
    public IUserKinkExternalLoginRepository ExternalLoginRepository { get; }

    /// <summary>Repositório de refresh tokens.</summary>
    public IUserKinkRefreshTokenRepository RefreshTokenRepository { get; }

    /// <summary>Executor de transações compatível com <c>EnableRetryOnFailure</c>.</summary>
    public IExecutionStrategyTransactionExecutor TransactionExecutor { get; }

    /// <summary>Repositório opcional de compartilhamentos (invalidação na troca de login).</summary>
    public IUserKinkChecklistShareRepository? ChecklistShareRepository { get; }

    /// <summary>Serviço opcional de cache de compartilhamentos (invalidação na troca de login).</summary>
    public ISharedChecklistCacheService? SharedChecklistCache { get; }

    /// <summary>Cache multi-tier opcional de identidade na autenticação (<c>AuthIdentityLookup</c>).</summary>
    public IAuthIdentityCacheService? AuthIdentityCache { get; }
}

/// <summary>
/// Dependências de segurança e sessão compartilhadas por <see cref="ExternalAuthenticationService"/> e <see cref="ExternalLoginAccountService"/>.
/// </summary>
public sealed class ExternalAuthenticationSecurityDependencies
{
    /// <summary>
    /// Inicializa uma nova instância de <see cref="ExternalAuthenticationSecurityDependencies"/>.
    /// </summary>
    public ExternalAuthenticationSecurityDependencies(
        IExternalIdentityService externalIdentityService,
        IUserSessionIssuer sessionIssuer,
        IJwtTokenService jwtTokenService,
        IUserIdentityProtectionService identityProtection)
    {
        ExternalIdentityService = externalIdentityService ?? throw new ArgumentNullException(nameof(externalIdentityService));
        SessionIssuer = sessionIssuer ?? throw new ArgumentNullException(nameof(sessionIssuer));
        JwtTokenService = jwtTokenService ?? throw new ArgumentNullException(nameof(jwtTokenService));
        IdentityProtection = identityProtection ?? throw new ArgumentNullException(nameof(identityProtection));
    }

    /// <summary>Facade de validação de ID tokens externos.</summary>
    public IExternalIdentityService ExternalIdentityService { get; }

    /// <summary>Emissor de sessão.</summary>
    public IUserSessionIssuer SessionIssuer { get; }

    /// <summary>Serviço JWT (hash do refresh token da sessão atual).</summary>
    public IJwtTokenService JwtTokenService { get; }

    /// <summary>Serviço de proteção e lookup criptográfico de identidade.</summary>
    public IUserIdentityProtectionService IdentityProtection { get; }
}

/// <summary>
/// Dependências de validação e localização compartilhadas por <see cref="ExternalAuthenticationService"/> e <see cref="ExternalLoginAccountService"/>.
/// </summary>
public sealed class ExternalAuthenticationValidationDependencies
{
    /// <summary>
    /// Inicializa uma nova instância de <see cref="ExternalAuthenticationValidationDependencies"/>.
    /// </summary>
    public ExternalAuthenticationValidationDependencies(
        IValidator<ExternalLoginRequestDto> externalLoginValidator,
        IValidator<LinkExternalLoginRequestDto> linkValidator,
        IValidator<ChangeLoginRequestDto> changeLoginValidator,
        IValidationMessageService validationMessages,
        IErrorGetLocalizationService errorLocalizationService)
    {
        ExternalLoginValidator = externalLoginValidator ?? throw new ArgumentNullException(nameof(externalLoginValidator));
        LinkValidator = linkValidator ?? throw new ArgumentNullException(nameof(linkValidator));
        ChangeLoginValidator = changeLoginValidator ?? throw new ArgumentNullException(nameof(changeLoginValidator));
        ValidationMessages = validationMessages ?? throw new ArgumentNullException(nameof(validationMessages));
        ErrorLocalizationService = errorLocalizationService ?? throw new ArgumentNullException(nameof(errorLocalizationService));
    }

    /// <summary>Validador do login externo.</summary>
    public IValidator<ExternalLoginRequestDto> ExternalLoginValidator { get; }

    /// <summary>Repositório opcional de compartilhamentos (invalidação na troca de login).</summary>
    public IUserKinkChecklistShareRepository? ChecklistShareRepository { get; }

    /// <summary>Serviço opcional de cache de compartilhamentos (invalidação na troca de login).</summary>
    public ISharedChecklistCacheService? SharedChecklistCache { get; }

    /// <summary>Cache multi-tier opcional de identidade na autenticação (<c>AuthIdentityLookup</c>).</summary>
    public IAuthIdentityCacheService? AuthIdentityCache { get; }

    /// <summary>Validador do vínculo externo.</summary>
    public IValidator<LinkExternalLoginRequestDto> LinkValidator { get; }

    /// <summary>Validador da troca de login.</summary>
    public IValidator<ChangeLoginRequestDto> ChangeLoginValidator { get; }

    /// <summary>Mensagens localizadas.</summary>
    public IValidationMessageService ValidationMessages { get; }

    /// <summary>Localização de erros do SDK.</summary>
    public IErrorGetLocalizationService ErrorLocalizationService { get; }
}

/// <summary>
/// Dependências compartilhadas por <see cref="ExternalAuthenticationService"/> e <see cref="ExternalLoginAccountService"/>.
/// </summary>
public sealed class ExternalAuthenticationDependencies
{
    /// <summary>
    /// Inicializa uma nova instância de <see cref="ExternalAuthenticationDependencies"/>.
    /// </summary>
    public ExternalAuthenticationDependencies(
        ExternalAuthenticationPersistenceDependencies persistence,
        ExternalAuthenticationSecurityDependencies security,
        ExternalAuthenticationValidationDependencies validation)
    {
        ArgumentNullException.ThrowIfNull(persistence);
        ArgumentNullException.ThrowIfNull(security);
        ArgumentNullException.ThrowIfNull(validation);

        ExternalIdentityService = security.ExternalIdentityService;
        UserKinkRepository = persistence.UserKinkRepository;
        ExternalLoginRepository = persistence.ExternalLoginRepository;
        RefreshTokenRepository = persistence.RefreshTokenRepository;
        TransactionExecutor = persistence.TransactionExecutor;
        ChecklistShareRepository = persistence.ChecklistShareRepository;
        SharedChecklistCache = persistence.SharedChecklistCache;
        AuthIdentityCache = persistence.AuthIdentityCache;
        SessionIssuer = security.SessionIssuer;
        JwtTokenService = security.JwtTokenService;
        IdentityProtection = security.IdentityProtection;
        ExternalLoginValidator = validation.ExternalLoginValidator;
        LinkValidator = validation.LinkValidator;
        ChangeLoginValidator = validation.ChangeLoginValidator;
        ValidationMessages = validation.ValidationMessages;
        ErrorLocalizationService = validation.ErrorLocalizationService;
    }

    /// <summary>Facade de validação de ID tokens externos.</summary>
    public IExternalIdentityService ExternalIdentityService { get; }

    /// <summary>Repositório de usuários.</summary>
    public IUserKinkRepository UserKinkRepository { get; }

    /// <summary>Repositório de vínculos externos.</summary>
    public IUserKinkExternalLoginRepository ExternalLoginRepository { get; }

    /// <summary>Repositório de refresh tokens.</summary>
    public IUserKinkRefreshTokenRepository RefreshTokenRepository { get; }

    /// <summary>Executor de transações compatível com <c>EnableRetryOnFailure</c>.</summary>
    public IExecutionStrategyTransactionExecutor TransactionExecutor { get; }

    /// <summary>Emissor de sessão.</summary>
    public IUserSessionIssuer SessionIssuer { get; }

    /// <summary>Serviço JWT (hash do refresh token da sessão atual).</summary>
    public IJwtTokenService JwtTokenService { get; }

    /// <summary>Serviço de proteção e lookup criptográfico de identidade.</summary>
    public IUserIdentityProtectionService IdentityProtection { get; }

    /// <summary>Validador do login externo.</summary>
    public IValidator<ExternalLoginRequestDto> ExternalLoginValidator { get; }

    /// <summary>Repositório opcional de compartilhamentos (invalidação na troca de login).</summary>
    public IUserKinkChecklistShareRepository? ChecklistShareRepository { get; }

    /// <summary>Serviço opcional de cache de compartilhamentos (invalidação na troca de login).</summary>
    public ISharedChecklistCacheService? SharedChecklistCache { get; }

    /// <summary>Cache multi-tier opcional de identidade na autenticação (<c>AuthIdentityLookup</c>).</summary>
    public IAuthIdentityCacheService? AuthIdentityCache { get; }

    /// <summary>Validador do vínculo externo.</summary>
    public IValidator<LinkExternalLoginRequestDto> LinkValidator { get; }

    /// <summary>Validador da troca de login.</summary>
    public IValidator<ChangeLoginRequestDto> ChangeLoginValidator { get; }

    /// <summary>Mensagens localizadas.</summary>
    public IValidationMessageService ValidationMessages { get; }

    /// <summary>Localização de erros do SDK.</summary>
    public IErrorGetLocalizationService ErrorLocalizationService { get; }
}
