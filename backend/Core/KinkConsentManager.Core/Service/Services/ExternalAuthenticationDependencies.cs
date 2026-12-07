using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Account;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;
using KinkConsentManager.Core.Service.Security;
using SmartCoreHub.Core.SDK.Application.Transactions;
using SmartCoreHub.Core.SDK.Domain.Interfaces;

namespace KinkConsentManager.Core.Service.Services;

/// <summary>
/// Dependências compartilhadas por <see cref="ExternalAuthenticationService"/> e <see cref="ExternalLoginAccountService"/>.
/// </summary>
public sealed class ExternalAuthenticationDependencies
{
    /// <summary>
    /// Inicializa uma nova instância de <see cref="ExternalAuthenticationDependencies"/>.
    /// </summary>
    public ExternalAuthenticationDependencies(
        IExternalIdentityService externalIdentityService,
        IUserKinkRepository userKinkRepository,
        IUserKinkExternalLoginRepository externalLoginRepository,
        IUserKinkRefreshTokenRepository refreshTokenRepository,
        IExecutionStrategyTransactionExecutor transactionExecutor,
        IUserSessionIssuer sessionIssuer,
        IJwtTokenService jwtTokenService,
        IValidator<ExternalLoginRequestDto> externalLoginValidator,
        IValidator<LinkExternalLoginRequestDto> linkValidator,
        IValidator<ChangeLoginRequestDto> changeLoginValidator,
        IValidationMessageService validationMessages,
        IErrorGetLocalizationService errorLocalizationService)
    {
        ExternalIdentityService = externalIdentityService ?? throw new ArgumentNullException(nameof(externalIdentityService));
        UserKinkRepository = userKinkRepository ?? throw new ArgumentNullException(nameof(userKinkRepository));
        ExternalLoginRepository = externalLoginRepository ?? throw new ArgumentNullException(nameof(externalLoginRepository));
        RefreshTokenRepository = refreshTokenRepository ?? throw new ArgumentNullException(nameof(refreshTokenRepository));
        TransactionExecutor = transactionExecutor ?? throw new ArgumentNullException(nameof(transactionExecutor));
        SessionIssuer = sessionIssuer ?? throw new ArgumentNullException(nameof(sessionIssuer));
        JwtTokenService = jwtTokenService ?? throw new ArgumentNullException(nameof(jwtTokenService));
        ExternalLoginValidator = externalLoginValidator ?? throw new ArgumentNullException(nameof(externalLoginValidator));
        LinkValidator = linkValidator ?? throw new ArgumentNullException(nameof(linkValidator));
        ChangeLoginValidator = changeLoginValidator ?? throw new ArgumentNullException(nameof(changeLoginValidator));
        ValidationMessages = validationMessages ?? throw new ArgumentNullException(nameof(validationMessages));
        ErrorLocalizationService = errorLocalizationService ?? throw new ArgumentNullException(nameof(errorLocalizationService));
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

    /// <summary>Validador do login externo.</summary>
    public IValidator<ExternalLoginRequestDto> ExternalLoginValidator { get; }

    /// <summary>Validador do vínculo externo.</summary>
    public IValidator<LinkExternalLoginRequestDto> LinkValidator { get; }

    /// <summary>Validador da troca de login.</summary>
    public IValidator<ChangeLoginRequestDto> ChangeLoginValidator { get; }

    /// <summary>Mensagens localizadas.</summary>
    public IValidationMessageService ValidationMessages { get; }

    /// <summary>Localização de erros do SDK.</summary>
    public IErrorGetLocalizationService ErrorLocalizationService { get; }
}
