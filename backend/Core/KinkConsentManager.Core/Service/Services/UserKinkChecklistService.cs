using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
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
    private readonly ISharedChecklistCacheService _sharedChecklistCache;
    private readonly IAppLogger _logger;
    private readonly IValidator<UpsertUserKinkChecklistRequestDto> _validator;
    private readonly IValidationMessageService _validationMessages;
    private readonly IErrorGetLocalizationService _errorLocalizationService;
    private readonly IChecklistPayloadProtector _payloadProtector;
    private readonly IChecklistCompletionService _completionService;
    private readonly IChecklistPlanLimitService _planLimitService;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="UserKinkChecklistService"/>.
    /// </summary>
    /// <param name="persistence">Dependências de repositório, cache e proteção de payload.</param>
    /// <param name="validation">Dependências de validação e localização.</param>
    /// <param name="logger">Logger transversal da aplicação.</param>
    public UserKinkChecklistService(
        UserKinkChecklistPersistenceDependencies persistence,
        UserKinkChecklistValidationDependencies validation,
        IAppLogger logger)
    {
        ArgumentNullException.ThrowIfNull(persistence);
        ArgumentNullException.ThrowIfNull(validation);

        _checklistRepository = persistence.ChecklistRepository;
        _sharedChecklistCache = persistence.SharedChecklistCache;
        _payloadProtector = persistence.PayloadProtector;
        _completionService = persistence.CompletionService;
        _planLimitService = persistence.PlanLimitService;
        _validator = validation.UpsertValidator;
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

            return ServiceResponse<UserKinkChecklistDto>.Ok(
                MapWithDecryptedAnswers(existing),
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
            var protectedAnswersJson = _payloadProtector.Protect(request.AnswersJson);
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
                    AnswersJson = protectedAnswersJson,
                    ClientUpdatedAtUtc = normalizedClientUpdatedAtUtc,
                    Version = 1,
                    IsActive = true
                };
                ApplyCompletionStatus(entity, completion);

                var created = await _checklistRepository.AddAsync(entity, cancellationToken);
                _logger.LogInfo(
                    "Created online checklist for UserKinkId {UserKinkId} (Version {Version}, SchemaVersion {SchemaVersion}, Status {Status}).",
                    userKinkId,
                    created.Version,
                    created.SchemaVersion,
                    created.Status);

                return ServiceResponse<UserKinkChecklistDto>.Ok(
                    MapWithPlainAnswers(created, request.AnswersJson),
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
            existing.AnswersJson = protectedAnswersJson;
            existing.ClientUpdatedAtUtc = normalizedClientUpdatedAtUtc;
            existing.Version += 1;
            existing.IsActive = true;
            ApplyCompletionStatus(existing, completion);
            existing.UpdateTimestamp();

            var previousShareToken = existing.ShareToken;
            try
            {
                var updated = await _checklistRepository.UpdateAsync(existing, cancellationToken);
                if (previousShareToken.HasValue)
                {
                    await _sharedChecklistCache.InvalidateAsync(previousShareToken.Value, cancellationToken);
                }

                _logger.LogInfo(
                    "Updated online checklist for UserKinkId {UserKinkId} to Version {Version} (SchemaVersion {SchemaVersion}, Status {Status}).",
                    userKinkId,
                    updated.Version,
                    updated.SchemaVersion,
                    updated.Status);

                return ServiceResponse<UserKinkChecklistDto>.Ok(
                    MapWithPlainAnswers(updated, request.AnswersJson),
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
            var protectedAnswersJson = _payloadProtector.Protect(EmptyAnswersJson);

            var entity = new UserKinkCheclist
            {
                UserKinkId = userKinkId,
                IsCurrent = true,
                SchemaVersion = schemaVersion,
                Language = language,
                AnswersJson = protectedAnswersJson,
                ClientUpdatedAtUtc = nowUtc,
                Version = 1,
                Status = ChecklistCompletionStatus.InProgress,
                CompletedAtUtc = null,
                IsShareEnabled = false,
                ShareToken = null,
                SharedAtUtc = null,
                IsActive = true
            };

            var created = await _checklistRepository.AddAsync(entity, cancellationToken);
            _logger.LogInfo(
                "Started new online checklist for UserKinkId {UserKinkId} (Id {ChecklistId}, RequiresReplace={RequiresReplace}, Max={MaxChecklists}).",
                userKinkId,
                created.Id,
                planLimit.RequiresReplace,
                planLimit.MaxChecklists);

            return ServiceResponse<UserKinkChecklistDto>.Ok(
                MapWithPlainAnswers(created, EmptyAnswersJson),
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
            var (deleted, shareToken) = await _checklistRepository.DeleteByUserKinkIdAsync(
                userKinkId,
                cancellationToken);
            if (deleted && shareToken is Guid token && token != Guid.Empty)
            {
                await _sharedChecklistCache.InvalidateAsync(token, cancellationToken);
            }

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

            var existing = await _checklistRepository.GetByUserKinkIdAsync(userKinkId, cancellationToken);
            if (existing is null || !existing.IsActive)
            {
                return BuildLocalizedFailResponse<ChecklistShareDto>(
                    ChecklistMessageKeys.ChecklistNotFound,
                    "No saved online checklist was found for this user.",
                    404);
            }

            var plainAnswers = _payloadProtector.Unprotect(existing.AnswersJson);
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

            if (existing.ShareToken.HasValue && existing.IsShareEnabled && !request.Regenerate)
            {
                return ServiceResponse<ChecklistShareDto>.Ok(
                    new ChecklistShareDto(
                        existing.ShareToken.Value,
                        existing.IsShareEnabled,
                        existing.SharedAtUtc ?? DateTime.UtcNow,
                        existing.Status),
                    _validationMessages.GetMessage(
                        ChecklistMessageKeys.ChecklistShareEnabled,
                        "Checklist sharing link generated successfully."),
                    ChecklistMessageKeys.ChecklistShareEnabled);
            }

            var previousShareToken = existing.ShareToken;
            existing.Status = ChecklistCompletionStatus.Completed;
            existing.CompletedAtUtc ??= DateTime.UtcNow;
            existing.ShareToken = Guid.NewGuid();
            existing.IsShareEnabled = true;
            existing.SharedAtUtc = DateTime.UtcNow;
            existing.UpdateTimestamp();

            try
            {
                var updated = await _checklistRepository.UpdateAsync(existing, cancellationToken);
                if (previousShareToken.HasValue && previousShareToken.Value != updated.ShareToken)
                {
                    await _sharedChecklistCache.InvalidateAsync(previousShareToken.Value, cancellationToken);
                }

                _logger.LogInfo(
                    "Checklist share token generated for UserKinkId {UserKinkId} (Regenerate={Regenerate}, TokenPrefix={TokenPrefix}).",
                    userKinkId,
                    request.Regenerate,
                    updated.ShareToken?.ToString("N")[..8]);

                return ServiceResponse<ChecklistShareDto>.Ok(
                    new ChecklistShareDto(
                        updated.ShareToken!.Value,
                        updated.IsShareEnabled,
                        updated.SharedAtUtc!.Value,
                        updated.Status),
                    _validationMessages.GetMessage(
                        ChecklistMessageKeys.ChecklistShareEnabled,
                        "Checklist sharing link generated successfully."),
                    ChecklistMessageKeys.ChecklistShareEnabled);
            }
            catch (DbUpdateConcurrencyException)
            {
                _logger.LogWarning(
                    "Optimistic concurrency exception while generating share token for UserKinkId {UserKinkId}.",
                    userKinkId);

                return BuildLocalizedFailResponse<ChecklistShareDto>(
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
            _logger.LogError(ex, "Error generating checklist share token for UserKinkId {UserKinkId}.", userKinkId);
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
                var previousShareToken = existing.ShareToken;
                existing.IsShareEnabled = false;
                existing.ShareToken = null;
                existing.SharedAtUtc = null;
                existing.UpdateTimestamp();
                try
                {
                    await _checklistRepository.UpdateAsync(existing, cancellationToken);
                    if (previousShareToken.HasValue)
                    {
                        await _sharedChecklistCache.InvalidateAsync(previousShareToken.Value, cancellationToken);
                    }

                    _logger.LogInfo("Checklist share revoked for UserKinkId {UserKinkId}.", userKinkId);
                }
                catch (DbUpdateConcurrencyException)
                {
                    _logger.LogWarning(
                        "Optimistic concurrency exception while revoking share token for UserKinkId {UserKinkId}.",
                        userKinkId);

                    return BuildLocalizedFailResponse<bool>(
                        ChecklistMessageKeys.ChecklistVersionConflict,
                        VersionConflictFallbackMessage,
                        409);
                }
            }

            return ServiceResponse<bool>.Ok(
                true,
                _validationMessages.GetMessage(
                    ChecklistMessageKeys.ChecklistShareRevoked,
                    "Checklist sharing disabled successfully."),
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
                existing = await _checklistRepository.GetByShareTokenAsync(shareToken, cancellationToken);
                if (existing is not null)
                {
                    await _sharedChecklistCache.SetAsync(existing, cancellationToken);
                }
            }

            if (existing is null)
            {
                return BuildLocalizedFailResponse<SharedChecklistPublicDto>(
                    ChecklistMessageKeys.ChecklistSharedNotFound,
                    "The shared checklist link is invalid, expired, or no longer available.",
                    404);
            }

            var plainAnswers = _payloadProtector.Unprotect(existing.AnswersJson);
            var owner = (existing.UserKink?.Login ?? string.Empty).Trim();
            return ServiceResponse<SharedChecklistPublicDto>.Ok(
                new SharedChecklistPublicDto(
                    existing.SchemaVersion,
                    existing.Language,
                    plainAnswers,
                    existing.CompletedAtUtc,
                    existing.UpdatedAt,
                    owner),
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

    private UserKinkChecklistDto MapWithDecryptedAnswers(UserKinkCheclist entity) =>
        MapToDto(entity, _payloadProtector.Unprotect(entity.AnswersJson));

    private static UserKinkChecklistDto MapWithPlainAnswers(UserKinkCheclist entity, string plainAnswersJson) =>
        MapToDto(entity, plainAnswersJson);

    private static UserKinkChecklistDto MapToDto(UserKinkCheclist entity, string answersJson) =>
        new(
            entity.Id,
            entity.SchemaVersion,
            entity.Language,
            answersJson,
            entity.ClientUpdatedAtUtc,
            entity.Version,
            entity.Status,
            entity.Status == ChecklistCompletionStatus.Completed,
            entity.CompletedAtUtc,
            entity.IsShareEnabled,
            entity.ShareToken,
            entity.SharedAtUtc,
            entity.CreatedAt,
            entity.UpdatedAt,
            entity.IsCurrent);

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
