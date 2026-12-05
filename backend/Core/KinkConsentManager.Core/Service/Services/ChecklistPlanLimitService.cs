using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Interfaces.Services;

namespace KinkConsentManager.Core.Service.Services;

/// <summary>
/// Orquestrador de limites de checklist por plano: resolve o teto (stub free = 1)
/// e decide internamente create vs replace. O request do cliente não controla essa política.
/// </summary>
public sealed class ChecklistPlanLimitService : IChecklistPlanLimitService
{
    /// <summary>Teto free (e padrão atual) de checklists ativos por conta.</summary>
    public const int FreePlanMaxChecklists = 1;

    private readonly IValidator<ChecklistPlanLimitValidationInput> _planLimitValidator;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="ChecklistPlanLimitService"/>.
    /// </summary>
    /// <param name="planLimitValidator">Validador FluentValidation das regras de limite.</param>
    public ChecklistPlanLimitService(IValidator<ChecklistPlanLimitValidationInput> planLimitValidator)
    {
        _planLimitValidator = planLimitValidator ?? throw new ArgumentNullException(nameof(planLimitValidator));
    }

    /// <inheritdoc />
    public Task<int> GetMaxChecklistsAsync(long userKinkId, CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        _ = userKinkId;
        // Ponto único para planos pagos elevarem o teto no futuro.
        return Task.FromResult(FreePlanMaxChecklists);
    }

    /// <inheritdoc />
    public async Task<ChecklistPlanLimitResult> EvaluateStartNewAsync(
        long userKinkId,
        int activeCount,
        CancellationToken cancellationToken = default)
    {
        var maxChecklists = await GetMaxChecklistsAsync(userKinkId, cancellationToken);
        if (maxChecklists < 1)
        {
            maxChecklists = 1;
        }

        var normalizedActiveCount = Math.Max(0, activeCount);
        var input = new ChecklistPlanLimitValidationInput(
            userKinkId,
            normalizedActiveCount,
            maxChecklists);

        var validationResult = await _planLimitValidator.ValidateAsync(input, cancellationToken);

        // Política interna: com vaga → cria adicional; no teto → sempre substitui o atual.
        var requiresReplace = validationResult.IsValid && normalizedActiveCount >= maxChecklists;

        return new ChecklistPlanLimitResult(
            validationResult.IsValid,
            requiresReplace,
            maxChecklists,
            normalizedActiveCount,
            validationResult.Errors.AsReadOnly());
    }
}