using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Profiles;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Models;
using KinkConsentManager.Core.Domain.Validators.Profiles;
using KinkConsentManager.Core.Domain.Security;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.Interfaces;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Service.Validation;
using SmartCoreHub.Core.SDK.Domain.Security.Protection;

namespace KinkConsentManager.Core.Service.Services;

/// <summary>
/// Serviço de aplicação para GET/PUT do perfil opcional do usuário.
/// </summary>
public sealed class UserKinkProfileService : IUserKinkProfileService
{
    private readonly IUserKinkProfileRepository _profileRepository;
    private readonly IUserKinkRepository _userKinkRepository;
    private readonly IValidator<UpsertUserKinkProfileRequestDto> _validator;
    private readonly IValidationMessageService _validationMessages;
    private readonly IErrorGetLocalizationService _errorLocalizationService;
    private readonly IAppLogger _logger;
    private readonly IProfilePayloadProtector _profileProtector;
    private readonly IChecklistAnswerKeyResolver _answerKeyResolver;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="UserKinkProfileService"/>.
    /// </summary>
    public UserKinkProfileService(
        IUserKinkProfileRepository profileRepository,
        IUserKinkRepository userKinkRepository,
        UserKinkProfileValidationDependencies validation,
        IAppLogger logger,
        IProfilePayloadProtector profileProtector)
    {
        _profileRepository = profileRepository ?? throw new ArgumentNullException(nameof(profileRepository));
        _userKinkRepository = userKinkRepository ?? throw new ArgumentNullException(nameof(userKinkRepository));
        ArgumentNullException.ThrowIfNull(validation);
        _validator = validation.UpsertValidator;
        _validationMessages = validation.ValidationMessages;
        _errorLocalizationService = validation.ErrorLocalizationService;
        _answerKeyResolver = validation.AnswerKeyResolver;
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
        _profileProtector = profileProtector ?? throw new ArgumentNullException(nameof(profileProtector));
    }

    /// <inheritdoc />
    public async Task<ServiceResponse<UserKinkProfileDto>> GetAsync(
        long userKinkId,
        CancellationToken cancellationToken = default)
    {
        try
        {
            var existing = await _profileRepository.GetByUserKinkIdAsync(userKinkId, cancellationToken);
            if (existing is null || !existing.IsActive)
            {
                return BuildLocalizedFailResponse<UserKinkProfileDto>(
                    ProfileMessageKeys.ProfileNotFound,
                    "No profile was found for this user.",
                    404);
            }

            return ServiceResponse<UserKinkProfileDto>.Ok(
                MapToDto(existing, existing.UserKink),
                _validationMessages.GetMessage(ProfileMessageKeys.ProfileRetrieved, "Profile retrieved successfully."),
                ProfileMessageKeys.ProfileRetrieved);
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error retrieving profile for UserKinkId {UserKinkId}.", userKinkId);
            return BuildUnexpectedErrorResponse<UserKinkProfileDto>();
        }
    }

    /// <inheritdoc />
    public async Task<ServiceResponse<UserKinkProfileDto>> UpsertAsync(
        long userKinkId,
        UpsertUserKinkProfileRequestDto request,
        CancellationToken cancellationToken = default)
    {
        try
        {
            ArgumentNullException.ThrowIfNull(request);

            var validationResult = await _validator.ValidateAsync(request, cancellationToken);
            if (!validationResult.IsValid)
            {
                return await BuildValidationErrorResponseAsync<UserKinkProfileDto>(
                    validationResult.Errors,
                    cancellationToken);
            }

            var user = await _userKinkRepository.GetByIdAsync(userKinkId, cancellationToken);
            if (user is null || !user.IsActive)
            {
                return BuildLocalizedFailResponse<UserKinkProfileDto>(
                    ProfileMessageKeys.ProfileNotFound,
                    "No profile was found for this user.",
                    404);
            }

            var maxCustom = user.PlanTier == PlanTier.Paid
                ? Domain.Validators.Profiles.UpsertUserKinkProfileRequestValidator.PaidPlanMaxCustomItems
                : Domain.Validators.Profiles.UpsertUserKinkProfileRequestValidator.FreePlanMaxCustomItems;
            if (ExceedsCustomItemLimit(request, maxCustom))
            {
                return BuildLocalizedFailResponse<UserKinkProfileDto>(
                    ProfileMessageKeys.ProfileValidationFailed,
                    $"Plan allows up to {maxCustom} custom items per section.",
                    422);
            }

            var existing = await _profileRepository.GetByUserKinkIdAsync(userKinkId, cancellationToken);
            var metadata = BuildMetadata(request, ResolveChecklistDefaults(userKinkId, request, existing));
            var displayName = request.DisplayName.Trim();

            if (existing is null)
            {
                var entity = new UserKinkProfile
                {
                    UserKinkId = userKinkId,
                    IsActive = true
                };
                ApplyProtectedProfile(entity, user.PayloadId, metadata, displayName);

                var created = await _profileRepository.AddAsync(entity, cancellationToken);
                created.UserKink = user;

                _logger.LogInfo("Created profile for UserKinkId {UserKinkId}.", userKinkId);

                return ServiceResponse<UserKinkProfileDto>.Ok(
                    MapToDto(created, user),
                    _validationMessages.GetMessage(ProfileMessageKeys.ProfileSaved, "Profile saved successfully."),
                    ProfileMessageKeys.ProfileSaved);
            }

            existing.IsActive = true;
            ApplyProtectedProfile(existing, user.PayloadId, metadata, displayName);
            existing.UpdateTimestamp();

            var updated = await _profileRepository.UpdateAsync(existing, cancellationToken);
            updated.UserKink = user;

            _logger.LogInfo("Updated profile {ProfileId} for UserKinkId {UserKinkId}.", updated.Id, userKinkId);

            return ServiceResponse<UserKinkProfileDto>.Ok(
                MapToDto(updated, user),
                _validationMessages.GetMessage(ProfileMessageKeys.ProfileSaved, "Profile saved successfully."),
                ProfileMessageKeys.ProfileSaved);
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error upserting profile for UserKinkId {UserKinkId}.", userKinkId);
            return BuildUnexpectedErrorResponse<UserKinkProfileDto>();
        }
    }

    /// <summary>
    /// Indica se alguma lista do perfil excede o máximo de itens personalizados.
    /// </summary>
    private static bool ExceedsCustomItemLimit(UpsertUserKinkProfileRequestDto request, int maxCustom) =>
        request.RelationshipTypes.Count(i => i.Kind == ProfileRelationshipTypeKindType.Custom) > maxCustom
        || request.Locations.Count(i => i.Kind == ProfileLocationKindType.Custom) > maxCustom
        || request.InterestCategories.Count(i => i.Kind == ProfileInterestCategoryKindType.Custom) > maxCustom;

    /// <summary>
    /// Semântica do PUT: <c>null</c> preserva os defaults atuais; <c>{}</c> limpa; objeto preenchido substitui.
    /// Perguntas e opções que não existem mais no catálogo nunca são gravadas; só as contagens vão para o log.
    /// </summary>
    private Dictionary<string, ProfileChecklistDefault> ResolveChecklistDefaults(
        long userKinkId,
        UpsertUserKinkProfileRequestDto request,
        UserKinkProfile? existing)
    {
        var source = request.ChecklistDefaults;
        if (source is null && existing is not null && !string.IsNullOrEmpty(existing.MetadataProtected))
        {
            source = _profileProtector.UnprotectMetadata(existing.MetadataProtected, existing.UserKinkId).ChecklistDefaults;
        }

        var kept = ProfileChecklistDefaultsRules.DiscardRemoved(
            source,
            _answerKeyResolver,
            out var discardedQuestions,
            out var discardedOptions);
        if (discardedQuestions > 0 || discardedOptions > 0)
        {
            _logger.LogInfo(
                "Profile checklist defaults discarded unknown entries for UserKinkId {UserKinkId} (Questions {DiscardedQuestions}, Options {DiscardedOptions}).",
                userKinkId,
                discardedQuestions,
                discardedOptions);
        }

        return request.ChecklistDefaults is null ? kept : NormalizeChecklistDefaults(kept);
    }

    /// <summary>
    /// Normaliza os padrões de checklist: fixa o UID da pergunta pela chave e transforma textos em branco em <c>null</c>.
    /// </summary>
    private static Dictionary<string, ProfileChecklistDefault> NormalizeChecklistDefaults(
        IReadOnlyDictionary<string, ProfileChecklistDefault> source)
    {
        var result = new Dictionary<string, ProfileChecklistDefault>(source.Count, StringComparer.Ordinal);
        foreach (var (key, value) in source)
        {
            result[key] = new ProfileChecklistDefault
            {
                QuestionUid = key,
                LegacyId = NullIfBlank(value.LegacyId),
                SelectedOptionUid = NullIfBlank(value.SelectedOptionUid),
                SelectedOptionUids = value.SelectedOptionUids?.ToList(),
                OtherText = NullIfBlank(value.OtherText),
                CustomText = NullIfBlank(value.CustomText)
            };
        }

        return result;
    }

    /// <summary>
    /// Apara o texto e devolve <c>null</c> quando vazio ou em branco.
    /// </summary>
    private static string? NullIfBlank(string? text) =>
        string.IsNullOrWhiteSpace(text) ? null : text.Trim();

    /// <summary>
    /// Monta os metadados do perfil a partir do pedido, removendo duplicatas e limpando anos e textos que não se aplicam ao tipo escolhido.
    /// </summary>
    private static UserKinkProfileMetadata BuildMetadata(
        UpsertUserKinkProfileRequestDto request,
        Dictionary<string, ProfileChecklistDefault> checklistDefaults) =>
        new()
        {
            ChecklistDefaults = checklistDefaults,
            Roles = request.Roles
                .Where(r => !string.IsNullOrWhiteSpace(r))
                .Select(r => r.Trim())
                .Distinct(StringComparer.Ordinal)
                .ToList(),
            PainTolerance = request.PainTolerance,
            TheoreticalExperience = request.TheoreticalExperience,
            TheoreticalExperienceYears = request.TheoreticalExperience == ProfileExperienceLevelType.Custom
                ? request.TheoreticalExperienceYears
                : null,
            PracticalExperience = request.PracticalExperience,
            PracticalExperienceYears = request.PracticalExperience == ProfileExperienceLevelType.Custom
                ? request.PracticalExperienceYears
                : null,
            RelationshipTypes = NormalizeRelationshipTypes(request.RelationshipTypes),
            Locations = NormalizeLocations(request.Locations),
            InterestCategories = NormalizeInterestCategories(request.InterestCategories),
            IncludeProfileInShareByDefault = request.IncludeProfileInShareByDefault
        };

    /// <summary>
    /// Normaliza os tipos de relacionamento: só mantém o texto livre nos itens personalizados.
    /// </summary>
    private static List<ProfileRelationshipType> NormalizeRelationshipTypes(
        IReadOnlyList<ProfileRelationshipType> items) =>
        items.Select(i => new ProfileRelationshipType
        {
            Kind = i.Kind,
            CustomText = i.Kind == ProfileRelationshipTypeKindType.Custom
                ? i.CustomText?.Trim()
                : null
        }).ToList();

    /// <summary>
    /// Normaliza os locais: só mantém o texto livre nos itens personalizados.
    /// </summary>
    private static List<ProfileLocation> NormalizeLocations(IReadOnlyList<ProfileLocation> items) =>
        items.Select(i => new ProfileLocation
        {
            Kind = i.Kind,
            CustomText = i.Kind == ProfileLocationKindType.Custom
                ? i.CustomText?.Trim()
                : null
        }).ToList();

    /// <summary>
    /// Normaliza as categorias de interesse: só mantém o texto livre nos itens personalizados.
    /// </summary>
    private static List<ProfileInterestCategory> NormalizeInterestCategories(
        IReadOnlyList<ProfileInterestCategory> items) =>
        items.Select(i => new ProfileInterestCategory
        {
            Kind = i.Kind,
            CustomText = i.Kind == ProfileInterestCategoryKindType.Custom
                ? i.CustomText?.Trim()
                : null
        }).ToList();

    /// <summary>
    /// Protege os metadados e o nome de exibição e grava o resultado na entidade, mantendo uma cópia truncada do nome para busca e exibição.
    /// </summary>
    private void ApplyProtectedProfile(
        UserKinkProfile entity,
        Guid userPayloadId,
        UserKinkProfileMetadata metadata,
        string displayName)
    {
        entity.MetadataProtected = _profileProtector.ProtectMetadata(metadata, entity.UserKinkId, out var kekVersion);
        entity.PayloadFormat = KcmCryptoConventions.EnvelopePayloadFormat;
        entity.KekVersion = kekVersion;

        var trimmedDisplayName = (displayName ?? string.Empty).Trim();
        var context = EnvelopeAadContext.Create(KcmCryptoConventions.DisplayNameKind, userPayloadId, entity.UserKinkId);
        if (string.IsNullOrWhiteSpace(trimmedDisplayName))
        {
            entity.DisplayNameUnProtected = null;
            entity.DisplayNameProtected = null;
        }
        else
        {
            entity.DisplayNameUnProtected = trimmedDisplayName.Length > 80 ? trimmedDisplayName[..80] : trimmedDisplayName;
            entity.DisplayNameProtected = _profileProtector.ProtectText(trimmedDisplayName, context, out _);
        }
    }

    /// <summary>
    /// Decifra os dados do perfil e monta o <see cref="UserKinkProfileDto"/>.
    /// </summary>
    private UserKinkProfileDto MapToDto(UserKinkProfile profile, UserKink user)
    {
        var metadata = _profileProtector.UnprotectMetadata(profile.MetadataProtected, profile.UserKinkId);
        var displayName = !string.IsNullOrEmpty(profile.DisplayNameProtected)
            ? _profileProtector.UnprotectText(
                profile.DisplayNameProtected,
                EnvelopeAadContext.Create(KcmCryptoConventions.DisplayNameKind, user.PayloadId, profile.UserKinkId))
            : string.Empty;

        return new UserKinkProfileDto(
            profile.Id,
            displayName,
            metadata.Roles,
            metadata.PainTolerance,
            metadata.TheoreticalExperience,
            metadata.TheoreticalExperienceYears,
            metadata.PracticalExperience,
            metadata.PracticalExperienceYears,
            metadata.RelationshipTypes,
            metadata.Locations,
            metadata.InterestCategories,
            user.AccountKind,
            user.PlanTier,
            profile.CreatedAt,
            profile.UpdatedAt,
            metadata.IncludeProfileInShareByDefault,
            ProfileChecklistDefaultsRules.DiscardRemoved(metadata.ChecklistDefaults, _answerKeyResolver, out _, out _));
    }

    /// <summary>
    /// Mapeia falhas do FluentValidation para uma resposta 422 localizada.
    /// </summary>
    /// <typeparam name="T">Tipo do payload da resposta.</typeparam>
    private async Task<ServiceResponse<T>> BuildValidationErrorResponseAsync<T>(
        IEnumerable<FluentValidation.Results.ValidationFailure> failures,
        CancellationToken cancellationToken)
    {
        var errors = await FluentValidationErrorMappingHelper.MapAsync(
            failures,
            _errorLocalizationService,
            "Validation",
            cancellationToken);

        var message = _validationMessages.GetMessage(
            ProfileMessageKeys.ProfileValidationFailed,
            "Profile validation failed.");
        var response = ServiceResponse<T>.Error(errors, message, ProfileMessageKeys.ProfileValidationFailed);
        response.StatusCode = 422;
        return response;
    }

    /// <summary>
    /// Monta uma resposta de falha com a mensagem localizada pela chave informada.
    /// </summary>
    /// <typeparam name="T">Tipo do payload da resposta.</typeparam>
    private ServiceResponse<T> BuildLocalizedFailResponse<T>(
        string messageKey,
        string fallbackMessage,
        int statusCode)
    {
        var localized = _validationMessages.GetMessage(messageKey, fallbackMessage);
        var response = ServiceResponse<T>.Fail(messageKey, statusCode);
        response.Message = localized;

        if (response.Errors.Count > 0)
        {
            response.Errors[0].Description = localized;
            response.Errors[0].DefaultMessage = localized;
        }

        return response;
    }

    /// <summary>
    /// Monta a resposta 500 genérica para falhas inesperadas, sem expor detalhes internos.
    /// </summary>
    /// <typeparam name="T">Tipo do payload da resposta.</typeparam>
    private ServiceResponse<T> BuildUnexpectedErrorResponse<T>() =>
        BuildLocalizedFailResponse<T>(
            ValidationMessageKeys.Failed,
            "An unexpected error occurred while processing the request.",
            500);
}
