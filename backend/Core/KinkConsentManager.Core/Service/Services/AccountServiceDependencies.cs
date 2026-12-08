using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Account;
using KinkConsentManager.Core.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;
using SmartCoreHub.Core.SDK.Domain.Interfaces;

namespace KinkConsentManager.Core.Service.Services;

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

    /// <summary>
    /// Inicializa uma nova instância de <see cref="AccountPersistenceDependencies"/>.
    /// </summary>
    public AccountPersistenceDependencies(
        IUserKinkRepository userKinkRepository,
        IUserKinkRefreshTokenRepository refreshTokenRepository,
        ISharedChecklistCacheService sharedChecklistCacheService)
    {
        UserKinkRepository = userKinkRepository ?? throw new ArgumentNullException(nameof(userKinkRepository));
        RefreshTokenRepository = refreshTokenRepository ?? throw new ArgumentNullException(nameof(refreshTokenRepository));
        SharedChecklistCacheService = sharedChecklistCacheService
            ?? throw new ArgumentNullException(nameof(sharedChecklistCacheService));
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
        IErrorGetLocalizationService errorLocalizationService)
    {
        ChangePasswordValidator = changePasswordValidator
            ?? throw new ArgumentNullException(nameof(changePasswordValidator));
        DeleteAccountValidator = deleteAccountValidator
            ?? throw new ArgumentNullException(nameof(deleteAccountValidator));
        ValidationMessages = validationMessages ?? throw new ArgumentNullException(nameof(validationMessages));
        ErrorLocalizationService = errorLocalizationService
            ?? throw new ArgumentNullException(nameof(errorLocalizationService));
    }
}
