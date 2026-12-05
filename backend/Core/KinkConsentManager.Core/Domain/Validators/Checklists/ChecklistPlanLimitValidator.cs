using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Validators.Extensions;

namespace KinkConsentManager.Core.Domain.Validators.Checklists;

/// <summary>
/// Validador FluentValidation do teto de checklists por plano.
/// A decisão create-vs-replace é do orquestrador (<c>ChecklistPlanLimitService</c>), não do request.
/// </summary>
public sealed class ChecklistPlanLimitValidator : AbstractValidator<ChecklistPlanLimitValidationInput>
{
    /// <summary>Código de erro canônico quando o teto do plano é inválido.</summary>
    public const string InvalidMaxChecklistsErrorCode =
        "KinkConsentManager.Domain.ChecklistPlanLimitValidator.InvalidMaxChecklists";

    /// <summary>Código legado mantido para compatibilidade de testes/telemetria.</summary>
    public const string PlanLimitReachedErrorCode =
        "KinkConsentManager.Domain.ChecklistPlanLimitValidator.PlanLimitReached";

    /// <summary>
    /// Inicializa as regras de limite com mensagens localizadas via <see cref="IValidationMessageService"/>.
    /// </summary>
    /// <param name="messages">Serviço centralizado de localização.</param>
    public ChecklistPlanLimitValidator(IValidationMessageService messages)
    {
        ArgumentNullException.ThrowIfNull(messages);

        RuleFor(x => x.MaxChecklists)
            .GreaterThanOrEqualTo(1)
            .WithMessage(_ => messages.GetMessage(
                ChecklistMessageKeys.ChecklistPlanLimitReached,
                "Checklist limit reached for your plan. Export your current checklist or enable replace."))
            .WithErrorCode(InvalidMaxChecklistsErrorCode)
            .WithMessageKey(ChecklistMessageKeys.ChecklistPlanLimitReached);

        RuleFor(x => x.ActiveCount)
            .GreaterThanOrEqualTo(0)
            .WithMessage(_ => messages.GetMessage(
                ChecklistMessageKeys.ChecklistPlanLimitReached,
                "Checklist limit reached for your plan. Export your current checklist or enable replace."))
            .WithErrorCode(PlanLimitReachedErrorCode)
            .WithMessageKey(ChecklistMessageKeys.ChecklistPlanLimitReached);
    }
}
