using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Options;
using Microsoft.Extensions.Options;
using SmartCoreHub.Core.SDK.Domain.Interfaces;
using SmartCoreHub.Core.SDK.Service.Validation;

namespace KinkConsentManager.Core.Service.Services;

/// <summary>
/// Dependências de repositório, cache e perfil do <see cref="UserKinkChecklistService"/>.
/// </summary>
public sealed class UserKinkChecklistPersistenceDependencies
{
    /// <summary>Repositório do checklist on-line.</summary>
    public IUserKinkChecklistRepository ChecklistRepository { get; }

    /// <summary>Repositório de links de compartilhamento.</summary>
    public IUserKinkChecklistShareRepository ShareRepository { get; }

    /// <summary>Cache Memory do share público.</summary>
    public ISharedChecklistCacheService SharedChecklistCache { get; }

    /// <summary>Perfil opcional (DisplayName / nick público).</summary>
    public IUserKinkProfileRepository ProfileRepository { get; }

    /// <summary>
    /// Inicializa uma nova instância de <see cref="UserKinkChecklistPersistenceDependencies"/>.
    /// </summary>
    public UserKinkChecklistPersistenceDependencies(
        IUserKinkChecklistRepository checklistRepository,
        IUserKinkChecklistShareRepository shareRepository,
        ISharedChecklistCacheService sharedChecklistCache,
        IUserKinkProfileRepository profileRepository)
    {
        ChecklistRepository = checklistRepository ?? throw new ArgumentNullException(nameof(checklistRepository));
        ShareRepository = shareRepository ?? throw new ArgumentNullException(nameof(shareRepository));
        SharedChecklistCache = sharedChecklistCache ?? throw new ArgumentNullException(nameof(sharedChecklistCache));
        ProfileRepository = profileRepository ?? throw new ArgumentNullException(nameof(profileRepository));
    }
}

/// <summary>
/// Dependências de proteção de payload, completude e limites de plano do <see cref="UserKinkChecklistService"/>.
/// </summary>
public sealed class UserKinkChecklistPolicyDependencies
{
    /// <summary>Proteção AesGcm + compressão do <c>AnswersJson</c>.</summary>
    public IChecklistPayloadProtector PayloadProtector { get; }

    /// <summary>Avaliação de completude do schema.</summary>
    public IChecklistCompletionService CompletionService { get; }

    /// <summary>Limites de quantidade de checklists por plano.</summary>
    public IChecklistPlanLimitService PlanLimitService { get; }

    /// <summary>Limites de quantidade de links de compartilhamento por plano.</summary>
    public IChecklistSharePlanLimitService SharePlanLimitService { get; }

    /// <summary>Pré-preenchimento de checklist novo a partir dos padrões do perfil (D-08/D-14).</summary>
    public IChecklistProfilePrefillService ProfilePrefillService { get; }

    /// <summary>
    /// Inicializa uma nova instância de <see cref="UserKinkChecklistPolicyDependencies"/>.
    /// </summary>
    public UserKinkChecklistPolicyDependencies(
        IChecklistPayloadProtector payloadProtector,
        IChecklistCompletionService completionService,
        IChecklistPlanLimitService planLimitService,
        IChecklistSharePlanLimitService sharePlanLimitService,
        IChecklistProfilePrefillService profilePrefillService)
    {
        ProfilePrefillService = profilePrefillService ?? throw new ArgumentNullException(nameof(profilePrefillService));
        PayloadProtector = payloadProtector ?? throw new ArgumentNullException(nameof(payloadProtector));
        CompletionService = completionService ?? throw new ArgumentNullException(nameof(completionService));
        PlanLimitService = planLimitService ?? throw new ArgumentNullException(nameof(planLimitService));
        SharePlanLimitService = sharePlanLimitService ?? throw new ArgumentNullException(nameof(sharePlanLimitService));
    }
}

/// <summary>
/// Dependências de validação e localização do <see cref="UserKinkChecklistService"/>.
/// </summary>
public sealed class UserKinkChecklistValidationDependencies
{
    /// <summary>Validador de upsert do checklist.</summary>
    public IValidator<UpsertUserKinkChecklistRequestDto> UpsertValidator { get; }

    /// <summary>Validador de POST start-new (schema/idioma opcionais).</summary>
    public IValidator<StartNewUserKinkChecklistRequestDto> StartNewValidator { get; }

    /// <summary>Validador de POST generate/regenerate share (expiração opcional).</summary>
    public IValidator<GenerateChecklistShareRequestDto> GenerateShareValidator { get; }

    /// <summary>Validador de PATCH de metadados do share (Label/Expires).</summary>
    public IValidator<UpdateChecklistShareMetadataRequestDto> ShareMetadataValidator { get; }

    /// <summary>Mensagens de validação localizadas.</summary>
    public IValidationMessageService ValidationMessages { get; }

    /// <summary>Localização de erros do SDK.</summary>
    public IErrorGetLocalizationService ErrorLocalizationService { get; }

    /// <summary>
    /// Inicializa uma nova instância de <see cref="UserKinkChecklistValidationDependencies"/>.
    /// </summary>
    public UserKinkChecklistValidationDependencies(
        IValidator<UpsertUserKinkChecklistRequestDto> upsertValidator,
        IValidator<StartNewUserKinkChecklistRequestDto> startNewValidator,
        IValidator<GenerateChecklistShareRequestDto> generateShareValidator,
        IValidator<UpdateChecklistShareMetadataRequestDto> shareMetadataValidator,
        IValidationMessageService validationMessages,
        IErrorGetLocalizationService errorLocalizationService)
    {
        UpsertValidator = upsertValidator ?? throw new ArgumentNullException(nameof(upsertValidator));
        StartNewValidator = startNewValidator ?? throw new ArgumentNullException(nameof(startNewValidator));
        GenerateShareValidator = generateShareValidator
            ?? throw new ArgumentNullException(nameof(generateShareValidator));
        ShareMetadataValidator = shareMetadataValidator
            ?? throw new ArgumentNullException(nameof(shareMetadataValidator));
        ValidationMessages = validationMessages ?? throw new ArgumentNullException(nameof(validationMessages));
        ErrorLocalizationService = errorLocalizationService
            ?? throw new ArgumentNullException(nameof(errorLocalizationService));
    }
}

/// <summary>
/// Dependências de formato do <c>AnswersJson</c> (catálogo, resolvedor de chaves e opções) do <see cref="UserKinkChecklistService"/>.
/// </summary>
public sealed class UserKinkChecklistFormatDependencies
{
    /// <summary>Catálogo estrutural dos schemas.</summary>
    public IChecklistSchemaCatalog SchemaCatalog { get; }

    /// <summary>Resolvedor de chaves de resposta (UID ou ID legado).</summary>
    public IChecklistAnswerKeyResolver AnswerKeyResolver { get; }

    /// <summary>Opções <c>ChecklistFormat</c> (persistir ao ler, aceitar escrita legada).</summary>
    public IOptions<ChecklistFormatOptions> FormatOptions { get; }

    /// <summary>
    /// Inicializa uma nova instância de <see cref="UserKinkChecklistFormatDependencies"/>.
    /// </summary>
    public UserKinkChecklistFormatDependencies(
        IChecklistSchemaCatalog schemaCatalog,
        IChecklistAnswerKeyResolver answerKeyResolver,
        IOptions<ChecklistFormatOptions> formatOptions)
    {
        SchemaCatalog = schemaCatalog ?? throw new ArgumentNullException(nameof(schemaCatalog));
        AnswerKeyResolver = answerKeyResolver ?? throw new ArgumentNullException(nameof(answerKeyResolver));
        FormatOptions = formatOptions ?? throw new ArgumentNullException(nameof(formatOptions));
    }
}
