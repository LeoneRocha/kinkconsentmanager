using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Validators.Extensions;

namespace KinkConsentManager.Core.Domain.Validators.Checklists;

/// <summary>
/// Validador FluentValidation do teto de links de compartilhamento por plano.
/// A decisão create-vs-replace é do orquestrador, não do request.
/// </summary>
public sealed class ChecklistSharePlanLimitValidator : AbstractValidator<ChecklistSharePlanLimitValidationInput>
{
    /// <summary>Código de erro canônico quando o teto do plano é inválido.</summary>
    public const string InvalidMaxSharesErrorCode =
        "KinkConsentManager.Domain.ChecklistSharePlanLimitValidator.InvalidMaxShares";

    /// <summary>Código de erro canônico quando ActiveCount é inválido.</summary>
    public const string InvalidActiveCountErrorCode =
        "KinkConsentManager.Domain.ChecklistSharePlanLimitValidator.InvalidActiveCount";

    /// <summary>
    /// Inicializa as regras de limite com mensagens localizadas.
    /// </summary>
    public ChecklistSharePlanLimitValidator(IValidationMessageService messages)
    {
        ArgumentNullException.ThrowIfNull(messages);

        RuleFor(x => x.MaxShares)
            .GreaterThanOrEqualTo(1)
            .WithMessage(_ => messages.GetMessage(
                ChecklistMessageKeys.ChecklistSharePlanLimitReached,
                "Share link limit reached for your plan."))
            .WithErrorCode(InvalidMaxSharesErrorCode)
            .WithMessageKey(ChecklistMessageKeys.ChecklistSharePlanLimitReached);

        RuleFor(x => x.ActiveCount)
            .GreaterThanOrEqualTo(0)
            .WithMessage(_ => messages.GetMessage(
                ChecklistMessageKeys.ChecklistSharePlanLimitReached,
                "Share link limit reached for your plan."))
            .WithErrorCode(InvalidActiveCountErrorCode)
            .WithMessageKey(ChecklistMessageKeys.ChecklistSharePlanLimitReached);
    }
}
