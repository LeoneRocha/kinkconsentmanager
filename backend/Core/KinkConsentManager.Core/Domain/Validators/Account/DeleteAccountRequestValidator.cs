using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Account;
using KinkConsentManager.Core.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Validators.Extensions;

namespace KinkConsentManager.Core.Domain.Validators.Account;

/// <summary>
/// Validador do contrato de exclusão definitiva da conta (<see cref="DeleteAccountRequestDto"/>).
/// </summary>
public sealed class DeleteAccountRequestValidator : AbstractValidator<DeleteAccountRequestDto>
{
    /// <summary>
    /// Inicializa as regras de validação de senha atual e confirmação literal <c>DELETE</c>.
    /// </summary>
    /// <param name="messages">Serviço centralizado de localização.</param>
    public DeleteAccountRequestValidator(IValidationMessageService messages)
    {
        ArgumentNullException.ThrowIfNull(messages);

        RuleFor(x => x.CurrentPassword)
            .NotEmpty()
                .WithMessage(_ => messages.GetMessage(
                    ValidationMessageKeys.RequiredField,
                    "{PropertyName} is required.",
                    "CurrentPassword"))
                .WithErrorCode("KinkConsentManager.Domain.DeleteAccountValidator.CurrentPasswordRequired")
                .WithMessageKey(ValidationMessageKeys.RequiredField)
            .MaximumLength(100)
                .WithMessage(_ => messages.GetMessage(
                    ValidationMessageKeys.MaximumLength,
                    "{PropertyName} must not exceed {MaxLength} characters.",
                    "CurrentPassword",
                    100))
                .WithErrorCode("KinkConsentManager.Domain.DeleteAccountValidator.CurrentPasswordMax")
                .WithMessageKey(ValidationMessageKeys.MaximumLength);

        RuleFor(x => x.Confirmation)
            .NotEmpty()
                .WithMessage(_ => messages.GetMessage(
                    ValidationMessageKeys.RequiredField,
                    "{PropertyName} is required.",
                    "Confirmation"))
                .WithErrorCode("KinkConsentManager.Domain.DeleteAccountValidator.ConfirmationRequired")
                .WithMessageKey(ValidationMessageKeys.RequiredField)
            .Must(c => string.Equals(c?.Trim(), "DELETE", StringComparison.Ordinal))
                .When(x => !string.IsNullOrWhiteSpace(x.Confirmation), ApplyConditionTo.CurrentValidator)
                .WithMessage(_ => messages.GetMessage(
                    AccountMessageKeys.DeleteConfirmationInvalid,
                    "Type DELETE to confirm permanent account deletion."))
                .WithErrorCode("KinkConsentManager.Domain.DeleteAccountValidator.ConfirmationInvalid")
                .WithMessageKey(AccountMessageKeys.DeleteConfirmationInvalid);
    }
}
