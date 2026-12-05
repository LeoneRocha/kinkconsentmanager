using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using SmartCoreHub.Core.SDK.Domain.Interfaces;
using SmartCoreHub.Core.SDK.Service.Validation;

namespace KinkConsentManager.Core.Service.Services;

/// <summary>
/// Dependências de persistência, cache e proteção de payload do <see cref="UserKinkChecklistService"/>.
/// </summary>
public sealed class UserKinkChecklistPersistenceDependencies
{
    /// <summary>Repositório 1:1 do checklist on-line.</summary>
    public IUserKinkChecklistRepository ChecklistRepository { get; }

    /// <summary>Cache Memory do share público.</summary>
    public ISharedChecklistCacheService SharedChecklistCache { get; }

    /// <summary>Proteção AesGcm + compressão do <c>AnswersJson</c>.</summary>
    public IChecklistPayloadProtector PayloadProtector { get; }

    /// <summary>Avaliação de completude do schema.</summary>
    public IChecklistCompletionService CompletionService { get; }

    /// <summary>Limites de quantidade de checklists por plano.</summary>
    public IChecklistPlanLimitService PlanLimitService { get; }

    /// <summary>
    /// Inicializa uma nova instância de <see cref="UserKinkChecklistPersistenceDependencies"/>.
    /// </summary>
    public UserKinkChecklistPersistenceDependencies(
        IUserKinkChecklistRepository checklistRepository,
        ISharedChecklistCacheService sharedChecklistCache,
        IChecklistPayloadProtector payloadProtector,
        IChecklistCompletionService completionService,
        IChecklistPlanLimitService planLimitService)
    {
        ChecklistRepository = checklistRepository ?? throw new ArgumentNullException(nameof(checklistRepository));
        SharedChecklistCache = sharedChecklistCache ?? throw new ArgumentNullException(nameof(sharedChecklistCache));
        PayloadProtector = payloadProtector ?? throw new ArgumentNullException(nameof(payloadProtector));
        CompletionService = completionService ?? throw new ArgumentNullException(nameof(completionService));
        PlanLimitService = planLimitService ?? throw new ArgumentNullException(nameof(planLimitService));
    }
}

/// <summary>
/// Dependências de validação e localização do <see cref="UserKinkChecklistService"/>.
/// </summary>
public sealed class UserKinkChecklistValidationDependencies
{
    /// <summary>Validador de upsert do checklist.</summary>
    public IValidator<UpsertUserKinkChecklistRequestDto> UpsertValidator { get; }

    /// <summary>Mensagens de validação localizadas.</summary>
    public IValidationMessageService ValidationMessages { get; }

    /// <summary>Localização de erros do SDK.</summary>
    public IErrorGetLocalizationService ErrorLocalizationService { get; }

    /// <summary>
    /// Inicializa uma nova instância de <see cref="UserKinkChecklistValidationDependencies"/>.
    /// </summary>
    public UserKinkChecklistValidationDependencies(
        IValidator<UpsertUserKinkChecklistRequestDto> upsertValidator,
        IValidationMessageService validationMessages,
        IErrorGetLocalizationService errorLocalizationService)
    {
        UpsertValidator = upsertValidator ?? throw new ArgumentNullException(nameof(upsertValidator));
        ValidationMessages = validationMessages ?? throw new ArgumentNullException(nameof(validationMessages));
        ErrorLocalizationService = errorLocalizationService
            ?? throw new ArgumentNullException(nameof(errorLocalizationService));
    }
}
