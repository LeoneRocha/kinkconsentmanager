using System.Globalization;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Security;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.ValueObjects;
using SmartCoreHub.Core.SDK.Infrastructure.Helpers.Security;

namespace KinkConsentManager.Core.Service.Services;

/// <summary>
/// Fluxos de ativação de conta por e-mail e recuperação de senha por senha temporária.
/// </summary>
public sealed partial class AuthenticationService
{
    private const int DefaultActivationLinkHours = 24;
    private const int DefaultTemporaryPasswordMinutes = 30;
    private const int DefaultTemporaryPasswordLength = 16;
    private const int BadRequestStatusCode = 400;

    /// <inheritdoc />
    public async Task<ServiceResponse<bool>> ActivateAccountAsync(
        ActivateAccountRequestDto request,
        CancellationToken cancellationToken = default)
    {
        try
        {
            ArgumentNullException.ThrowIfNull(request);

            var validationResult = await _accountValidation.ActivateValidator.ValidateAsync(request, cancellationToken);
            if (!validationResult.IsValid)
            {
                return await BuildValidationErrorResponseAsync<bool>(validationResult.Errors, cancellationToken);
            }

            var tokenHash = _account.ActivationTokenGenerator.ComputeHash(request.Token.Trim());
            var user = _identityProtection.HydrateLogin(
                await _userKinkRepository.GetByActivationTokenHashAsync(tokenHash, cancellationToken));
            if (user is null)
            {
                return BuildActivationTokenFailure(
                    AuthenticationMessageKeys.ActivationTokenInvalid,
                    "The activation link is invalid.");
            }

            var utcNow = DateTime.UtcNow;
            if (user.IsActive)
            {
                // Conta já ativa: apenas descarta o token residual e responde de forma idempotente.
                ClearActivationToken(user);
                await _userKinkRepository.UpdateAsync(user, cancellationToken);
                return BuildActivatedResponse();
            }

            if (user.ActivationTokenExpiresAtUtc is null || user.ActivationTokenExpiresAtUtc <= utcNow)
            {
                return BuildActivationTokenFailure(
                    AuthenticationMessageKeys.ActivationTokenExpired,
                    "The activation link has expired. Request a new one.");
            }

            user.Activate();
            ClearActivationToken(user);
            await _userKinkRepository.UpdateAsync(user, cancellationToken);
            if (_authIdentityCache is not null)
            {
                await _authIdentityCache.InvalidateUserAsync(
                    user.LoginBlindIndex,
                    [user.EmailHashPeppered, user.EmailHash],
                    cancellationToken: CancellationToken.None);
            }

            _logger.LogInfo("UserKink account activated for ID {UserKinkId}.", user.Id);

            return BuildActivatedResponse();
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
            _logger.LogError(ex, "Error activating UserKink account.");
            return BuildUnexpectedErrorResponse<bool>();
        }
    }

    /// <inheritdoc />
    public async Task<ServiceResponse<bool>> ResendActivationAsync(
        ResendActivationRequestDto request,
        CancellationToken cancellationToken = default)
    {
        try
        {
            ArgumentNullException.ThrowIfNull(request);

            var validationResult = await _accountValidation.ResendActivationValidator.ValidateAsync(request, cancellationToken);
            if (!validationResult.IsValid)
            {
                return await BuildValidationErrorResponseAsync<bool>(validationResult.Errors, cancellationToken);
            }

            var plainEmail = request.Email.Trim();
            var user = await FindUserByEmailAsync(new Email(plainEmail), cancellationToken);
            if (user is not null && !user.IsActive)
            {
                await IssueAndDispatchActivationAsync(user, plainEmail, cancellationToken);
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
            // Resposta pública permanece genérica mesmo diante de falha interna (RN-AE-06).
            _logger.LogError(ex, "Error resending activation e-mail.");
        }

        return BuildGenericAcceptedResponse(
            AuthenticationMessageKeys.ActivationResendAccepted,
            "If the account is pending activation, a new activation link will be sent.");
    }

    /// <inheritdoc />
    public async Task<ServiceResponse<bool>> ForgotPasswordAsync(
        ForgotPasswordRequestDto request,
        CancellationToken cancellationToken = default)
    {
        try
        {
            ArgumentNullException.ThrowIfNull(request);

            var validationResult = await _accountValidation.ForgotPasswordValidator.ValidateAsync(request, cancellationToken);
            if (!validationResult.IsValid)
            {
                return await BuildValidationErrorResponseAsync<bool>(validationResult.Errors, cancellationToken);
            }

            var plainEmail = request.Email.Trim();
            var user = await FindUserByEmailAsync(new Email(plainEmail), cancellationToken);
            if (user is not null && user.IsActive)
            {
                await IssueAndDispatchTemporaryPasswordAsync(user, plainEmail, cancellationToken);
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
            // Anti-enumeração: falhas internas não alteram a resposta pública (RN-AE-09).
            _logger.LogError(ex, "Error processing password recovery request.");
        }

        return BuildGenericAcceptedResponse(
            AuthenticationMessageKeys.PasswordRecoveryAccepted,
            "If the e-mail belongs to an active account, a temporary password will be sent.");
    }

    /// <inheritdoc />
    public async Task<ServiceResponse<bool>> ResetPasswordWithTemporaryAsync(
        ResetPasswordWithTemporaryRequestDto request,
        string? remoteIp = null,
        CancellationToken cancellationToken = default)
    {
        try
        {
            ArgumentNullException.ThrowIfNull(request);

            var validationResult = await _accountValidation.ResetPasswordValidator.ValidateAsync(request, cancellationToken);
            if (!validationResult.IsValid)
            {
                return await BuildValidationErrorResponseAsync<bool>(validationResult.Errors, cancellationToken);
            }

            var plainEmail = request.Email.Trim();
            var user = await FindUserByEmailAsync(new Email(plainEmail), cancellationToken);
            if (user is null || !user.IsActive || string.IsNullOrEmpty(user.TemporaryPasswordHash))
            {
                return BuildTemporaryPasswordInvalidResponse();
            }

            var utcNow = DateTime.UtcNow;
            if (user.TemporaryPasswordExpiresAtUtc is null || user.TemporaryPasswordExpiresAtUtc <= utcNow)
            {
                return BuildLocalizedFailResponse<bool>(
                    AuthenticationMessageKeys.TemporaryPasswordExpired,
                    "The temporary password has expired. Request a new one.",
                    BadRequestStatusCode);
            }

            if (!VerifyPassword(request.TemporaryPassword, user.TemporaryPasswordHash))
            {
                return BuildTemporaryPasswordInvalidResponse();
            }

            user.PasswordHash = PasswordHasherFactory.GetHasher(PasswordAlgorithm.Bcrypt).HashPassword(request.NewPassword);
            user.TemporaryPasswordHash = null;
            user.TemporaryPasswordExpiresAtUtc = null;
            _identityProtection.ApplyEmailPepper(user, new Email(plainEmail));
            user.UpdateTimestamp();

            await _userKinkRepository.UpdateAsync(user, cancellationToken);
            await _refreshTokenRepository.RevokeAllActiveByUserKinkIdAsync(user.Id, utcNow, cancellationToken);
            if (_authIdentityCache is not null)
            {
                await _authIdentityCache.InvalidateUserAsync(
                    user.LoginBlindIndex,
                    [user.EmailHashPeppered, user.EmailHash],
                    cancellationToken: CancellationToken.None);
            }
            await DispatchPasswordChangedConfirmationEmailAsync(
                plainEmail,
                user.Login,
                utcNow,
                remoteIp,
                user.Id,
                cancellationToken);

            _logger.LogInfo("Password reset completed for UserKinkId {UserKinkId}. All sessions revoked.", user.Id);

            return ServiceResponse<bool>.Ok(
                true,
                _validationMessages.GetMessage(
                    AuthenticationMessageKeys.PasswordResetSuccessful,
                    "Password changed successfully. Sign in with your new password."),
                AuthenticationMessageKeys.PasswordResetSuccessful);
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
            _logger.LogError(ex, "Error resetting password with temporary password.");
            return BuildUnexpectedErrorResponse<bool>();
        }
    }

    private async Task<ServiceResponse<UserKinkDto>?> TryHandlePendingActivationConflictAsync(
        RegisterUserKinkRequestDto request,
        Email email,
        CancellationToken cancellationToken)
    {
        var byEmail = await FindUserByEmailAsync(email, cancellationToken);
        var byLogin = await FindUserByLoginAsync(request.Login.Trim(), cancellationToken);

        UserKink? pending = null;
        if (byEmail is { IsActive: false })
        {
            pending = byEmail;
        }
        else if (byLogin is { IsActive: false })
        {
            pending = byLogin;
        }

        if (pending is null)
        {
            return null;
        }

        // Quem informa o e-mail correto da conta pendente recebe um novo link (RN-AE-07).
        if (byEmail is not null && byEmail.Id == pending.Id)
        {
            await IssueAndDispatchActivationAsync(pending, request.Email.Trim(), cancellationToken);
        }

        _logger.LogWarning("Registration blocked: matching account is pending activation (UserKinkId {UserKinkId}).", pending.Id);

        return BuildLocalizedFailResponse<UserKinkDto>(
            AuthenticationMessageKeys.AccountPendingActivation,
            "This account has not been activated yet. Check your e-mail or request a new activation link.",
            409);
    }

    private async Task ResendActivationOnPendingLoginAsync(
        UserKink user,
        string loginOrEmail,
        CancellationToken cancellationToken)
    {
        var candidate = loginOrEmail.Trim();
        if (!candidate.Contains('@'))
        {
            // Sem e-mail em claro não há destinatário: o frontend coleta o e-mail para o reenvio.
            return;
        }

        try
        {
            var email = new Email(candidate);

            var needsNewToken = string.IsNullOrEmpty(user.ActivationTokenHash)
                || user.ActivationTokenExpiresAtUtc is null
                || user.ActivationTokenExpiresAtUtc <= DateTime.UtcNow;

            if (needsNewToken)
            {
                await IssueAndDispatchActivationAsync(user, candidate, cancellationToken);
            }
            else if (_identityProtection.ApplyEmailPepper(user, email))
            {
                user.UpdateTimestamp();
                await _userKinkRepository.UpdateAsync(user, cancellationToken);
            }
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error re-sending activation e-mail after blocked login.");
        }
    }

    private async Task IssueAndDispatchActivationAsync(
        UserKink user,
        string plainEmail,
        CancellationToken cancellationToken)
    {
        var rawToken = ApplyNewActivationToken(user);
        _identityProtection.ApplyEmailPepper(user, new Email(plainEmail));
        await _userKinkRepository.UpdateAsync(user, cancellationToken);
        await DispatchActivationEmailAsync(plainEmail, user.Login, rawToken, cancellationToken);
    }

    private async Task IssueAndDispatchTemporaryPasswordAsync(
        UserKink user,
        string plainEmail,
        CancellationToken cancellationToken)
    {
        var recovery = _account.RecoveryOptions;
        var minutes = recovery.TemporaryPasswordExpirationMinutes > 0
            ? recovery.TemporaryPasswordExpirationMinutes
            : DefaultTemporaryPasswordMinutes;
        var length = recovery.TemporaryPasswordLength > 0
            ? recovery.TemporaryPasswordLength
            : DefaultTemporaryPasswordLength;

        var temporaryPassword = _account.TemporaryPasswordGenerator.Generate(length);

        // A senha definitiva (PasswordHash) permanece intacta até o reset confirmado (RN-AE-10/11).
        user.TemporaryPasswordHash = PasswordHasherFactory.GetHasher(PasswordAlgorithm.Bcrypt).HashPassword(temporaryPassword);
        user.TemporaryPasswordExpiresAtUtc = DateTime.UtcNow.AddMinutes(minutes);
        _identityProtection.ApplyEmailPepper(user, new Email(plainEmail));
        user.UpdateTimestamp();
        await _userKinkRepository.UpdateAsync(user, cancellationToken);

        var result = await _account.EmailDispatch.SendTemporaryPasswordAsync(
            plainEmail,
            user.Login,
            temporaryPassword,
            CurrentCultureCode(),
            cancellationToken);

        if (!result.Success)
        {
            _logger.LogWarning("Temporary password e-mail could not be queued for UserKinkId {UserKinkId}.", user.Id);
        }
    }

    private string ApplyNewActivationToken(UserKink user)
    {
        var hours = _account.ActivationOptions.LinkExpirationHours > 0
            ? _account.ActivationOptions.LinkExpirationHours
            : DefaultActivationLinkHours;

        var (rawToken, tokenHash) = _account.ActivationTokenGenerator.Generate();
        user.ActivationTokenHash = tokenHash;
        user.ActivationTokenExpiresAtUtc = DateTime.UtcNow.AddHours(hours);
        user.UpdateTimestamp();
        return rawToken;
    }

    private static void ClearActivationToken(UserKink user)
    {
        user.ActivationTokenHash = null;
        user.ActivationTokenExpiresAtUtc = null;
        user.UpdateTimestamp();
    }

    private async Task DispatchActivationEmailAsync(
        string plainEmail,
        string login,
        string rawToken,
        CancellationToken cancellationToken)
    {
        var result = await _account.EmailDispatch.SendActivationAsync(
            plainEmail,
            login,
            rawToken,
            CurrentCultureCode(),
            cancellationToken);

        if (!result.Success)
        {
            _logger.LogWarning(
                "Activation e-mail could not be queued. MessageKey {MessageKey}.",
                AuthenticationMessageKeys.ActivationEmailDispatchFailed);
        }
    }

    private async Task DispatchPasswordChangedConfirmationEmailAsync(
        string plainEmail,
        string login,
        DateTime changedAtUtc,
        string? remoteIp,
        long userKinkId,
        CancellationToken cancellationToken)
    {
        try
        {
            var result = await _account.EmailDispatch.SendPasswordChangedConfirmationAsync(
                plainEmail,
                login,
                changedAtUtc,
                remoteIp,
                CurrentCultureCode(),
                cancellationToken);

            if (!result.Success)
            {
                _logger.LogWarning(
                    "Password changed confirmation e-mail could not be queued for UserKinkId {UserKinkId}.",
                    userKinkId);
            }
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (Exception ex)
        {
            _logger.LogError(
                ex,
                "Error dispatching password changed confirmation e-mail for UserKinkId {UserKinkId}.",
                userKinkId);
        }
    }

    private static string CurrentCultureCode() => CultureInfo.CurrentUICulture.Name;

    private ServiceResponse<bool> BuildActivatedResponse() =>
        ServiceResponse<bool>.Ok(
            true,
            _validationMessages.GetMessage(
                AuthenticationMessageKeys.AccountActivated,
                "Account activated successfully. You can now sign in."),
            AuthenticationMessageKeys.AccountActivated);

    private ServiceResponse<bool> BuildGenericAcceptedResponse(string messageKey, string fallbackMessage) =>
        ServiceResponse<bool>.Ok(
            true,
            _validationMessages.GetMessage(messageKey, fallbackMessage),
            messageKey);

    private ServiceResponse<bool> BuildActivationTokenFailure(string messageKey, string fallbackMessage) =>
        BuildLocalizedFailResponse<bool>(messageKey, fallbackMessage, BadRequestStatusCode);

    private ServiceResponse<bool> BuildTemporaryPasswordInvalidResponse() =>
        BuildLocalizedFailResponse<bool>(
            AuthenticationMessageKeys.TemporaryPasswordInvalid,
            "The temporary password is invalid.",
            BadRequestStatusCode);
}
