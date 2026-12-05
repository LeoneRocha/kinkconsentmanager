using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Account;
using KinkConsentManager.Core.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using SmartCoreHub.Core.SDK.Domain.Interfaces;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;

namespace KinkConsentManager.Core.Service.Services;

/// <summary>
/// Dependências agrupadas do <see cref="AccountService"/> para manter assinatura enxuta de DI.
/// </summary>
public sealed class AccountServiceDependencies
{
    /// <summary>Repositório de usuários.</summary>
    public IUserKinkRepository UserKinkRepository { get; }

    /// <summary>Repositório de refresh tokens.</summary>
    public IUserKinkRefreshTokenRepository RefreshTokenRepository { get; }

    /// <summary>Serviço de cache de checklists públicos compartilhados.</summary>
    public ISharedChecklistCacheService SharedChecklistCacheService { get; }

    /// <summary>Validador de alteração de senha.</summary>
    public IValidator<ChangePasswordRequestDto> ChangePasswordValidator { get; }

    /// <summary>Validador de exclusão definitiva da conta.</summary>
    public IValidator<DeleteAccountRequestDto> DeleteAccountValidator { get; }

    /// <summary>Serviço centralizado de mensagens localizadas.</summary>
    public IValidationMessageService ValidationMessages { get; }

    /// <summary>Serviço de localização de erros do SDK.</summary>
    public IErrorGetLocalizationService ErrorLocalizationService { get; }

    /// <summary>Logger transversal da aplicação.</summary>
    public IAppLogger Logger { get; }

    /// <summary>
    /// Inicializa uma nova instância de <see cref="AccountServiceDependencies"/>.
    /// </summary>
    public AccountServiceDependencies(
        IUserKinkRepository userKinkRepository,
        IUserKinkRefreshTokenRepository refreshTokenRepository,
        ISharedChecklistCacheService sharedChecklistCacheService,
        IValidator<ChangePasswordRequestDto> changePasswordValidator,
        IValidator<DeleteAccountRequestDto> deleteAccountValidator,
        IValidationMessageService validationMessages,
        IErrorGetLocalizationService errorLocalizationService,
        IAppLogger logger)
    {
        UserKinkRepository = userKinkRepository ?? throw new ArgumentNullException(nameof(userKinkRepository));
        RefreshTokenRepository = refreshTokenRepository ?? throw new ArgumentNullException(nameof(refreshTokenRepository));
        SharedChecklistCacheService = sharedChecklistCacheService
            ?? throw new ArgumentNullException(nameof(sharedChecklistCacheService));
        ChangePasswordValidator = changePasswordValidator
            ?? throw new ArgumentNullException(nameof(changePasswordValidator));
        DeleteAccountValidator = deleteAccountValidator
            ?? throw new ArgumentNullException(nameof(deleteAccountValidator));
        ValidationMessages = validationMessages ?? throw new ArgumentNullException(nameof(validationMessages));
        ErrorLocalizationService = errorLocalizationService
            ?? throw new ArgumentNullException(nameof(errorLocalizationService));
        Logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }
}
