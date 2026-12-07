using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Account;
using KinkConsentManager.Core.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;
using KinkConsentManager.Core.Domain.Validators.Extensions;

namespace KinkConsentManager.Core.Domain.Validators.Account;

/// <summary>
/// Validador do contrato de exclusão definitiva da conta (<see cref="DeleteAccountRequestDto"/>).
/// </summary>
public sealed class DeleteAccountRequestValidator : AbstractValidator<DeleteAccountRequestDto>
{
    /// <summary>Tamanho máximo aceito do ID token externo.</summary>
    public const int ExternalIdTokenMaxLength = 4096;

    /// <summary>
    /// Inicializa as regras de validação de senha atual e confirmação literal <c>DELETE</c>.
    /// </summary>
    /// <param name="messages">Serviço centralizado de localização.</param>
    public DeleteAccountRequestValidator(IValidationMessageService messages)
    {
        ArgumentNullException.ThrowIfNull(messages);

        // Modo senha (padrão): exigido quando nenhum provedor externo é informado.
        RuleFor(x => x.CurrentPassword)
            .NotEmpty()
                .When(x => x.ExternalProvider is null, ApplyConditionTo.CurrentValidator)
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

        RuleFor(x => x.ExternalIdToken)
            .Empty()
                .When(x => x.ExternalProvider is null, ApplyConditionTo.CurrentValidator)
                .WithMessage(_ => messages.GetMessage(
                    AccountMessageKeys.DeleteRequiresCredential,
                    "Confirm with your current password or by signing in with your linked provider."))
                .WithErrorCode("KinkConsentManager.Domain.DeleteAccountValidator.CredentialModeInvalid")
                .WithMessageKey(AccountMessageKeys.DeleteRequiresCredential);

        // Modo provedor externo: exatamente um modo (senha xor provedor + token).
        When(x => x.ExternalProvider is not null, () =>
        {
            RuleFor(x => x)
                .Must(x => string.IsNullOrEmpty(x.CurrentPassword)
                    && x.ExternalProvider != ExternalIdentityProvider.None
                    && Enum.IsDefined(x.ExternalProvider!.Value))
                    .WithName("ExternalProvider")
                    .WithMessage(_ => messages.GetMessage(
                        AccountMessageKeys.DeleteRequiresCredential,
                        "Confirm with your current password or by signing in with your linked provider."))
                    .WithErrorCode("KinkConsentManager.Domain.DeleteAccountValidator.CredentialModeInvalid")
                    .WithMessageKey(AccountMessageKeys.DeleteRequiresCredential);

            RuleFor(x => x.ExternalIdToken)
                .NotEmpty()
                    .WithMessage(_ => messages.GetMessage(
                        ValidationMessageKeys.RequiredField,
                        "{PropertyName} is required.",
                        "ExternalIdToken"))
                    .WithErrorCode("KinkConsentManager.Domain.DeleteAccountValidator.ExternalIdTokenRequired")
                    .WithMessageKey(ValidationMessageKeys.RequiredField)
                .MaximumLength(ExternalIdTokenMaxLength)
                    .WithMessage(_ => messages.GetMessage(
                        ValidationMessageKeys.MaximumLength,
                        "{PropertyName} must not exceed {MaxLength} characters.",
                        "ExternalIdToken",
                        ExternalIdTokenMaxLength))
                    .WithErrorCode("KinkConsentManager.Domain.DeleteAccountValidator.ExternalIdTokenMax")
                    .WithMessageKey(ValidationMessageKeys.MaximumLength);
        });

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
