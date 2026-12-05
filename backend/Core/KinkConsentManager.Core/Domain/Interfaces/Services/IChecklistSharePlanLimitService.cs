using KinkConsentManager.Core.Domain.DTOs.Checklists;

namespace KinkConsentManager.Core.Domain.Interfaces.Services;

/// <summary>
/// Orquestrador de limites de links de compartilhamento por plano (free vs pago).
/// O cliente não decide create vs replace — apenas o service.
/// </summary>
public interface IChecklistSharePlanLimitService
{
    /// <summary>
    /// Obtém o número máximo de links ativos permitidos (stub free = 1).
    /// </summary>
    Task<int> GetMaxActiveSharesAsync(long userKinkId, CancellationToken cancellationToken = default);

    /// <summary>
    /// Indica se o plano permite editar Label/Expires do link (pago = maxShares &gt; free).
    /// </summary>
    Task<bool> CanEditShareMetadataAsync(long userKinkId, CancellationToken cancellationToken = default);

    /// <summary>
    /// Avalia a política interna: com vaga cria adicional; no teto substitui.
    /// </summary>
    Task<ChecklistSharePlanLimitResult> EvaluateCreateShareAsync(
        long userKinkId,
        int activeCount,
        CancellationToken cancellationToken = default);
}
