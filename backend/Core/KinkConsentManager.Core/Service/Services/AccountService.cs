using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Account;
using KinkConsentManager.Core.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.Interfaces;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Infrastructure.Helpers.Security;
using SmartCoreHub.Core.SDK.Service.Validation;

namespace KinkConsentManager.Core.Service.Services;

/// <summary>
/// Serviço de aplicação responsável pela troca de senha autenticada e exclusão definitiva da conta (LGPD).
/// </summary>
public sealed class AccountService : IAccountService
{
    private readonly IUserKinkRepository _userKinkRepository;
    private readonly IUserKinkRefreshTokenRepository _refreshTokenRepository;
    private readonly ISharedChecklistCacheService _sharedChecklistCacheService;
    private readonly IValidator<ChangePasswordRequestDto> _changePasswordValidator;
    private readonly IValidator<DeleteAccountRequestDto> _deleteAccountValidator;
    private readonly IValidationMessageService _validationMessages;
    private readonly IErrorGetLocalizationService _errorLocalizationService;
    private readonly IAppLogger _logger;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="AccountService"/>.
    /// </summary>
    /// <param name="persistence">Dependências de repositório e cache.</param>
    /// <param name="validation">Dependências de validação e localização.</param>
    /// <param name="logger">Logger transversal da aplicação.</param>
    public AccountService(
        AccountPersistenceDependencies persistence,
        AccountValidationDependencies validation,
        IAppLogger logger)
    {
        ArgumentNullException.ThrowIfNull(persistence);
        ArgumentNullException.ThrowIfNull(validation);

        _userKinkRepository = persistence.UserKinkRepository;
        _refreshTokenRepository = persistence.RefreshTokenRepository;
        _sharedChecklistCacheService = persistence.SharedChecklistCacheService;
        _changePasswordValidator = validation.ChangePasswordValidator;
        _deleteAccountValidator = validation.DeleteAccountValidator;
        _validationMessages = validation.ValidationMessages;
        _errorLocalizationService = validation.ErrorLocalizationService;
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    /// <inheritdoc />
    public async Task<ServiceResponse<bool>> ChangePasswordAsync(
        long userKinkId,
        ChangePasswordRequestDto request,
        CancellationToken cancellationToken = default)
    {
        try
        {
            ArgumentNullException.ThrowIfNull(request);

            var validationResult = await _changePasswordValidator.ValidateAsync(request, cancellationToken);
            if (!validationResult.IsValid)
            {
                return await BuildValidationErrorResponseAsync(
                    validationResult.Errors,
                    AccountMessageKeys.PasswordChangeFailed,
                    "Unable to change your password.",
                    cancellationToken);
            }

            var user = await _userKinkRepository.GetByIdAsync(userKinkId, cancellationToken);
            if (user is null || !user.IsActive)
            {
                return BuildLocalizedFailResponse(
                    AccountMessageKeys.UserNotFound,
                    "Authenticated account was not found or is inactive.",
                    404);
            }

            if (!VerifyPassword(request.CurrentPassword, user.PasswordHash))
            {
                return BuildUnauthorizedResponse(
                    AccountMessageKeys.CurrentPasswordInvalid,
                    "The current password is incorrect.");
            }

            user.PasswordHash = PasswordHasherFactory.GetHasher(PasswordAlgorithm.Bcrypt)
                .HashPassword(request.NewPassword);
            user.TemporaryPasswordHash = null;
            user.TemporaryPasswordExpiresAtUtc = null;
            user.UpdateTimestamp();

            await _userKinkRepository.UpdateAsync(user, cancellationToken);
            await _refreshTokenRepository.RevokeAllActiveByUserKinkIdAsync(
                user.Id,
                DateTime.UtcNow,
                cancellationToken);

            _logger.LogInfo(
                "Password changed for UserKinkId {UserKinkId}. All active refresh tokens revoked.",
                user.Id);

            return ServiceResponse<bool>.Ok(
                true,
                _validationMessages.GetMessage(
                    AccountMessageKeys.PasswordChanged,
                    "Password changed successfully. Other sessions have been revoked."),
                AccountMessageKeys.PasswordChanged);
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
            _logger.LogError(ex, "Error changing password for UserKinkId {UserKinkId}.", userKinkId);
            return BuildUnexpectedErrorResponse();
        }
    }

    /// <inheritdoc />
    public async Task<ServiceResponse<bool>> DeleteAccountAsync(
        long userKinkId,
        DeleteAccountRequestDto request,
        CancellationToken cancellationToken = default)
    {
        try
        {
            ArgumentNullException.ThrowIfNull(request);

            var validationResult = await _deleteAccountValidator.ValidateAsync(request, cancellationToken);
            if (!validationResult.IsValid)
            {
                return await BuildValidationErrorResponseAsync(
                    validationResult.Errors,
                    AccountMessageKeys.DeleteFailed,
                    "Unable to delete your account.",
                    cancellationToken);
            }

            var user = await _userKinkRepository.GetByIdAsync(userKinkId, cancellationToken);
            if (user is null || !user.IsActive)
            {
                return BuildLocalizedFailResponse(
                    AccountMessageKeys.UserNotFound,
                    "Authenticated account was not found or is inactive.",
                    404);
            }

            if (!VerifyPassword(request.CurrentPassword, user.PasswordHash))
            {
                return BuildUnauthorizedResponse(
                    AccountMessageKeys.CurrentPasswordInvalid,
                    "The current password is incorrect.");
            }

            var shareTokens = await _userKinkRepository.HardDeleteWithCascadeAsync(user.Id, cancellationToken);
            foreach (var token in shareTokens)
            {
                await _sharedChecklistCacheService.InvalidateAsync(token, cancellationToken);
            }

            _logger.LogInfo(
                "LGPD hard delete completed for UserKinkId {UserKinkId}. Invalidated {ShareCount} share cache entries.",
                user.Id,
                shareTokens.Count);

            return ServiceResponse<bool>.Ok(
                true,
                _validationMessages.GetMessage(
                    AccountMessageKeys.Deleted,
                    "Your account and all associated data have been permanently deleted."),
                AccountMessageKeys.Deleted);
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
            _logger.LogError(ex, "Error deleting account for UserKinkId {UserKinkId}.", userKinkId);
            return BuildUnexpectedErrorResponse();
        }
    }

    private bool VerifyPassword(string password, string hash)
    {
        try
        {
            var hasher = PasswordHasherFactory.GetHasher(PasswordAlgorithm.Bcrypt);
            return hasher.VerifyPassword(password, hash);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error verifying password hash during account action.");
            return false;
        }
    }

    private async Task<ServiceResponse<bool>> BuildValidationErrorResponseAsync(
        IEnumerable<FluentValidation.Results.ValidationFailure> failures,
        string messageKey,
        string fallbackMessage,
        CancellationToken cancellationToken)
    {
        var errors = await FluentValidationErrorMappingHelper.MapAsync(
            failures,
            _errorLocalizationService,
            "Validation",
            cancellationToken);

        var message = _validationMessages.GetMessage(messageKey, fallbackMessage);
        var response = ServiceResponse<bool>.Error(errors, message, messageKey);
        response.StatusCode = 422;
        return response;
    }

    private ServiceResponse<bool> BuildUnauthorizedResponse(string messageKey, string fallbackMessage)
    {
        var localized = _validationMessages.GetMessage(messageKey, fallbackMessage);
        var response = ServiceResponse<bool>.UnauthorizedResponse(localized);
        response.MessageKey = messageKey;

        if (response.Errors.Count > 0)
        {
            response.Errors[0].MessageKey = messageKey;
        }

        return response;
    }

    private ServiceResponse<bool> BuildLocalizedFailResponse(
        string messageKey,
        string fallbackMessage,
        int statusCode)
    {
        var localized = _validationMessages.GetMessage(messageKey, fallbackMessage);
        var response = ServiceResponse<bool>.Fail(messageKey, statusCode);
        response.Message = localized;

        if (response.Errors.Count > 0)
        {
            response.Errors[0].Description = localized;
            response.Errors[0].DefaultMessage = localized;
        }

        return response;
    }

    private ServiceResponse<bool> BuildUnexpectedErrorResponse() =>
        BuildLocalizedFailResponse(
            ValidationMessageKeys.Failed,
            "An unexpected error occurred while processing the request.",
            500);
}
