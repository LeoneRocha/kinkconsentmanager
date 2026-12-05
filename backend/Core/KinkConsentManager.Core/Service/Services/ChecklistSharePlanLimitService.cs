using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Interfaces.Services;

namespace KinkConsentManager.Core.Service.Services;

/// <summary>
/// Orquestrador de limites de share por plano: stub free = 1;
/// decide internamente create vs replace (sem flag no request).
/// </summary>
public sealed class ChecklistSharePlanLimitService : IChecklistSharePlanLimitService
{
    /// <summary>Teto free de links ativos por conta.</summary>
    public const int FreePlanMaxShares = 1;

    private readonly IValidator<ChecklistSharePlanLimitValidationInput> _planLimitValidator;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="ChecklistSharePlanLimitService"/>.
    /// </summary>
    public ChecklistSharePlanLimitService(IValidator<ChecklistSharePlanLimitValidationInput> planLimitValidator)
    {
        _planLimitValidator = planLimitValidator ?? throw new ArgumentNullException(nameof(planLimitValidator));
    }

    /// <inheritdoc />
    public Task<int> GetMaxActiveSharesAsync(long userKinkId, CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        _ = userKinkId;
        return Task.FromResult(FreePlanMaxShares);
    }

    /// <inheritdoc />
    public async Task<bool> CanEditShareMetadataAsync(
        long userKinkId,
        CancellationToken cancellationToken = default)
    {
        var maxShares = await GetMaxActiveSharesAsync(userKinkId, cancellationToken);
        return maxShares > FreePlanMaxShares;
    }

    /// <inheritdoc />
    public async Task<ChecklistSharePlanLimitResult> EvaluateCreateShareAsync(
        long userKinkId,
        int activeCount,
        CancellationToken cancellationToken = default)
    {
        var maxShares = await GetMaxActiveSharesAsync(userKinkId, cancellationToken);
        if (maxShares < 1)
        {
            maxShares = 1;
        }

        var normalizedActiveCount = Math.Max(0, activeCount);
        var input = new ChecklistSharePlanLimitValidationInput(
            userKinkId,
            normalizedActiveCount,
            maxShares);

        var validationResult = await _planLimitValidator.ValidateAsync(input, cancellationToken);
        var requiresReplace = validationResult.IsValid && normalizedActiveCount >= maxShares;

        return new ChecklistSharePlanLimitResult(
            validationResult.IsValid,
            requiresReplace,
            maxShares,
            normalizedActiveCount,
            validationResult.Errors.AsReadOnly());
    }
}