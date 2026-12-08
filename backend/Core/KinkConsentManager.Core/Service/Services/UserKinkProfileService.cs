using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Profiles;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Models;
using KinkConsentManager.Core.Domain.Security;
using Microsoft.Extensions.Options;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.Interfaces;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Service.Validation;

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
    private readonly IProfilePayloadProtector? _profileProtector;
    private readonly IOptions<KcmProtectionOptions>? _protection;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="UserKinkProfileService"/>.
    /// </summary>
    public UserKinkProfileService(
        IUserKinkProfileRepository profileRepository,
        IUserKinkRepository userKinkRepository,
        IValidator<UpsertUserKinkProfileRequestDto> validator,
        IValidationMessageService validationMessages,
        IErrorGetLocalizationService errorLocalizationService,
        IAppLogger logger,
        IProfilePayloadProtector? profileProtector = null,
        IOptions<KcmProtectionOptions>? protection = null)
    {
        _profileRepository = profileRepository ?? throw new ArgumentNullException(nameof(profileRepository));
        _userKinkRepository = userKinkRepository ?? throw new ArgumentNullException(nameof(userKinkRepository));
        _validator = validator ?? throw new ArgumentNullException(nameof(validator));
        _validationMessages = validationMessages ?? throw new ArgumentNullException(nameof(validationMessages));
        _errorLocalizationService = errorLocalizationService
            ?? throw new ArgumentNullException(nameof(errorLocalizationService));
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
        _profileProtector = profileProtector;
        _protection = protection;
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

            var metadata = BuildMetadata(request);
            var displayName = request.DisplayName.Trim();
            var existing = await _profileRepository.GetByUserKinkIdAsync(userKinkId, cancellationToken);

            if (existing is null)
            {
                var entity = new UserKinkProfile
                {
                    UserKinkId = userKinkId,
                    DisplayName = displayName,
                    Metadata = metadata,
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

            existing.DisplayName = displayName;
            existing.Metadata = metadata;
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

    private static bool ExceedsCustomItemLimit(UpsertUserKinkProfileRequestDto request, int maxCustom) =>
        request.RelationshipTypes.Count(i => i.Kind == ProfileRelationshipTypeKind.Custom) > maxCustom
        || request.Locations.Count(i => i.Kind == ProfileLocationKind.Custom) > maxCustom
        || request.InterestCategories.Count(i => i.Kind == ProfileInterestCategoryKind.Custom) > maxCustom;

    private static UserKinkProfileMetadata BuildMetadata(UpsertUserKinkProfileRequestDto request) =>
        new()
        {
            Roles = request.Roles
                .Where(r => !string.IsNullOrWhiteSpace(r))
                .Select(r => r.Trim())
                .Distinct(StringComparer.Ordinal)
                .ToList(),
            PainTolerance = request.PainTolerance,
            TheoreticalExperience = request.TheoreticalExperience,
            TheoreticalExperienceYears = request.TheoreticalExperience == ProfileExperienceLevel.Custom
                ? request.TheoreticalExperienceYears
                : null,
            PracticalExperience = request.PracticalExperience,
            PracticalExperienceYears = request.PracticalExperience == ProfileExperienceLevel.Custom
                ? request.PracticalExperienceYears
                : null,
            RelationshipTypes = NormalizeRelationshipTypes(request.RelationshipTypes),
            Locations = NormalizeLocations(request.Locations),
            InterestCategories = NormalizeInterestCategories(request.InterestCategories),
            IncludeProfileInShareByDefault = request.IncludeProfileInShareByDefault
        };

    private static List<ProfileRelationshipType> NormalizeRelationshipTypes(
        IReadOnlyList<ProfileRelationshipType> items) =>
        items.Select(i => new ProfileRelationshipType
        {
            Kind = i.Kind,
            CustomText = i.Kind == ProfileRelationshipTypeKind.Custom
                ? i.CustomText?.Trim()
                : null
        }).ToList();

    private static List<ProfileLocation> NormalizeLocations(IReadOnlyList<ProfileLocation> items) =>
        items.Select(i => new ProfileLocation
        {
            Kind = i.Kind,
            CustomText = i.Kind == ProfileLocationKind.Custom
                ? i.CustomText?.Trim()
                : null
        }).ToList();

    private static List<ProfileInterestCategory> NormalizeInterestCategories(
        IReadOnlyList<ProfileInterestCategory> items) =>
        items.Select(i => new ProfileInterestCategory
        {
            Kind = i.Kind,
            CustomText = i.Kind == ProfileInterestCategoryKind.Custom
                ? i.CustomText?.Trim()
                : null
        }).ToList();

    private void ApplyProtectedProfile(
        UserKinkProfile entity,
        Guid userPayloadId,
        UserKinkProfileMetadata metadata,
        string displayName)
    {
        if (_profileProtector is null)
        {
            return;
        }

        if (_protection?.Value.Profile.EnvelopeWrite == true)
        {
            entity.MetadataProtected = _profileProtector.ProtectMetadata(metadata, entity.UserKinkId, out var kekVersion);
            entity.PayloadFormat = 1;
            entity.KekVersion = kekVersion;
            entity.MigrationStatus = 1;
        }

        if (_protection?.Value.Account.EncryptDisplayName == true)
        {
            var context = new PayloadContext(PayloadContext.DisplayNameKind, userPayloadId, entity.UserKinkId);
            entity.DisplayNameProtected = _profileProtector.ProtectText(displayName, context, out var kekVersion);
            entity.KekVersion ??= kekVersion;
            entity.DisplayNameMigrationStatus = 1;
        }
    }

    private UserKinkProfileDto MapToDto(UserKinkProfile profile, UserKink user)
    {
        var metadata = profile.PayloadFormat == 1
                       && profile.MigrationStatus == 1
                       && !string.IsNullOrEmpty(profile.MetadataProtected)
                       && _profileProtector is not null
            ? _profileProtector.UnprotectMetadata(profile.MetadataProtected, profile.UserKinkId)
            : profile.Metadata ?? new UserKinkProfileMetadata();

        var displayName = profile.DisplayNameMigrationStatus == 1
                          && !string.IsNullOrEmpty(profile.DisplayNameProtected)
                          && _profileProtector is not null
            ? _profileProtector.UnprotectText(
                profile.DisplayNameProtected,
                new PayloadContext(PayloadContext.DisplayNameKind, user.PayloadId, profile.UserKinkId))
            : profile.DisplayName;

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
            metadata.IncludeProfileInShareByDefault);
    }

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

    private ServiceResponse<T> BuildUnexpectedErrorResponse<T>() =>
        BuildLocalizedFailResponse<T>(
            ValidationMessageKeys.Failed,
            "An unexpected error occurred while processing the request.",
            500);
}
