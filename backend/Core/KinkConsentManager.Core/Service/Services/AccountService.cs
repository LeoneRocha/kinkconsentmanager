using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Account;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Options;
using KinkConsentManager.Core.Service.Security;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;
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
    private const string AuthenticatedAccountNotFoundMessage = "Authenticated account was not found or is inactive.";

    /// <summary>Idade máxima do ID token externo aceito como reautenticação para exclusão.</summary>
    public static readonly TimeSpan ExternalReauthMaxAge = TimeSpan.FromMinutes(5);

    private readonly IUserKinkRepository _userKinkRepository;
    private readonly IUserKinkAcceptedTermRepository? _acceptedTermRepository;
    private readonly IExternalIdentityService _externalIdentityService;
    private readonly IUserKinkExternalLoginRepository _externalLoginRepository;
    private readonly IUserIdentityProtectionService _identityProtection;
    private readonly IUserKinkRefreshTokenRepository _refreshTokenRepository;
    private readonly ISharedChecklistCacheService _sharedChecklistCacheService;
    private readonly IAuthIdentityCacheService? _authIdentityCache;
    private readonly ISmartCoreHubMapper? _mapper;
    private readonly TermsOfUseOptions _termsOptions;
    private readonly ITermsDocumentService? _termsDocuments;
    private readonly IValidator<ChangePasswordRequestDto> _changePasswordValidator;
    private readonly IValidator<DeleteAccountRequestDto> _deleteAccountValidator;
    private readonly IValidator<AcceptTermsRequestDto>? _acceptTermsValidator;
    private readonly IValidationMessageService _validationMessages;
    private readonly IErrorGetLocalizationService _errorLocalizationService;
    private readonly IAppLogger _logger;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="AccountService"/>.
    /// </summary>
    /// <param name="persistence">Dependências de repositório e cache.</param>
    /// <param name="validation">Dependências de validação e localização.</param>
    /// <param name="externalIdentity">Dependências de reautenticação por identidade externa.</param>
    /// <param name="logger">Logger transversal da aplicação.</param>
    public AccountService(
        AccountPersistenceDependencies persistence,
        AccountValidationDependencies validation,
        AccountExternalIdentityDependencies externalIdentity,
        IAppLogger logger)
    {
        ArgumentNullException.ThrowIfNull(persistence);
        ArgumentNullException.ThrowIfNull(validation);
        ArgumentNullException.ThrowIfNull(externalIdentity);

        _externalIdentityService = externalIdentity.ExternalIdentityService;
        _externalLoginRepository = externalIdentity.ExternalLoginRepository;
        _identityProtection = externalIdentity.IdentityProtection;

        _userKinkRepository = persistence.UserKinkRepository;
        _acceptedTermRepository = persistence.Terms.AcceptedTermRepository;
        _refreshTokenRepository = persistence.RefreshTokenRepository;
        _sharedChecklistCacheService = persistence.SharedChecklistCacheService;
        _authIdentityCache = persistence.AuthIdentityCache;
        _mapper = persistence.Mapper;
        _termsOptions = persistence.Terms.TermsOptions;
        _termsDocuments = persistence.Terms.TermsDocuments;
        _changePasswordValidator = validation.ChangePasswordValidator;
        _deleteAccountValidator = validation.DeleteAccountValidator;
        _acceptTermsValidator = validation.AcceptTermsValidator;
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
                    AuthenticatedAccountNotFoundMessage,
                    404);
            }

            if (!user.HasPassword)
            {
                return BuildLocalizedFailResponse(
                    AccountMessageKeys.PasswordNotSet,
                    "Your account does not have a password. It was created with an external provider.",
                    422);
            }

            if (!VerifyPassword(request.CurrentPassword, user.PasswordHash!))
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
            if (_authIdentityCache is not null)
            {
                await _authIdentityCache.InvalidateUserAsync(
                    user.LoginBlindIndex,
                    [user.EmailHashPeppered, user.EmailHash],
                    cancellationToken: CancellationToken.None);
            }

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
                    AuthenticatedAccountNotFoundMessage,
                    404);
            }

            var reauthFailure = await VerifyDeleteCredentialAsync(user, request, cancellationToken);
            if (reauthFailure is not null)
            {
                return reauthFailure;
            }

            IReadOnlyList<UserKinkExternalLogin>? externalLinksBeforeDelete = null;
            if (_authIdentityCache is not null)
            {
                externalLinksBeforeDelete = await _externalLoginRepository.ListByUserAsync(user.Id, cancellationToken);
            }

            var shareTokens = await _userKinkRepository.HardDeleteWithCascadeAsync(user.Id, cancellationToken);
            foreach (var token in shareTokens.Where(t => t != Guid.Empty).Distinct())
            {
                try
                {
                    await _sharedChecklistCacheService.InvalidateAsync(token, CancellationToken.None);
                }
                catch (Exception ex)
                {
                    _logger.LogError(
                        "Failed to invalidate share cache after account deletion for UserKinkId {UserKinkId} ({ExceptionType}).",
                        user.Id,
                        ex.GetType().Name);
                }
            }

            if (_authIdentityCache is not null)
            {
                var externalKeys = externalLinksBeforeDelete?
                    .Select(l => (l.Provider, l.ProviderSubjectHash));
                await _authIdentityCache.InvalidateUserAsync(
                    user.LoginBlindIndex,
                    [user.EmailHashPeppered, user.EmailHash],
                    externalKeys,
                    CancellationToken.None);
            }

            _logger.LogInfo(
                "LGPD hard delete completed for UserKinkId {UserKinkId}. Invalidated {ShareCount} share cache entries.",
                user.Id,
                shareTokens.Count);

            return ServiceResponse<bool>.Ok(
                true,
                _validationMessages.GetMessage(
                    AccountMessageKeys.Deleted,
                    "Your account, profile, checklists, and links have been deleted. The record of your acceptance of the Terms is kept as proof."),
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

    /// <inheritdoc />
    public async Task<ServiceResponse<UserKinkDto>> AcceptTermsAsync(
        long userKinkId,
        AcceptTermsRequestDto request,
        string? remoteIp = null,
        CancellationToken cancellationToken = default)
    {
        try
        {
            ArgumentNullException.ThrowIfNull(request);

            if (_acceptedTermRepository is null || _mapper is null || _acceptTermsValidator is null)
            {
                throw new InvalidOperationException("Terms acceptance dependencies are not configured.");
            }

            var validationResult = await _acceptTermsValidator.ValidateAsync(request, cancellationToken);
            if (!validationResult.IsValid)
            {
                return await BuildValidationErrorResponseAsync<UserKinkDto>(
                    validationResult.Errors,
                    AccountMessageKeys.TermsAcceptFailed,
                    "Unable to record your acceptance of the Terms of Use.",
                    cancellationToken);
            }

            var user = await _userKinkRepository.GetByIdWithExternalLoginsAsync(userKinkId, cancellationToken);
            if (user is null || !user.IsActive)
            {
                return BuildLocalizedFailResponse<UserKinkDto>(
                    AccountMessageKeys.UserNotFound,
                    AuthenticatedAccountNotFoundMessage,
                    404);
            }

            _identityProtection.HydrateLogin(user);
            var loginSnapshot = string.IsNullOrWhiteSpace(user.Login) ? null : user.Login.Trim();

            var targetVersion = TermsConsentHelper.ResolveVersion(request.ConsentVersion, _termsOptions);
            // Versão ausente: o cliente não declarou qual texto exibiu, então idioma, hash e data ficam nulos.
            var evidence = _termsDocuments is null || string.IsNullOrWhiteSpace(request.ConsentVersion)
                ? null
                : await _termsDocuments.ResolveEvidenceAsync(targetVersion, request.TermsLanguage, cancellationToken);

            var acceptedTerm = new UserKinkAcceptedTerm
            {
                UserKinkId = user.Id,
                ConsentType = TermsConsentType.TermsOfUse,
                ConsentVersion = targetVersion,
                Accepted = true,
                AcceptedAtUtc = DateTime.UtcNow,
                AcceptedIp = TermsConsentHelper.TruncateIp(remoteIp),
                Source = TermsAcceptanceSourceType.ExternalLoginPrompt,
                LoginSnapshot = loginSnapshot
            };
            TermsConsentHelper.ApplyEvidence(acceptedTerm, evidence);

            // Um único SaveChanges: aceite anterior de outra versão vai para o arquivo e o novo é gravado; repetir não altera nada.
            var persistedTerm = await _acceptedTermRepository.RecordAcceptanceAsync(acceptedTerm, cancellationToken);
            if (persistedTerm is null)
            {
                return BuildLocalizedFailResponse<UserKinkDto>(
                    AccountMessageKeys.UserNotFound,
                    AuthenticatedAccountNotFoundMessage,
                    404);
            }

            user.AcceptedTerm = persistedTerm;

            var dto = TermsConsentHelper.MapWithCurrentTerms(_mapper, user, _termsOptions);

            // O repositório devolve a linha já gravada quando a mesma versão (ou posterior) existia: nada novo foi escrito.
            var wasWritten = persistedTerm.ConsentVersion == acceptedTerm.ConsentVersion &&
                             persistedTerm.AcceptedAtUtc == acceptedTerm.AcceptedAtUtc;
            if (wasWritten)
            {
                _logger.LogInfo(
                    "Terms of Use acceptance recorded for UserKinkId {UserKinkId} (Version {Version}).",
                    user.Id,
                    targetVersion);
            }

            return ServiceResponse<UserKinkDto>.Ok(
                dto,
                _validationMessages.GetMessage(
                    AccountMessageKeys.TermsAccepted,
                    "Terms of Use accepted successfully."),
                AccountMessageKeys.TermsAccepted);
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
            _logger.LogError(ex, "Error recording Terms of Use acceptance for UserKinkId {UserKinkId}.", userKinkId);
            return BuildLocalizedFailResponse<UserKinkDto>(
                ValidationMessageKeys.Failed,
                "An unexpected error occurred while processing the request.",
                500);
        }
    }

    private async Task<ServiceResponse<bool>?> VerifyDeleteCredentialAsync(
        UserKink user,
        DeleteAccountRequestDto request,
        CancellationToken cancellationToken)
    {
        var usesPassword = !string.IsNullOrEmpty(request.CurrentPassword);

        if (user.HasPassword)
        {
            if (!usesPassword)
            {
                return BuildDeleteRequiresCredentialResponse();
            }

            return VerifyPassword(request.CurrentPassword!, user.PasswordHash!)
                ? null
                : BuildUnauthorizedResponse(AccountMessageKeys.CurrentPasswordInvalid, "The current password is incorrect.");
        }

        if (usesPassword
            || request.ExternalProvider is not { } provider
            || provider == ExternalIdentityProvider.None
            || string.IsNullOrWhiteSpace(request.ExternalIdToken))
        {
            return BuildDeleteRequiresCredentialResponse();
        }

        var validation = await _externalIdentityService.ValidateAsync(provider, request.ExternalIdToken, cancellationToken);
        if (!validation.Succeeded || validation.Principal is null)
        {
            var mapped = ExternalIdentityFailureMapping.Map(validation.FailureReason);
            return mapped.StatusCode == 401
                ? BuildUnauthorizedResponse(mapped.MessageKey, mapped.FallbackMessage)
                : BuildLocalizedFailResponse(mapped.MessageKey, mapped.FallbackMessage, mapped.StatusCode);
        }

        var link = await _externalLoginRepository.GetByUserAndProviderAsync(user.Id, provider, cancellationToken);
        if (link is null || !_identityProtection.ExternalSubjectMatches(link, validation.Principal.Subject))
        {
            return BuildUnauthorizedResponse(
                AuthenticationMessageKeys.ExternalReauthMismatch,
                "Please sign in with the external account linked to this profile.");
        }

        var reauthAge = DateTimeOffset.UtcNow - validation.Principal.IssuedAtUtc;
        if (validation.Principal.IssuedAtUtc == default
            || reauthAge > ExternalReauthMaxAge
            || reauthAge < -TimeSpan.FromMinutes(2))
        {
            return BuildUnauthorizedResponse(
                AuthenticationMessageKeys.ExternalReauthExpired,
                "Your confirmation sign-in is too old. Please sign in with the provider again.");
        }

        return null;
    }

    private ServiceResponse<bool> BuildDeleteRequiresCredentialResponse() =>
        BuildLocalizedFailResponse(
            AccountMessageKeys.DeleteRequiresCredential,
            "Confirm with your current password or by signing in with your linked provider.",
            422);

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

    private Task<ServiceResponse<bool>> BuildValidationErrorResponseAsync(
        IEnumerable<FluentValidation.Results.ValidationFailure> failures,
        string messageKey,
        string fallbackMessage,
        CancellationToken cancellationToken) =>
        BuildValidationErrorResponseAsync<bool>(failures, messageKey, fallbackMessage, cancellationToken);

    private async Task<ServiceResponse<T>> BuildValidationErrorResponseAsync<T>(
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
        var response = ServiceResponse<T>.Error(errors, message, messageKey);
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
        int statusCode) =>
        BuildLocalizedFailResponse<bool>(messageKey, fallbackMessage, statusCode);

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

    private ServiceResponse<bool> BuildUnexpectedErrorResponse() =>
        BuildLocalizedFailResponse(
            ValidationMessageKeys.Failed,
            "An unexpected error occurred while processing the request.",
            500);
}
