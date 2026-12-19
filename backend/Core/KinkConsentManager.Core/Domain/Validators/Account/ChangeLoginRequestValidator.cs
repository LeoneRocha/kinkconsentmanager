using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Account;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Validators.Extensions;

namespace KinkConsentManager.Core.Domain.Validators.Account;

/// <summary>
/// Validador do contrato de troca de login (<see cref="ChangeLoginRequestDto"/>), com as mesmas regras de formato do cadastro.
/// A unicidade é verificada no serviço (excluindo o próprio usuário).
/// </summary>
public sealed class ChangeLoginRequestValidator : AbstractValidator<ChangeLoginRequestDto>
{
    /// <summary>Inicializa as regras de formato do login.</summary>
    /// <param name="messages">Serviço centralizado de localização.</param>
    public ChangeLoginRequestValidator(IValidationMessageService messages)
    {
        ArgumentNullException.ThrowIfNull(messages);

        RuleFor(x => x.Login)
            .NotEmpty()
                .WithMessage(_ => messages.GetMessage(ValidationMessageKeys.RequiredField, "{PropertyName} is required.", "Login"))
                .WithErrorCode("KinkConsentManager.Domain.ChangeLoginValidator.LoginRequired")
                .WithMessageKey(ValidationMessageKeys.RequiredField)
            .Must(login => login.Trim().Length >= 3)
                .When(x => !string.IsNullOrWhiteSpace(x.Login), ApplyConditionTo.CurrentValidator)
                .WithMessage(_ => messages.GetMessage(ValidationMessageKeys.MinimumLength, "{PropertyName} must be at least {MinLength} characters.", "Login", 3))
                .WithErrorCode("KinkConsentManager.Domain.ChangeLoginValidator.LoginMin")
                .WithMessageKey(ValidationMessageKeys.MinimumLength)
            .Must(login => login.Trim().Length <= 50)
                .When(x => !string.IsNullOrWhiteSpace(x.Login), ApplyConditionTo.CurrentValidator)
                .WithMessage(_ => messages.GetMessage(ValidationMessageKeys.MaximumLength, "{PropertyName} must not exceed {MaxLength} characters.", "Login", 50))
                .WithErrorCode("KinkConsentManager.Domain.ChangeLoginValidator.LoginMax")
                .WithMessageKey(ValidationMessageKeys.MaximumLength)
            .Must(login => System.Text.RegularExpressions.Regex.IsMatch(
                    login.Trim(),
                    "^[a-zA-Z0-9._-]+$",
                    System.Text.RegularExpressions.RegexOptions.None,
                    TimeSpan.FromMilliseconds(100)))
                .When(x => !string.IsNullOrWhiteSpace(x.Login), ApplyConditionTo.CurrentValidator)
                .WithMessage(_ => messages.GetMessage(ValidationMessageKeys.LoginInvalidCharacters, "The username can only have letters, numbers, periods (.), hyphens (-), and underscores (_)."))
                .WithErrorCode("KinkConsentManager.Domain.ChangeLoginValidator.LoginChars")
                .WithMessageKey(ValidationMessageKeys.LoginInvalidCharacters);
    }
}
