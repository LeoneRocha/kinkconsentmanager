using KinkConsentManager.Core.Domain.Entities;
using SmartCoreHub.Core.SDK.Infrastructure.Repositories.Generic;

namespace KinkConsentManager.Core.Domain.Interfaces.Repositories;

/// <summary>
/// Contrato de repositório para persistência do checklist on-line (<see cref="UserKinkCheclist"/>).
/// Responsável apenas por consultas e mutações no banco (sem cache).
/// </summary>
public interface IUserKinkChecklistRepository : IGenericRepository<UserKinkCheclist>
{
    /// <summary>
    /// Obtém o checklist <c>current</c> ativo do usuário informado.
    /// </summary>
    Task<UserKinkCheclist?> GetByUserKinkIdAsync(long userKinkId, CancellationToken cancellationToken = default);

    /// <summary>
    /// Conta checklists ativos do usuário (para limites de plano).
    /// </summary>
    Task<int> CountActiveByUserKinkIdAsync(long userKinkId, CancellationToken cancellationToken = default);

    /// <summary>
    /// Lista checklists ativos do usuário (ordenado do mais recente).
    /// </summary>
    Task<IReadOnlyList<UserKinkCheclist>> ListActiveByUserKinkIdAsync(
        long userKinkId,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Obtém o checklist completo e compartilhado correspondente ao token público informado (somente banco).
    /// </summary>
    Task<UserKinkCheclist?> GetByShareTokenAsync(Guid shareToken, CancellationToken cancellationToken = default);

    /// <summary>
    /// Remove o checklist <c>current</c> do usuário, caso exista.
    /// </summary>
    Task<(bool Deleted, Guid? ShareToken)> DeleteByUserKinkIdAsync(
        long userKinkId,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Remove todos os checklists ativos do usuário (política free/replace).
    /// </summary>
    Task<IReadOnlyList<Guid>> DeleteAllByUserKinkIdAsync(
        long userKinkId,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Desmarca <c>IsCurrent</c> em todos os checklists ativos do usuário.
    /// </summary>
    Task ClearCurrentFlagsAsync(long userKinkId, CancellationToken cancellationToken = default);
}
