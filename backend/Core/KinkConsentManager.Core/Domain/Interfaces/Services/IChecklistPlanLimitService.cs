using KinkConsentManager.Core.Domain.DTOs.Checklists;

namespace KinkConsentManager.Core.Domain.Interfaces.Services;

/// <summary>
/// Orquestrador de limites de quantidade de checklists por plano (free vs pago).
/// A regra de negócio fica no FluentValidator; este serviço decide internamente
/// se o start-new cria um adicional ou substitui o atual (o cliente não escolhe).
/// </summary>
public interface IChecklistPlanLimitService
{
    /// <summary>
    /// Obtém o número máximo de checklists ativos permitidos para o usuário (stub free = 1).
    /// </summary>
    /// <param name="userKinkId">Identificador do usuário autenticado.</param>
    /// <param name="cancellationToken">Token de cancelamento.</param>
    /// <returns>Teto de checklists ativos (mínimo 1).</returns>
    Task<int> GetMaxChecklistsAsync(long userKinkId, CancellationToken cancellationToken = default);

    /// <summary>
    /// Avalia a política interna de start-new: com vaga cria adicional; no teto substitui o atual.
    /// </summary>
    /// <param name="userKinkId">Identificador do usuário autenticado.</param>
    /// <param name="activeCount">Quantidade atual de checklists ativos.</param>
    /// <param name="cancellationToken">Token de cancelamento.</param>
    /// <returns>Resultado com permissão e se exige substituição do current.</returns>
    Task<ChecklistPlanLimitResult> EvaluateStartNewAsync(
        long userKinkId,
        int activeCount,
        CancellationToken cancellationToken = default);
}
