using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Validators.Extensions;

namespace KinkConsentManager.Core.Domain.Validators.Authentication;

/// <summary>
/// Validador do contrato de troca de senha com senha temporária (<see cref="ResetPasswordWithTemporaryRequestDto"/>).
/// </summary>
public sealed class ResetPasswordWithTemporaryRequestValidator : AbstractValidator<ResetPasswordWithTemporaryRequestDto>
{
    /// <summary>Inicializa as regras de validação com política de senha forte e confirmação.</summary>
    /// <param name="passwordValidator">Validador centralizado de senha forte.</param>
    /// <param name="messages">Serviço centralizado de localização.</param>
    public ResetPasswordWithTemporaryRequestValidator(
        IValidator<string> passwordValidator,
        IValidationMessageService messages)
    {
        ArgumentNullException.ThrowIfNull(passwordValidator);
        ArgumentNullException.ThrowIfNull(messages);

        RuleFor(x => x.Email)
            .NotEmpty()
                .WithMessage(_ => messages.GetMessage(ValidationMessageKeys.RequiredField, "{PropertyName} is required.", "Email"))
                .WithErrorCode("KinkConsentManager.Domain.ResetPasswordValidator.EmailRequired")
                .WithMessageKey(ValidationMessageKeys.RequiredField)
            .EmailAddress()
                .WithMessage(_ => messages.GetMessage(ValidationMessageKeys.InvalidEmail, "{PropertyName} is not a valid email address.", "Email"))
                .WithErrorCode("KinkConsentManager.Domain.ResetPasswordValidator.EmailInvalid")
                .WithMessageKey(ValidationMessageKeys.InvalidEmail)
            .MaximumLength(191)
                .WithMessage(_ => messages.GetMessage(ValidationMessageKeys.MaximumLength, "{PropertyName} must not exceed {MaxLength} characters.", "Email", 191))
                .WithErrorCode("KinkConsentManager.Domain.ResetPasswordValidator.EmailMax")
                .WithMessageKey(ValidationMessageKeys.MaximumLength);

        RuleFor(x => x.TemporaryPassword)
            .NotEmpty()
                .WithMessage(_ => messages.GetMessage(ValidationMessageKeys.RequiredField, "{PropertyName} is required.", "TemporaryPassword"))
                .WithErrorCode("KinkConsentManager.Domain.ResetPasswordValidator.TemporaryPasswordRequired")
                .WithMessageKey(ValidationMessageKeys.RequiredField)
            .MaximumLength(100)
                .WithMessage(_ => messages.GetMessage(ValidationMessageKeys.MaximumLength, "{PropertyName} must not exceed {MaxLength} characters.", "TemporaryPassword", 100))
                .WithErrorCode("KinkConsentManager.Domain.ResetPasswordValidator.TemporaryPasswordMax")
                .WithMessageKey(ValidationMessageKeys.MaximumLength);

        RuleFor(x => x.NewPassword).SetValidator(passwordValidator);

        RuleFor(x => x.ConfirmPassword)
            .Equal(x => x.NewPassword)
                .WithMessage(_ => messages.GetMessage(ValidationMessageKeys.PasswordsDoNotMatch, "The passwords do not match."))
                .WithErrorCode("KinkConsentManager.Domain.ResetPasswordValidator.PasswordMatch")
                .WithMessageKey(ValidationMessageKeys.PasswordsDoNotMatch);
    }
}
