using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Account;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Options;
using Microsoft.Extensions.Options;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;
using SmartCoreHub.Core.SDK.Domain.Interfaces;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;

namespace KinkConsentManager.Core.Service.Services;

/// <summary>
/// Dependências de aceite dos Termos de Uso do <see cref="AccountService"/>.
/// </summary>
public sealed class AccountTermsDependencies
{
    /// <summary>Repositório de aceitações dos Termos de Uso (opcional em testes legados).</summary>
    public IUserKinkAcceptedTermRepository? AcceptedTermRepository { get; }

    /// <summary>Opções de versionamento dos Termos de Uso.</summary>
    public TermsOfUseOptions TermsOptions { get; }

    /// <summary>Texto versionado dos Termos, usado para gravar idioma e hash no aceite (opcional em testes legados).</summary>
    public ITermsDocumentService? TermsDocuments { get; }

    /// <summary>
    /// Inicializa uma nova instância de <see cref="AccountTermsDependencies"/>.
    /// </summary>
    public AccountTermsDependencies(
        IUserKinkAcceptedTermRepository? acceptedTermRepository = null,
        IOptions<TermsOfUseOptions>? termsOptions = null,
        ITermsDocumentService? termsDocuments = null)
    {
        AcceptedTermRepository = acceptedTermRepository;
        TermsOptions = termsOptions?.Value ?? new TermsOfUseOptions();
        TermsDocuments = termsDocuments;
    }
}

/// <summary>
/// Dependências de persistência e cache do <see cref="AccountService"/>.
/// </summary>
public sealed class AccountPersistenceDependencies
{
    /// <summary>Repositório de usuários.</summary>
    public IUserKinkRepository UserKinkRepository { get; }

    /// <summary>Repositório de refresh tokens.</summary>
    public IUserKinkRefreshTokenRepository RefreshTokenRepository { get; }

    /// <summary>Serviço de cache de checklists públicos compartilhados.</summary>
    public ISharedChecklistCacheService SharedChecklistCacheService { get; }

    /// <summary>Dependências de aceite dos Termos de Uso.</summary>
    public AccountTermsDependencies Terms { get; }

    /// <summary>Mapeador de entidades para DTOs públicos.</summary>
    public ISmartCoreHubMapper? Mapper { get; }

    /// <summary>Cache multi-tier opcional de identidade na autenticação (invalidação pós-commit).</summary>
    public IAuthIdentityCacheService? AuthIdentityCache { get; }

    /// <summary>
    /// Inicializa uma nova instância de <see cref="AccountPersistenceDependencies"/>.
    /// </summary>
    public AccountPersistenceDependencies(
        IUserKinkRepository userKinkRepository,
        IUserKinkRefreshTokenRepository refreshTokenRepository,
        ISharedChecklistCacheService sharedChecklistCacheService,
        AccountTermsDependencies terms,
        ISmartCoreHubMapper? mapper = null,
        IAuthIdentityCacheService? authIdentityCache = null)
    {
        UserKinkRepository = userKinkRepository ?? throw new ArgumentNullException(nameof(userKinkRepository));
        RefreshTokenRepository = refreshTokenRepository ?? throw new ArgumentNullException(nameof(refreshTokenRepository));
        SharedChecklistCacheService = sharedChecklistCacheService
            ?? throw new ArgumentNullException(nameof(sharedChecklistCacheService));
        Terms = terms ?? throw new ArgumentNullException(nameof(terms));
        Mapper = mapper;
        AuthIdentityCache = authIdentityCache;
    }
}

/// <summary>
/// Dependências de identidade externa do <see cref="AccountService"/> (reautenticação para exclusão de contas sem senha).
/// </summary>
public sealed class AccountExternalIdentityDependencies
{
    /// <summary>Facade de validação de ID tokens externos.</summary>
    public IExternalIdentityService ExternalIdentityService { get; }

    /// <summary>Repositório dos vínculos externos.</summary>
    public IUserKinkExternalLoginRepository ExternalLoginRepository { get; }

    /// <summary>Serviço especializado de proteção de identidade dos usuários.</summary>
    public IUserIdentityProtectionService IdentityProtection { get; }

    /// <summary>
    /// Inicializa uma nova instância de <see cref="AccountExternalIdentityDependencies"/>.
    /// </summary>
    public AccountExternalIdentityDependencies(
        IExternalIdentityService externalIdentityService,
        IUserKinkExternalLoginRepository externalLoginRepository,
        IUserIdentityProtectionService identityProtection)
    {
        ExternalIdentityService = externalIdentityService
            ?? throw new ArgumentNullException(nameof(externalIdentityService));
        ExternalLoginRepository = externalLoginRepository
            ?? throw new ArgumentNullException(nameof(externalLoginRepository));
        IdentityProtection = identityProtection
            ?? throw new ArgumentNullException(nameof(identityProtection));
    }
}

/// <summary>
/// Dependências de validação e localização do <see cref="AccountService"/>.
/// </summary>
public sealed class AccountValidationDependencies
{
    /// <summary>Validador de alteração de senha.</summary>
    public IValidator<ChangePasswordRequestDto> ChangePasswordValidator { get; }

    /// <summary>Validador de exclusão definitiva da conta.</summary>
    public IValidator<DeleteAccountRequestDto> DeleteAccountValidator { get; }

    /// <summary>Validador de aceite dos Termos de Uso.</summary>
    public IValidator<AcceptTermsRequestDto>? AcceptTermsValidator { get; }

    /// <summary>Serviço centralizado de mensagens localizadas.</summary>
    public IValidationMessageService ValidationMessages { get; }

    /// <summary>Serviço de localização de erros do SDK.</summary>
    public IErrorGetLocalizationService ErrorLocalizationService { get; }

    /// <summary>
    /// Inicializa uma nova instância de <see cref="AccountValidationDependencies"/>.
    /// </summary>
    public AccountValidationDependencies(
        IValidator<ChangePasswordRequestDto> changePasswordValidator,
        IValidator<DeleteAccountRequestDto> deleteAccountValidator,
        IValidationMessageService validationMessages,
        IErrorGetLocalizationService errorLocalizationService,
        IValidator<AcceptTermsRequestDto>? acceptTermsValidator = null)
    {
        ChangePasswordValidator = changePasswordValidator
            ?? throw new ArgumentNullException(nameof(changePasswordValidator));
        DeleteAccountValidator = deleteAccountValidator
            ?? throw new ArgumentNullException(nameof(deleteAccountValidator));
        ValidationMessages = validationMessages ?? throw new ArgumentNullException(nameof(validationMessages));
        ErrorLocalizationService = errorLocalizationService
            ?? throw new ArgumentNullException(nameof(errorLocalizationService));
        AcceptTermsValidator = acceptTermsValidator;
    }
}
