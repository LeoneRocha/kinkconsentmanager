using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Validators.Extensions;

namespace KinkConsentManager.Core.Domain.Validators.Authentication;

/// <summary>
/// Validador do contrato de ativação de conta (<see cref="ActivateAccountRequestDto"/>).
/// </summary>
public sealed class ActivateAccountRequestValidator : AbstractValidator<ActivateAccountRequestDto>
{
    /// <summary>Inicializa as regras de validação do token de ativação com localização centralizada.</summary>
    /// <param name="messages">Serviço centralizado de localização.</param>
    public ActivateAccountRequestValidator(IValidationMessageService messages)
    {
        ArgumentNullException.ThrowIfNull(messages);

        RuleFor(x => x.Token)
            .NotEmpty()
                .WithMessage(_ => messages.GetMessage(ValidationMessageKeys.RequiredField, "{PropertyName} is required.", "Token"))
                .WithErrorCode("KinkConsentManager.Domain.ActivateAccountValidator.TokenRequired")
                .WithMessageKey(ValidationMessageKeys.RequiredField)
            .MaximumLength(512)
                .WithMessage(_ => messages.GetMessage(AuthenticationMessageKeys.ActivationTokenInvalid, "The activation link is invalid."))
                .WithErrorCode("KinkConsentManager.Domain.ActivateAccountValidator.TokenMax")
                .WithMessageKey(AuthenticationMessageKeys.ActivationTokenInvalid);
    }
}
