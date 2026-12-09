using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Models;
using KinkConsentManager.Core.Domain.Security;
using Microsoft.EntityFrameworkCore;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.Interfaces;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Service.Validation;

namespace KinkConsentManager.Core.Service.Services;

/// <summary>
/// Serviço de aplicação responsável pelo ciclo de vida do checklist on-line em <c>kink_consent.UserKinkCheclists</c>
/// (current via <c>IsCurrent</c>, com base para histórico multi-checklist).
/// Nunca grava o conteúdo de <c>AnswersJson</c> nem o <c>ShareToken</c> completo nos logs.
/// </summary>
public sealed class UserKinkChecklistService : IUserKinkChecklistService
{
    private const string VersionConflictFallbackMessage =
        "A newer version of this checklist already exists online. Reload before saving.";

    private const string EmptyAnswersJson = "{}";
    private const string DefaultSchemaVersion = "1.0.0";
    private const string DefaultLanguage = "pt-BR";

    private readonly IUserKinkChecklistRepository _checklistRepository;
    private readonly IUserKinkChecklistShareRepository _shareRepository;
    private readonly ISharedChecklistCacheService _sharedChecklistCache;
    private readonly IUserKinkProfileRepository _profileRepository;
    private readonly IAppLogger _logger;
    private readonly IValidator<UpsertUserKinkChecklistRequestDto> _validator;
    private readonly IValidator<GenerateChecklistShareRequestDto> _generateShareValidator;
    private readonly IValidator<UpdateChecklistShareMetadataRequestDto> _shareMetadataValidator;
    private readonly IValidationMessageService _validationMessages;
    private readonly IErrorGetLocalizationService _errorLocalizationService;
    private readonly IChecklistPayloadProtector _payloadProtector;
    private readonly IChecklistCompletionService _completionService;
    private readonly IChecklistPlanLimitService _planLimitService;
    private readonly IChecklistSharePlanLimitService _sharePlanLimitService;
    private readonly IProfilePayloadProtector _profileProtector;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="UserKinkChecklistService"/>.
    /// </summary>
    /// <param name="persistence">Dependências de repositório, cache e perfil.</param>
    /// <param name="policy">Dependências de proteção de payload, completude e limites de plano.</param>
    /// <param name="validation">Dependências de validação e localização.</param>
    /// <param name="logger">Logger transversal da aplicação.</param>
    /// <param name="profileProtector">Protetor de envelope <c>KCM1</c> para snapshot e nome do perfil.</param>
    public UserKinkChecklistService(
        UserKinkChecklistPersistenceDependencies persistence,
        UserKinkChecklistPolicyDependencies policy,
        UserKinkChecklistValidationDependencies validation,
        IAppLogger logger,
        IProfilePayloadProtector profileProtector)
    {
        ArgumentNullException.ThrowIfNull(persistence);
        ArgumentNullException.ThrowIfNull(policy);
        ArgumentNullException.ThrowIfNull(validation);

        _checklistRepository = persistence.ChecklistRepository;
        _shareRepository = persistence.ShareRepository;
        _sharedChecklistCache = persistence.SharedChecklistCache;
        _profileRepository = persistence.ProfileRepository;
        _payloadProtector = policy.PayloadProtector;
        _completionService = policy.CompletionService;
        _planLimitService = policy.PlanLimitService;
        _sharePlanLimitService = policy.SharePlanLimitService;
        _profileProtector = profileProtector ?? throw new ArgumentNullException(nameof(profileProtector));
        _validator = validation.UpsertValidator;
        _generateShareValidator = validation.GenerateShareValidator;
        _shareMetadataValidator = validation.ShareMetadataValidator;
        _validationMessages = validation.ValidationMessages;
        _errorLocalizationService = validation.ErrorLocalizationService;
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    /// <inheritdoc />
    public async Task<ServiceResponse<UserKinkChecklistDto>> GetCurrentAsync(
        long userKinkId,
        CancellationToken cancellationToken = default)
    {
        try
        {
            var existing = await _checklistRepository.GetByUserKinkIdAsync(userKinkId, cancellationToken);
            if (existing is null || !existing.IsActive)
            {
                return BuildLocalizedFailResponse<UserKinkChecklistDto>(
                    ChecklistMessageKeys.ChecklistNotFound,
                    "No saved online checklist was found for this user.",
                    404);
            }

            var activeShare = await _shareRepository.GetActiveByChecklistIdAsync(existing.Id, cancellationToken);
            return ServiceResponse<UserKinkChecklistDto>.Ok(
                await MapWithDecryptedAnswersAsync(existing, activeShare, cancellationToken),
                _validationMessages.GetMessage(ChecklistMessageKeys.ChecklistRetrieved, "Checklist retrieved successfully."),
                ChecklistMessageKeys.ChecklistRetrieved);
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error retrieving online checklist for UserKinkId {UserKinkId}.", userKinkId);
            return BuildUnexpectedErrorResponse<UserKinkChecklistDto>();
        }
    }

    /// <inheritdoc />
    public async Task<ServiceResponse<UserKinkChecklistDto>> UpsertCurrentAsync(
        long userKinkId,
        UpsertUserKinkChecklistRequestDto request,
        CancellationToken cancellationToken = default)
    {
        try
        {
            ArgumentNullException.ThrowIfNull(request);

            var validationResult = await _validator.ValidateAsync(request, cancellationToken);
            if (!validationResult.IsValid)
            {
                return await BuildValidationErrorResponseAsync<UserKinkChecklistDto>(
                    validationResult.Errors,
                    cancellationToken);
            }

            var normalizedClientUpdatedAtUtc = NormalizeUtc(request.ClientUpdatedAtUtc);
            var normalizedSchemaVersion = request.SchemaVersion.Trim();
            var normalizedLanguage = request.Language.Trim();
            var completion = await _completionService.EvaluateAsync(
                normalizedSchemaVersion,
                request.AnswersJson,
                cancellationToken);
            var existing = await _checklistRepository.GetByUserKinkIdAsync(userKinkId, cancellationToken);

            if (existing is null)
            {
                var entity = new UserKinkCheclist
                {
                    UserKinkId = userKinkId,
                    IsCurrent = true,
                    SchemaVersion = normalizedSchemaVersion,
                    Language = normalizedLanguage,
                    ClientUpdatedAtUtc = normalizedClientUpdatedAtUtc,
                    Version = 1,
                    IsActive = true
                };
                ApplyProtectedAnswers(entity, request.AnswersJson);
                ApplyCompletionStatus(entity, completion);

                var created = await _checklistRepository.AddAsync(entity, cancellationToken);
                _logger.LogInfo(
                    "Created online checklist for UserKinkId {UserKinkId} (Version {Version}, SchemaVersion {SchemaVersion}, Status {Status}).",
                    userKinkId,
                    created.Version,
                    created.SchemaVersion,
                    created.Status);

                return ServiceResponse<UserKinkChecklistDto>.Ok(
                    await MapWithPlainAnswersAsync(created, request.AnswersJson, null, cancellationToken),
                    _validationMessages.GetMessage(ChecklistMessageKeys.ChecklistSaved, "Checklist saved online successfully."),
                    ChecklistMessageKeys.ChecklistSaved);
            }

            if (request.ExpectedVersion.HasValue && request.ExpectedVersion.Value != existing.Version)
            {
                _logger.LogWarning(
                    "Checklist version conflict for UserKinkId {UserKinkId}: expected {ExpectedVersion}, current {ActualVersion}.",
                    userKinkId,
                    request.ExpectedVersion.Value,
                    existing.Version);

                return BuildLocalizedFailResponse<UserKinkChecklistDto>(
                    ChecklistMessageKeys.ChecklistVersionConflict,
                    VersionConflictFallbackMessage,
                    409);
            }

            existing.SchemaVersion = normalizedSchemaVersion;
            existing.Language = normalizedLanguage;
            ApplyProtectedAnswers(existing, request.AnswersJson);
            existing.ClientUpdatedAtUtc = normalizedClientUpdatedAtUtc;
            existing.Version += 1;
            existing.IsActive = true;
            ApplyCompletionStatus(existing, completion);
            existing.UpdateTimestamp();

            var activeShareBeforeUpdate = await _shareRepository.GetActiveByChecklistIdAsync(
                existing.Id,
                cancellationToken);
            try
            {
                var updated = await _checklistRepository.UpdateAsync(existing, cancellationToken);
                if (activeShareBeforeUpdate is not null)
                {
                    await _sharedChecklistCache.InvalidateAsync(activeShareBeforeUpdate.ShareToken, cancellationToken);
                }

                _logger.LogInfo(
                    "Updated online checklist for UserKinkId {UserKinkId} to Version {Version} (SchemaVersion {SchemaVersion}, Status {Status}).",
                    userKinkId,
                    updated.Version,
                    updated.SchemaVersion,
                    updated.Status);

                return ServiceResponse<UserKinkChecklistDto>.Ok(
                    await MapWithPlainAnswersAsync(updated, request.AnswersJson, activeShareBeforeUpdate, cancellationToken),
                    _validationMessages.GetMessage(ChecklistMessageKeys.ChecklistSaved, "Checklist saved online successfully."),
                    ChecklistMessageKeys.ChecklistSaved);
            }
            catch (DbUpdateConcurrencyException)
            {
                _logger.LogWarning(
                    "Optimistic concurrency exception while saving checklist for UserKinkId {UserKinkId}.",
                    userKinkId);

                return BuildLocalizedFailResponse<UserKinkChecklistDto>(
                    ChecklistMessageKeys.ChecklistVersionConflict,
                    VersionConflictFallbackMessage,
                    409);
            }
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (ArgumentNullException)
        {
            throw;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error upserting online checklist for UserKinkId {UserKinkId}.", userKinkId);
            return BuildUnexpectedErrorResponse<UserKinkChecklistDto>();
        }
    }

    /// <inheritdoc />
    public async Task<ServiceResponse<UserKinkChecklistDto>> StartNewAsync(
        long userKinkId,
        StartNewUserKinkChecklistRequestDto request,
        CancellationToken cancellationToken = default)
    {
        try
        {
            ArgumentNullException.ThrowIfNull(request);

            var activeCount = await _checklistRepository.CountActiveByUserKinkIdAsync(userKinkId, cancellationToken);
            var planLimit = await _planLimitService.EvaluateStartNewAsync(
                userKinkId,
                activeCount,
                cancellationToken);

            if (!planLimit.IsAllowed)
            {
                return BuildLocalizedFailResponse<UserKinkChecklistDto>(
                    ChecklistMessageKeys.ChecklistPlanLimitReached,
                    "Checklist limit reached for your plan. Export your current checklist or enable replace.",
                    409);
            }

            // RequiresReplace / create adicional: decisão exclusiva do plan limit service.
            if (planLimit.RequiresReplace)
            {
                var revokedShareTokens = await _shareRepository.RevokeAllActiveByUserKinkIdAsync(
                    userKinkId,
                    cancellationToken);
                await InvalidateShareTokensAsync(revokedShareTokens, cancellationToken);
                var removedShareTokens = await _checklistRepository.DeleteAllByUserKinkIdAsync(
                    userKinkId,
                    cancellationToken);
                await InvalidateShareTokensAsync(removedShareTokens, cancellationToken);
            }
            else if (activeCount > 0)
            {
                await _checklistRepository.ClearCurrentFlagsAsync(userKinkId, cancellationToken);
            }

            var schemaVersion = string.IsNullOrWhiteSpace(request.SchemaVersion)
                ? DefaultSchemaVersion
                : request.SchemaVersion.Trim();
            var language = string.IsNullOrWhiteSpace(request.Language)
                ? DefaultLanguage
                : request.Language.Trim();
            var nowUtc = DateTime.UtcNow;

            var entity = new UserKinkCheclist
            {
                UserKinkId = userKinkId,
                IsCurrent = true,
                SchemaVersion = schemaVersion,
                Language = language,
                ClientUpdatedAtUtc = nowUtc,
                Version = 1,
                Status = ChecklistCompletionStatus.InProgress,
                CompletedAtUtc = null,
                IsShareEnabled = false,
                ShareToken = null,
                SharedAtUtc = null,
                IsActive = true
            };
            ApplyProtectedAnswers(entity, EmptyAnswersJson);

            var created = await _checklistRepository.AddAsync(entity, cancellationToken);
            _logger.LogInfo(
                "Started new online checklist for UserKinkId {UserKinkId} (Id {ChecklistId}, RequiresReplace={RequiresReplace}, Max={MaxChecklists}).",
                userKinkId,
                created.Id,
                planLimit.RequiresReplace,
                planLimit.MaxChecklists);

            return ServiceResponse<UserKinkChecklistDto>.Ok(
                await MapWithPlainAnswersAsync(created, EmptyAnswersJson, null, cancellationToken),
                _validationMessages.GetMessage(
                    ChecklistMessageKeys.ChecklistStarted,
                    "New checklist session started successfully."),
                ChecklistMessageKeys.ChecklistStarted);
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (ArgumentNullException)
        {
            throw;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error starting new online checklist for UserKinkId {UserKinkId}.", userKinkId);
            return BuildUnexpectedErrorResponse<UserKinkChecklistDto>();
        }
    }

    /// <inheritdoc />
    public async Task<ServiceResponse<bool>> DeleteCurrentAsync(
        long userKinkId,
        CancellationToken cancellationToken = default)
    {
        try
        {
            var current = await _checklistRepository.GetByUserKinkIdAsync(userKinkId, cancellationToken);
            if (current is not null)
            {
                var revokedToken = await _shareRepository.RevokeActiveByChecklistIdAsync(
                    current.Id,
                    cancellationToken);
                if (revokedToken is Guid token && token != Guid.Empty)
                {
                    await _sharedChecklistCache.InvalidateAsync(token, cancellationToken);
                }
            }

            var (deleted, _) = await _checklistRepository.DeleteByUserKinkIdAsync(
                userKinkId,
                cancellationToken);

            _logger.LogInfo(
                "Checklist deletion processed for UserKinkId {UserKinkId} (Removed={Removed}).",
                userKinkId,
                deleted);

            return ServiceResponse<bool>.Ok(
                true,
                _validationMessages.GetMessage(ChecklistMessageKeys.ChecklistDeleted, "Saved checklist removed successfully."),
                ChecklistMessageKeys.ChecklistDeleted);
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error deleting online checklist for UserKinkId {UserKinkId}.", userKinkId);
            return BuildUnexpectedErrorResponse<bool>();
        }
    }

    /// <inheritdoc />
    public async Task<ServiceResponse<ChecklistShareDto>> GenerateShareTokenAsync(
        long userKinkId,
        GenerateChecklistShareRequestDto request,
        CancellationToken cancellationToken = default)
    {
        try
        {
            ArgumentNullException.ThrowIfNull(request);

            var gateError = await ValidateGenerateShareGateAsync(request, cancellationToken);
            if (gateError is not null)
            {
                return gateError;
            }

            var canEditMetadata = await _sharePlanLimitService.CanEditShareMetadataAsync(
                userKinkId,
                cancellationToken);

            var existing = await _checklistRepository.GetByUserKinkIdAsync(userKinkId, cancellationToken);
            if (existing is null || !existing.IsActive)
            {
                return BuildLocalizedFailResponse<ChecklistShareDto>(
                    ChecklistMessageKeys.ChecklistNotFound,
                    "No saved online checklist was found for this user.",
                    404);
            }

            var incompleteError = await EnsureChecklistReadyForShareAsync(existing, cancellationToken);
            if (incompleteError is not null)
            {
                return incompleteError;
            }

            var existingShareResult = await TryHandleExistingShareAsync(
                existing,
                request,
                canEditMetadata,
                userKinkId,
                cancellationToken);
            if (existingShareResult is not null)
            {
                return existingShareResult;
            }

            return await CreateShareUnderPlanLimitsAsync(
                existing,
                request,
                canEditMetadata,
                userKinkId,
                cancellationToken);
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (ArgumentNullException)
        {
            throw;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error generating checklist share token for UserKinkId {UserKinkId}.", userKinkId);
            return BuildUnexpectedErrorResponse<ChecklistShareDto>();
        }
    }

    private async Task<ServiceResponse<ChecklistShareDto>?> ValidateGenerateShareGateAsync(
        GenerateChecklistShareRequestDto request,
        CancellationToken cancellationToken)
    {
        var generateValidation = await _generateShareValidator.ValidateAsync(request, cancellationToken);
        if (generateValidation.IsValid)
        {
            return null;
        }

        return await BuildValidationErrorResponseAsync<ChecklistShareDto>(
            generateValidation.Errors,
            cancellationToken,
            ChecklistMessageKeys.ChecklistShareMetadataInvalid,
            "Share generation options are invalid.",
            422);
    }

    private async Task<ServiceResponse<ChecklistShareDto>?> EnsureChecklistReadyForShareAsync(
        UserKinkCheclist existing,
        CancellationToken cancellationToken)
    {
        var plainAnswers = ReadPlainAnswers(existing);
        var completion = await _completionService.EvaluateAsync(
            existing.SchemaVersion,
            plainAnswers,
            cancellationToken);

        if (!completion.IsComplete)
        {
            if (existing.Status != ChecklistCompletionStatus.InProgress || existing.CompletedAtUtc is not null)
            {
                existing.Status = ChecklistCompletionStatus.InProgress;
                existing.CompletedAtUtc = null;
                existing.UpdateTimestamp();
                await _checklistRepository.UpdateAsync(existing, cancellationToken);
            }

            return await BuildValidationErrorResponseAsync<ChecklistShareDto>(
                completion.ValidationFailures,
                cancellationToken,
                ChecklistMessageKeys.ChecklistIncompleteForShare,
                "Complete and save all checklist questions before enabling sharing.",
                422);
        }

        if (existing.Status != ChecklistCompletionStatus.Completed || existing.CompletedAtUtc is null)
        {
            existing.Status = ChecklistCompletionStatus.Completed;
            existing.CompletedAtUtc ??= DateTime.UtcNow;
            existing.UpdateTimestamp();
            await _checklistRepository.UpdateAsync(existing, cancellationToken);
        }

        return null;
    }

    private async Task<ServiceResponse<ChecklistShareDto>?> TryHandleExistingShareAsync(
        UserKinkCheclist existing,
        GenerateChecklistShareRequestDto request,
        bool canEditMetadata,
        long userKinkId,
        CancellationToken cancellationToken)
    {
        var activeOnChecklist = await _shareRepository.GetActiveByChecklistIdAsync(
            existing.Id,
            cancellationToken);

        if (activeOnChecklist is null)
        {
            return null;
        }

        if (request.Regenerate)
        {
            return await RegenerateExistingShareAsync(
                activeOnChecklist,
                existing.Status,
                request,
                canEditMetadata,
                userKinkId,
                cancellationToken);
        }

        if (request.IncludeProfile.HasValue && activeOnChecklist.IncludeProfile != request.IncludeProfile.Value)
        {
            return await UpdateExistingShareIncludeProfileAsync(
                activeOnChecklist,
                existing.Status,
                request.IncludeProfile.Value,
                canEditMetadata,
                userKinkId,
                cancellationToken);
        }

        return BuildShareEnabledOk(activeOnChecklist, existing.Status, canEditMetadata);
    }

    private async Task<ServiceResponse<ChecklistShareDto>> UpdateExistingShareIncludeProfileAsync(
        UserKinkChecklistShare activeOnChecklist,
        ChecklistCompletionStatus status,
        bool requestedInclude,
        bool canEditMetadata,
        long userKinkId,
        CancellationToken cancellationToken)
    {
        var (snapshot, snapshotError) = await ResolveProfileSnapshotForShareAsync(
            userKinkId,
            requestedInclude,
            cancellationToken);
        if (snapshotError is not null)
        {
            return snapshotError;
        }

        ApplyShareProfileSnapshot(activeOnChecklist, requestedInclude, snapshot);
        activeOnChecklist.UpdateTimestamp();

        var updated = await _shareRepository.UpdateAsync(activeOnChecklist, cancellationToken);
        await _sharedChecklistCache.InvalidateAsync(updated.ShareToken, cancellationToken);

        var toggleKey = updated.IncludeProfile
            ? ChecklistMessageKeys.ChecklistShareProfileIncluded
            : ChecklistMessageKeys.ChecklistShareProfileExcluded;
        var toggleFallback = updated.IncludeProfile
            ? "Profile interests included in the sharing link."
            : "Profile interests excluded from the sharing link.";

        return ServiceResponse<ChecklistShareDto>.Ok(
            MapShareDto(updated, status, canEditMetadata),
            _validationMessages.GetMessage(toggleKey, toggleFallback),
            toggleKey);
    }

    private async Task<ServiceResponse<ChecklistShareDto>> RegenerateExistingShareAsync(
        UserKinkChecklistShare activeOnChecklist,
        ChecklistCompletionStatus status,
        GenerateChecklistShareRequestDto request,
        bool canEditMetadata,
        long userKinkId,
        CancellationToken cancellationToken)
    {
        var regenIncludeProfile = await ResolveEffectiveIncludeProfileAsync(
            userKinkId,
            request.IncludeProfile,
            cancellationToken);
        var (regenSnapshot, regenError) = await ResolveProfileSnapshotForShareAsync(
            userKinkId,
            regenIncludeProfile,
            cancellationToken);
        if (regenError is not null)
        {
            return regenError;
        }

        var previousToken = activeOnChecklist.ShareToken;
        activeOnChecklist.ShareToken = Guid.NewGuid();
        ApplyShareProfileSnapshot(activeOnChecklist, regenIncludeProfile, regenSnapshot);
        ApplyExpirationIfAllowed(activeOnChecklist, request);
        activeOnChecklist.UpdateTimestamp();

        var regenerated = await _shareRepository.UpdateAsync(activeOnChecklist, cancellationToken);
        await _sharedChecklistCache.InvalidateAsync(previousToken, cancellationToken);

        _logger.LogInfo(
            "Checklist share token regenerated for UserKinkId {UserKinkId} (TokenPrefix={TokenPrefix}).",
            userKinkId,
            regenerated.ShareToken.ToString("N")[..8]);

        return BuildShareEnabledOk(regenerated, status, canEditMetadata);
    }

    private void ApplyShareProfileSnapshot(
        UserKinkChecklistShare share,
        bool includeProfile,
        SharedProfileSnapshot? snapshot)
    {
        share.IncludeProfile = includeProfile;
        if (includeProfile)
        {
            ApplyProtectedProfileSnapshot(share, snapshot);
        }
        else
        {
            ClearProtectedProfileSnapshot(share);
        }
    }

    private async Task<ServiceResponse<ChecklistShareDto>> CreateShareUnderPlanLimitsAsync(
        UserKinkCheclist existing,
        GenerateChecklistShareRequestDto request,
        bool canEditMetadata,
        long userKinkId,
        CancellationToken cancellationToken)
    {
        var includeProfile = await ResolveEffectiveIncludeProfileAsync(
            userKinkId,
            request.IncludeProfile,
            cancellationToken);
        var (snapshot, snapshotError) = await ResolveProfileSnapshotForShareAsync(
            userKinkId,
            includeProfile,
            cancellationToken);
        if (snapshotError is not null)
        {
            return snapshotError;
        }

        var activeCount = await _shareRepository.CountActiveByUserKinkIdAsync(userKinkId, cancellationToken);
        var planLimit = await _sharePlanLimitService.EvaluateCreateShareAsync(
            userKinkId,
            activeCount,
            cancellationToken);

        if (!planLimit.IsAllowed)
        {
            return BuildLocalizedFailResponse<ChecklistShareDto>(
                ChecklistMessageKeys.ChecklistSharePlanLimitReached,
                "Share link limit reached for your plan.",
                409);
        }

        if (planLimit.MaxShares == ChecklistSharePlanLimitService.FreePlanMaxShares)
        {
            var latestFreeShare = await _shareRepository.GetLatestByUserKinkIdAsync(
                userKinkId,
                cancellationToken);
            if (latestFreeShare is not null)
            {
                var previousFreeToken = latestFreeShare.ShareToken;
                latestFreeShare.UserKinkCheclistId = existing.Id;
                latestFreeShare.ShareToken = Guid.NewGuid();
                latestFreeShare.Label = UserKinkChecklistShare.CreateDefaultLabel(DateTime.UtcNow);
                latestFreeShare.ExpiresAtUtc = ResolveExpirationIfAllowed(request);
                latestFreeShare.RevokedAtUtc = null;
                ApplyShareProfileSnapshot(latestFreeShare, includeProfile, snapshot);

                latestFreeShare.IsActive = true;
                latestFreeShare.UpdateTimestamp();

                var reusedShare = await _shareRepository.UpdateAsync(latestFreeShare, cancellationToken);
                if (previousFreeToken != Guid.Empty)
                {
                    await _sharedChecklistCache.InvalidateAsync(previousFreeToken, cancellationToken);
                }

                _logger.LogInfo(
                    "Checklist share token reused on Free plan for UserKinkId {UserKinkId} (TokenPrefix={TokenPrefix}).",
                    userKinkId,
                    reusedShare.ShareToken.ToString("N")[..8]);

                return BuildShareEnabledOk(reusedShare, existing.Status, canEditMetadata);
            }
        }

        if (planLimit.RequiresReplace)
        {
            var revoked = await _shareRepository.RevokeAllActiveByUserKinkIdAsync(
                userKinkId,
                cancellationToken);
            await InvalidateShareTokensAsync(revoked, cancellationToken);
        }

        var createdAtUtc = DateTime.UtcNow;
        var newShare = new UserKinkChecklistShare
        {
            UserKinkCheclistId = existing.Id,
            UserKinkId = userKinkId,
            ShareToken = Guid.NewGuid(),
            Label = UserKinkChecklistShare.CreateDefaultLabel(createdAtUtc),
            ExpiresAtUtc = ResolveExpirationIfAllowed(request),
            IncludeProfile = includeProfile,
            IsActive = true
        };
        if (includeProfile)
        {
            ApplyProtectedProfileSnapshot(newShare, snapshot);
        }

        var createdShare = await _shareRepository.AddAsync(newShare, cancellationToken);

        _logger.LogInfo(
            "Checklist share token created for UserKinkId {UserKinkId} (RequiresReplace={RequiresReplace}, TokenPrefix={TokenPrefix}).",
            userKinkId,
            planLimit.RequiresReplace,
            createdShare.ShareToken.ToString("N")[..8]);

        return BuildShareEnabledOk(createdShare, existing.Status, canEditMetadata);
    }

    private ServiceResponse<ChecklistShareDto> BuildShareEnabledOk(
        UserKinkChecklistShare share,
        ChecklistCompletionStatus status,
        bool canEditMetadata) =>
        ServiceResponse<ChecklistShareDto>.Ok(
            MapShareDto(share, status, canEditMetadata),
            _validationMessages.GetMessage(
                ChecklistMessageKeys.ChecklistShareEnabled,
                "Checklist sharing link generated successfully."),
            ChecklistMessageKeys.ChecklistShareEnabled);

    private static void ApplyExpirationIfAllowed(
        UserKinkChecklistShare share,
        GenerateChecklistShareRequestDto request)
    {
        if (string.IsNullOrWhiteSpace(request.ExpiresPreset))
        {
            return;
        }

        share.ExpiresAtUtc = ResolveExpiresAtUtc(request.ExpiresPreset.Trim(), request.ExpiresAtUtc);
    }

    private static DateTime? ResolveExpirationIfAllowed(GenerateChecklistShareRequestDto request)
    {
        if (string.IsNullOrWhiteSpace(request.ExpiresPreset))
        {
            return null;
        }

        return ResolveExpiresAtUtc(request.ExpiresPreset.Trim(), request.ExpiresAtUtc);
    }

    /// <inheritdoc />
    public async Task<ServiceResponse<ChecklistShareDto>> UpdateShareMetadataAsync(
        long userKinkId,
        UpdateChecklistShareMetadataRequestDto request,
        CancellationToken cancellationToken = default)
    {
        try
        {
            ArgumentNullException.ThrowIfNull(request);

            var validationResult = await _shareMetadataValidator.ValidateAsync(request, cancellationToken);
            if (!validationResult.IsValid)
            {
                return await BuildValidationErrorResponseAsync<ChecklistShareDto>(
                    validationResult.Errors,
                    cancellationToken,
                    ChecklistMessageKeys.ChecklistShareMetadataInvalid,
                    "Share metadata update is invalid.",
                    422);
            }

            var canEdit = await _sharePlanLimitService.CanEditShareMetadataAsync(userKinkId, cancellationToken);
            if (!canEdit && request.Label is not null)
            {
                return BuildLocalizedFailResponse<ChecklistShareDto>(
                    ChecklistMessageKeys.ChecklistShareMetadataPaidOnly,
                    "Updating share label and expiration requires a paid plan.",
                    403);
            }

            var existing = await _checklistRepository.GetByUserKinkIdAsync(userKinkId, cancellationToken);
            if (existing is null || !existing.IsActive)
            {
                return BuildLocalizedFailResponse<ChecklistShareDto>(
                    ChecklistMessageKeys.ChecklistNotFound,
                    "No saved online checklist was found for this user.",
                    404);
            }

            var activeShare = await _shareRepository.GetActiveByChecklistIdAsync(existing.Id, cancellationToken);
            if (activeShare is null)
            {
                return BuildLocalizedFailResponse<ChecklistShareDto>(
                    ChecklistMessageKeys.ChecklistSharedNotFound,
                    "The shared checklist link is invalid, expired, or no longer available.",
                    404);
            }

            if (request.Label is not null)
            {
                activeShare.Label = request.Label.Trim();
            }

            if (!string.IsNullOrWhiteSpace(request.ExpiresPreset))
            {
                activeShare.ExpiresAtUtc = ResolveExpiresAtUtc(request.ExpiresPreset.Trim(), request.ExpiresAtUtc);
            }

            activeShare.UpdateTimestamp();
            var updated = await _shareRepository.UpdateAsync(activeShare, cancellationToken);

            _logger.LogInfo(
                "Checklist share metadata updated for UserKinkId {UserKinkId} (TokenPrefix={TokenPrefix}).",
                userKinkId,
                updated.ShareToken.ToString("N")[..8]);

            return ServiceResponse<ChecklistShareDto>.Ok(
                MapShareDto(updated, existing.Status, canEditMetadata: true),
                _validationMessages.GetMessage(
                    ChecklistMessageKeys.ChecklistShareMetadataUpdated,
                    "Share label and expiration updated successfully."),
                ChecklistMessageKeys.ChecklistShareMetadataUpdated);
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (ArgumentNullException)
        {
            throw;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error updating checklist share metadata for UserKinkId {UserKinkId}.", userKinkId);
            return BuildUnexpectedErrorResponse<ChecklistShareDto>();
        }
    }

    /// <inheritdoc />
    public async Task<ServiceResponse<bool>> RevokeShareTokenAsync(
        long userKinkId,
        CancellationToken cancellationToken = default)
    {
        try
        {
            var existing = await _checklistRepository.GetByUserKinkIdAsync(userKinkId, cancellationToken);
            if (existing is not null && existing.IsActive)
            {
                var previousShareToken = await _shareRepository.RevokeActiveByChecklistIdAsync(
                    existing.Id,
                    cancellationToken);
                if (previousShareToken is Guid token && token != Guid.Empty)
                {
                    await _sharedChecklistCache.InvalidateAsync(token, cancellationToken);
                }

                _logger.LogInfo("Checklist share deleted for UserKinkId {UserKinkId}.", userKinkId);
            }

            return ServiceResponse<bool>.Ok(
                true,
                _validationMessages.GetMessage(
                    ChecklistMessageKeys.ChecklistShareRevoked,
                    "Checklist sharing link removed successfully."),
                ChecklistMessageKeys.ChecklistShareRevoked);
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error revoking checklist share token for UserKinkId {UserKinkId}.", userKinkId);
            return BuildUnexpectedErrorResponse<bool>();
        }
    }

    /// <inheritdoc />
    public async Task<ServiceResponse<SharedChecklistPublicDto>> GetSharedByTokenAsync(
        Guid shareToken,
        CancellationToken cancellationToken = default)
    {
        try
        {
            if (shareToken == Guid.Empty)
            {
                return BuildLocalizedFailResponse<SharedChecklistPublicDto>(
                    ChecklistMessageKeys.ChecklistSharedNotFound,
                    "The shared checklist link is invalid, expired, or no longer available.",
                    404);
            }

            var existing = await _sharedChecklistCache.TryGetAsync(shareToken, cancellationToken);
            if (existing is null)
            {
                var resolved = await _shareRepository.GetActiveWithChecklistByTokenAsync(
                    shareToken,
                    cancellationToken);
                if (resolved is not null)
                {
                    existing = resolved.Value.Checklist;
                    // Hidrata token e snapshot em memória para o cache e mapeamento público.
                    existing.ShareToken = resolved.Value.Share.ShareToken;
                    existing.IsShareEnabled = true;
                    existing.SharedAtUtc = resolved.Value.Share.CreatedAt;
                    existing.Shares = new List<UserKinkChecklistShare> { resolved.Value.Share };
                    await _sharedChecklistCache.SetAsync(existing, cancellationToken);
                }
            }

            if (existing is null
                || !existing.IsActive
                || existing.Status != ChecklistCompletionStatus.Completed)
            {
                return BuildLocalizedFailResponse<SharedChecklistPublicDto>(
                    ChecklistMessageKeys.ChecklistSharedNotFound,
                    "The shared checklist link is invalid, expired, or no longer available.",
                    404);
            }

            var plainAnswers = ReadPlainAnswers(existing);
            var activeShare = existing.Shares.FirstOrDefault(s => s.ShareToken == shareToken)
                ?? existing.Shares.FirstOrDefault();
            var resolvedSnapshot = activeShare is { IncludeProfile: true }
                ? ReadProfileSnapshot(activeShare)
                : null;
            var publicProfile = resolvedSnapshot?.ToPublicDto();
            var owner = publicProfile is not null && !string.IsNullOrWhiteSpace(publicProfile.DisplayName)
                ? publicProfile.DisplayName
                : await ResolvePublicOwnerNameAsync(
                    existing.UserKinkId,
                    existing.UserKink,
                    cancellationToken);

            return ServiceResponse<SharedChecklistPublicDto>.Ok(
                new SharedChecklistPublicDto(
                    existing.SchemaVersion,
                    existing.Language,
                    plainAnswers,
                    existing.CompletedAtUtc,
                    existing.UpdatedAt,
                    owner,
                    publicProfile,
                    activeShare?.ExpiresAtUtc),
                _validationMessages.GetMessage(
                    ChecklistMessageKeys.ChecklistSharedRetrieved,
                    "Shared checklist retrieved successfully."),
                ChecklistMessageKeys.ChecklistSharedRetrieved);
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (Exception ex)
        {
            _logger.LogError(
                ex,
                "Error retrieving shared checklist for TokenPrefix {TokenPrefix}.",
                shareToken == Guid.Empty ? "empty" : shareToken.ToString("N")[..8]);
            return BuildUnexpectedErrorResponse<SharedChecklistPublicDto>();
        }
    }

    private async Task<bool> ResolveEffectiveIncludeProfileAsync(
        long userKinkId,
        bool? requestedIncludeProfile,
        CancellationToken cancellationToken)
    {
        if (requestedIncludeProfile.HasValue)
        {
            return requestedIncludeProfile.Value;
        }

        var profile = await _profileRepository.GetByUserKinkIdAsync(userKinkId, cancellationToken);
        if (profile is null || !profile.IsActive || string.IsNullOrEmpty(profile.MetadataProtected))
        {
            return false;
        }

        var metadata = _profileProtector.UnprotectMetadata(profile.MetadataProtected, profile.UserKinkId);
        return metadata.IncludeProfileInShareByDefault;
    }

    private async Task<(SharedProfileSnapshot? Snapshot, ServiceResponse<ChecklistShareDto>? Error)>
        ResolveProfileSnapshotForShareAsync(
            long userKinkId,
            bool includeProfile,
            CancellationToken cancellationToken)
    {
        if (!includeProfile)
        {
            return (null, null);
        }

        var profile = await _profileRepository.GetByUserKinkIdAsync(userKinkId, cancellationToken);
        if (profile is null || !profile.IsActive || string.IsNullOrEmpty(profile.MetadataProtected))
        {
            return (
                null,
                BuildLocalizedFailResponse<ChecklistShareDto>(
                    ProfileMessageKeys.ProfileRequiredForShareInclude,
                    "Complete and save your profile before including it in a share link.",
                    422));
        }

        var metadata = _profileProtector.UnprotectMetadata(profile.MetadataProtected, profile.UserKinkId);
        var displayName = ResolveProfileDisplayName(profile, profile.UserKinkId);
        return (SharedProfileSnapshot.FromMetadata(displayName, metadata, DateTime.UtcNow), null);
    }

    /// <summary>
    /// Nome público do dono: DisplayName do perfil quando existir; senão Login decifrado (nunca e-mail).
    /// </summary>
    private async Task<string> ResolvePublicOwnerNameAsync(
        long userKinkId,
        UserKink? ownerUser,
        CancellationToken cancellationToken)
    {
        var fallback = ResolveOwnerLoginFallback(ownerUser);
        if (userKinkId <= 0)
        {
            return fallback;
        }

        var profile = await _profileRepository.GetByUserKinkIdAsync(userKinkId, cancellationToken);
        if (profile is not null)
        {
            var protectedDisplayName = ResolveProfileDisplayName(profile, userKinkId);
            if (!string.IsNullOrWhiteSpace(protectedDisplayName))
            {
                return protectedDisplayName;
            }
        }

        return fallback;
    }

    private string ResolveProfileDisplayName(UserKinkProfile profile, long userKinkId)
    {
        if (string.IsNullOrEmpty(profile.DisplayNameProtected))
        {
            return string.Empty;
        }

        var payloadId = profile.UserKink?.PayloadId ?? Guid.Empty;
        if (payloadId == Guid.Empty)
        {
            return string.Empty;
        }

        return _profileProtector.UnprotectText(
            profile.DisplayNameProtected,
            new PayloadContext(PayloadContext.DisplayNameKind, payloadId, userKinkId)).Trim();
    }

    private string ResolveOwnerLoginFallback(UserKink? ownerUser)
    {
        if (ownerUser is null)
        {
            return string.Empty;
        }

        if (!string.IsNullOrWhiteSpace(ownerUser.Login))
        {
            return ownerUser.Login.Trim();
        }

        if (!string.IsNullOrEmpty(ownerUser.LoginProtected) && ownerUser.PayloadId != Guid.Empty)
        {
            return _profileProtector.UnprotectText(
                ownerUser.LoginProtected,
                new PayloadContext(PayloadContext.LoginKind, ownerUser.PayloadId, 0)).Trim();
        }

        return string.Empty;
    }

    private static void ApplyCompletionStatus(UserKinkCheclist entity, ChecklistCompletionResult completion)
    {
        if (completion.IsComplete)
        {
            entity.Status = ChecklistCompletionStatus.Completed;
            entity.CompletedAtUtc ??= DateTime.UtcNow;
            return;
        }

        entity.Status = ChecklistCompletionStatus.InProgress;
        entity.CompletedAtUtc = null;
    }

    private async Task<UserKinkChecklistDto> MapWithDecryptedAnswersAsync(
        UserKinkCheclist entity,
        UserKinkChecklistShare? activeShare,
        CancellationToken cancellationToken)
    {
        var canEdit = await _sharePlanLimitService.CanEditShareMetadataAsync(
            entity.UserKinkId,
            cancellationToken);
        return MapToDto(
            entity,
            ReadPlainAnswers(entity),
            activeShare,
            canEdit);
    }

    private void ApplyProtectedAnswers(UserKinkCheclist entity, string plainAnswersJson)
    {
        if (entity.PayloadId == Guid.Empty)
        {
            entity.PayloadId = Guid.NewGuid();
        }

        var context = new PayloadContext(PayloadContext.ChecklistKind, entity.PayloadId, entity.UserKinkId);
        entity.AnswersJsonProtected = _payloadProtector.ProtectEnvelope(plainAnswersJson, context, out var kekVersion);
        entity.PayloadFormat = 1;
        entity.KekVersion = kekVersion;
    }

    private string ReadPlainAnswers(UserKinkCheclist entity)
    {
        var context = new PayloadContext(PayloadContext.ChecklistKind, entity.PayloadId, entity.UserKinkId);
        return _payloadProtector.Unprotect(entity.AnswersJsonProtected, context);
    }

    private async Task<UserKinkChecklistDto> MapWithPlainAnswersAsync(
        UserKinkCheclist entity,
        string plainAnswersJson,
        UserKinkChecklistShare? activeShare,
        CancellationToken cancellationToken)
    {
        var canEdit = await _sharePlanLimitService.CanEditShareMetadataAsync(
            entity.UserKinkId,
            cancellationToken);
        return MapToDto(entity, plainAnswersJson, activeShare, canEdit);
    }

    private static UserKinkChecklistDto MapToDto(
        UserKinkCheclist entity,
        string answersJson,
        UserKinkChecklistShare? activeShare,
        bool canEditShareMetadata)
    {
        var utcNow = DateTime.UtcNow;
        var shareStatus = ResolveShareStatus(activeShare, utcNow);
        var expiredAt = shareStatus == "expired" ? activeShare?.ExpiresAtUtc : null;

        return new UserKinkChecklistDto(
            entity.Id,
            entity.SchemaVersion,
            entity.Language,
            answersJson,
            entity.ClientUpdatedAtUtc,
            entity.Version,
            entity.Status,
            entity.Status == ChecklistCompletionStatus.Completed,
            entity.CompletedAtUtc,
            activeShare is not null,
            activeShare?.ShareToken,
            activeShare?.CreatedAt,
            entity.CreatedAt,
            entity.UpdatedAt,
            entity.IsCurrent,
            activeShare?.Label,
            activeShare?.ExpiresAtUtc,
            canEditShareMetadata,
            activeShare?.IncludeProfile ?? false,
            shareStatus,
            expiredAt,
            utcNow);
    }

    private static string ResolveShareStatus(UserKinkChecklistShare? share, DateTime utcNow)
    {
        if (share is null)
        {
            return "none";
        }

        if (share.RevokedAtUtc.HasValue || !share.IsActive)
        {
            return "revoked";
        }

        if (share.ExpiresAtUtc is { } expiresAt)
        {
            if (expiresAt <= utcNow)
            {
                return "expired";
            }

            if (expiresAt - utcNow < TimeSpan.FromHours(24))
            {
                return "expiring";
            }
        }

        return "active";
    }

    private void ApplyProtectedProfileSnapshot(UserKinkChecklistShare share, SharedProfileSnapshot? snapshot)
    {
        if (snapshot is null)
        {
            return;
        }

        if (share.PayloadId == Guid.Empty)
        {
            share.PayloadId = Guid.NewGuid();
        }

        share.ProfileSnapshotProtected = _profileProtector.ProtectSnapshot(
            snapshot,
            share.PayloadId,
            share.UserKinkId,
            out var kekVersion);
        share.ProfileSnapshotFormat = 1;
        share.ProfileSnapshotKekVersion = kekVersion;
    }

    private static void ClearProtectedProfileSnapshot(UserKinkChecklistShare share)
    {
        share.ProfileSnapshotProtected = null;
        share.ProfileSnapshotFormat = 0;
        share.ProfileSnapshotKekVersion = null;
    }

    private SharedProfileSnapshot? ReadProfileSnapshot(UserKinkChecklistShare share)
    {
        if (share.ProfileSnapshotFormat == 1 && !string.IsNullOrEmpty(share.ProfileSnapshotProtected))
        {
            return _profileProtector.UnprotectSnapshot(
                share.ProfileSnapshotProtected,
                share.PayloadId,
                share.UserKinkId);
        }

        return null;
    }

    private static ChecklistShareDto MapShareDto(
        UserKinkChecklistShare share,
        ChecklistCompletionStatus status,
        bool canEditMetadata) =>
        new(
            share.ShareToken,
            true,
            share.CreatedAt,
            status,
            share.Label,
            share.ExpiresAtUtc,
            canEditMetadata,
            share.IncludeProfile);

    private static DateTime? ResolveExpiresAtUtc(string preset, DateTime? customExpiresAtUtc)
    {
        var now = DateTime.UtcNow;
        if (preset.Equals(ChecklistShareExpiresPresets.None, StringComparison.OrdinalIgnoreCase))
        {
            return null;
        }

        if (preset.Equals(ChecklistShareExpiresPresets.Days1, StringComparison.OrdinalIgnoreCase))
        {
            return now.AddDays(1);
        }

        if (preset.Equals(ChecklistShareExpiresPresets.Days7, StringComparison.OrdinalIgnoreCase))
        {
            return now.AddDays(7);
        }

        if (preset.Equals(ChecklistShareExpiresPresets.Days30, StringComparison.OrdinalIgnoreCase))
        {
            return now.AddDays(30);
        }

        if (preset.Equals(ChecklistShareExpiresPresets.Days60, StringComparison.OrdinalIgnoreCase))
        {
            return now.AddDays(60);
        }

        if (preset.Equals(ChecklistShareExpiresPresets.Days90, StringComparison.OrdinalIgnoreCase))
        {
            return now.AddDays(90);
        }

        if (preset.Equals(ChecklistShareExpiresPresets.Custom, StringComparison.OrdinalIgnoreCase)
            && customExpiresAtUtc is not null)
        {
            return NormalizeUtc(customExpiresAtUtc.Value);
        }

        return null;
    }

    private async Task InvalidateShareTokensAsync(
        IReadOnlyList<Guid> shareTokens,
        CancellationToken cancellationToken)
    {
        foreach (var token in shareTokens)
        {
            if (token != Guid.Empty)
            {
                await _sharedChecklistCache.InvalidateAsync(token, cancellationToken);
            }
        }
    }

    private static DateTime NormalizeUtc(DateTime value) =>
        value.Kind switch
        {
            DateTimeKind.Utc => value,
            DateTimeKind.Local => value.ToUniversalTime(),
            _ => DateTime.SpecifyKind(value, DateTimeKind.Utc)
        };

    private async Task<ServiceResponse<T>> BuildValidationErrorResponseAsync<T>(
        IEnumerable<FluentValidation.Results.ValidationFailure> failures,
        CancellationToken cancellationToken,
        string? messageKey = null,
        string? fallbackMessage = null,
        int statusCode = 400)
    {
        var errors = await FluentValidationErrorMappingHelper.MapAsync(
            failures,
            _errorLocalizationService,
            "Validation",
            cancellationToken);

        var key = messageKey ?? ValidationMessageKeys.Failed;
        var message = _validationMessages.GetMessage(key, fallbackMessage ?? "Validation failed.");
        var response = ServiceResponse<T>.Error(errors, message, key);
        response.StatusCode = statusCode;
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
