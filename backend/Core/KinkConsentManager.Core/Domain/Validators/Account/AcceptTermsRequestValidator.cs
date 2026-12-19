using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Account;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Models;
using KinkConsentManager.Core.Domain.Options;
using KinkConsentManager.Core.Domain.Validators.Extensions;
using Microsoft.Extensions.Options;

namespace KinkConsentManager.Core.Domain.Validators.Account;

/// <summary>
/// Validador do payload de aceite dos Termos de Uso (<see cref="AcceptTermsRequestDto"/>).
/// </summary>
public sealed class AcceptTermsRequestValidator : AbstractValidator<AcceptTermsRequestDto>
{
    /// <summary>Código de erro emitido quando o usuário não confirma o aceite dos Termos de Uso.</summary>
    public const string TermsRequiredErrorCode =
        "KinkConsentManager.Domain.AcceptTermsValidator.TermsRequired";

    /// <summary>Código de erro emitido quando a versão informada não é a vigente.</summary>
    public const string ConsentVersionNotCurrentErrorCode =
        "KinkConsentManager.Domain.AcceptTermsValidator.ConsentVersionNotCurrent";

    /// <summary>Inicializa as regras de validação de aceite dos termos com mensagens localizadas.</summary>
    /// <param name="messages">Serviço centralizado de localização.</param>
    /// <param name="termsOptions">Opções de versão dos Termos de Uso (versão vigente).</param>
    public AcceptTermsRequestValidator(
        IValidationMessageService messages,
        IOptions<TermsOfUseOptions>? termsOptions = null)
    {
        ArgumentNullException.ThrowIfNull(messages);
        var resolvedTermsOptions = termsOptions?.Value ?? new TermsOfUseOptions();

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

        // Nunca grava aceite de um texto que a pessoa pode não ter visto: versão explícita só vale se for a vigente.
        RuleFor(x => x.ConsentVersion)
            .Must(version => TermsVersions.TryParse(version, out var parsed) &&
                              parsed == resolvedTermsOptions.ResolveCurrentVersion())
                .When(x => !string.IsNullOrWhiteSpace(x.ConsentVersion) && x.ConsentVersion.Length <= 32)
                .WithMessage(_ => messages.GetMessage(
                    AccountMessageKeys.TermsAcceptFailed,
                    "Unable to record your acceptance of the Terms of Use."))
                .WithErrorCode(ConsentVersionNotCurrentErrorCode)
                .WithMessageKey(AccountMessageKeys.TermsAcceptFailed);
    }
}
