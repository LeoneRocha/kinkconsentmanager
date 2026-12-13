using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Account;
using KinkConsentManager.Core.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Validators.Extensions;

namespace KinkConsentManager.Core.Domain.Validators.Account;

/// <summary>
/// Validador do payload de aceite dos Termos de Uso (<see cref="AcceptTermsRequestDto"/>).
/// </summary>
public sealed class AcceptTermsRequestValidator : AbstractValidator<AcceptTermsRequestDto>
{
    /// <summary>Código de erro emitido quando o usuário não confirma o aceite dos Termos de Uso.</summary>
    public const string TermsRequiredErrorCode =
        "KinkConsentManager.Domain.AcceptTermsValidator.TermsRequired";

    /// <summary>Inicializa as regras de validação de aceite dos termos com mensagens localizadas.</summary>
    /// <param name="messages">Serviço centralizado de localização.</param>
    public AcceptTermsRequestValidator(IValidationMessageService messages)
    {
        ArgumentNullException.ThrowIfNull(messages);

        RuleFor(x => x.Accepted)
            .Equal(true)
                .WithMessage(_ => messages.GetMessage(
                    ValidationMessageKeys.TermsAcceptanceRequired,
                    "You must accept the Terms of Use to continue."))
                .WithErrorCode(TermsRequiredErrorCode)
                .WithMessageKey(ValidationMessageKeys.TermsAcceptanceRequired);

        RuleFor(x => x.ConsentVersion)
            .MaximumLength(32)
                .When(x => !string.IsNullOrWhiteSpace(x.ConsentVersion))
                .WithMessage(_ => messages.GetMessage(
                    ValidationMessageKeys.MaximumLength,
                    "{PropertyName} must not exceed {MaxLength} characters.",
                    "ConsentVersion",
                    32))
                .WithErrorCode("KinkConsentManager.Domain.AcceptTermsValidator.ConsentVersionMax")
                .WithMessageKey(ValidationMessageKeys.MaximumLength);
    }
}
