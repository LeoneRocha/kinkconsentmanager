using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Account;
using KinkConsentManager.Core.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Validators.Extensions;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;

namespace KinkConsentManager.Core.Domain.Validators.Authentication;

/// <summary>
/// Validador do contrato de login por identidade externa (<see cref="ExternalLoginRequestDto"/>).
/// </summary>
public sealed class ExternalLoginRequestValidator : AbstractValidator<ExternalLoginRequestDto>
{
    /// <summary>Tamanho máximo aceito do ID token (verificação barata antes da validação criptográfica).</summary>
    public const int IdTokenMaxLength = 4096;

    /// <summary>Inicializa as regras do ID token.</summary>
    /// <param name="messages">Serviço centralizado de localização.</param>
    public ExternalLoginRequestValidator(IValidationMessageService messages)
    {
        ArgumentNullException.ThrowIfNull(messages);
        RuleFor(x => x.IdToken).ApplyIdTokenRules(messages, "ExternalLoginValidator");
    }
}

/// <summary>
/// Validador do contrato de vínculo de identidade externa (<see cref="LinkExternalLoginRequestDto"/>).
/// </summary>
public sealed class LinkExternalLoginRequestValidator : AbstractValidator<LinkExternalLoginRequestDto>
{
    /// <summary>Inicializa as regras do ID token.</summary>
    /// <param name="messages">Serviço centralizado de localização.</param>
    public LinkExternalLoginRequestValidator(IValidationMessageService messages)
    {
        ArgumentNullException.ThrowIfNull(messages);
        RuleFor(x => x.IdToken).ApplyIdTokenRules(messages, "LinkExternalLoginValidator");
    }
}

internal static class IdTokenRuleExtensions
{
    internal static void ApplyIdTokenRules<T>(
        this IRuleBuilderInitial<T, string> rule,
        IValidationMessageService messages,
        string validatorName)
    {
        rule
            .NotEmpty()
                .WithMessage(_ => messages.GetMessage(ValidationMessageKeys.RequiredField, "{PropertyName} is required.", "IdToken"))
                .WithErrorCode($"KinkConsentManager.Domain.{validatorName}.IdTokenRequired")
                .WithMessageKey(ValidationMessageKeys.RequiredField)
            .MaximumLength(ExternalLoginRequestValidator.IdTokenMaxLength)
                .WithMessage(_ => messages.GetMessage(
                    ValidationMessageKeys.MaximumLength,
                    "{PropertyName} must not exceed {MaxLength} characters.",
                    "IdToken",
                    ExternalLoginRequestValidator.IdTokenMaxLength))
                .WithErrorCode($"KinkConsentManager.Domain.{validatorName}.IdTokenMax")
                .WithMessageKey(ValidationMessageKeys.MaximumLength);
    }
}
