using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Account;
using KinkConsentManager.Core.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Validators.Extensions;

namespace KinkConsentManager.Core.Domain.Validators.Account;

/// <summary>
/// Validador do contrato de alteração de senha autenticada (<see cref="ChangePasswordRequestDto"/>).
/// </summary>
public sealed class ChangePasswordRequestValidator : AbstractValidator<ChangePasswordRequestDto>
{
    /// <summary>
    /// Inicializa as regras de validação de senha atual, nova senha forte e confirmação.
    /// </summary>
    /// <param name="passwordValidator">Validador centralizado de política de senha forte.</param>
    /// <param name="messages">Serviço centralizado de localização.</param>
    public ChangePasswordRequestValidator(
        IValidator<string> passwordValidator,
        IValidationMessageService messages)
    {
        ArgumentNullException.ThrowIfNull(passwordValidator);
        ArgumentNullException.ThrowIfNull(messages);

        RuleFor(x => x.CurrentPassword)
            .NotEmpty()
                .WithMessage(_ => messages.GetMessage(
                    ValidationMessageKeys.RequiredField,
                    "{PropertyName} is required.",
                    "CurrentPassword"))
                .WithErrorCode("KinkConsentManager.Domain.ChangePasswordValidator.CurrentPasswordRequired")
                .WithMessageKey(ValidationMessageKeys.RequiredField)
            .MaximumLength(100)
                .WithMessage(_ => messages.GetMessage(
                    ValidationMessageKeys.MaximumLength,
                    "{PropertyName} must not exceed {MaxLength} characters.",
                    "CurrentPassword",
                    100))
                .WithErrorCode("KinkConsentManager.Domain.ChangePasswordValidator.CurrentPasswordMax")
                .WithMessageKey(ValidationMessageKeys.MaximumLength);

        RuleFor(x => x.NewPassword)
            .SetValidator(passwordValidator)
            .Must((dto, newPassword) => !string.Equals(newPassword, dto.CurrentPassword, StringComparison.Ordinal))
                .When(
                    x => !string.IsNullOrEmpty(x.CurrentPassword) && !string.IsNullOrEmpty(x.NewPassword),
                    ApplyConditionTo.CurrentValidator)
                .WithMessage(_ => messages.GetMessage(
                    AccountMessageKeys.NewPasswordMustDiffer,
                    "The new password must be different from your current password."))
                .WithErrorCode("KinkConsentManager.Domain.ChangePasswordValidator.NewPasswordMustDiffer")
                .WithMessageKey(AccountMessageKeys.NewPasswordMustDiffer);

        RuleFor(x => x.ConfirmPassword)
            .NotEmpty()
                .WithMessage(_ => messages.GetMessage(
                    ValidationMessageKeys.RequiredField,
                    "{PropertyName} is required.",
                    "ConfirmPassword"))
                .WithErrorCode("KinkConsentManager.Domain.ChangePasswordValidator.ConfirmPasswordRequired")
                .WithMessageKey(ValidationMessageKeys.RequiredField)
            .Equal(x => x.NewPassword)
                .WithMessage(_ => messages.GetMessage(
                    ValidationMessageKeys.PasswordsDoNotMatch,
                    "The passwords do not match."))
                .WithErrorCode("KinkConsentManager.Domain.ChangePasswordValidator.PasswordMatch")
                .WithMessageKey(ValidationMessageKeys.PasswordsDoNotMatch);
    }
}
