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
    /// Lista, em ordem crescente, os identificadores de checklists com <c>Id</c> maior que o cursor (sem tracking).
    /// Usado pelo backfill em lote para paginação por cursor.
    /// </summary>
    Task<IReadOnlyList<long>> ListIdsAfterAsync(
        long afterId,
        int take,
        CancellationToken cancellationToken = default);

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
    /// Obtém o checklist ativo e compartilhado correspondente ao token público informado (somente banco). A completude não é requisito de leitura.
    /// </summary>
    Task<UserKinkCheclist?> GetByShareTokenAsync(Guid shareToken, CancellationToken cancellationToken = default);

    /// <summary>
    /// Remove o checklist <c>current</c> do usuário, caso exista.
    /// </summary>
    /// <returns>Se houve remoção e o token de compartilhamento removido, para invalidar o cache.</returns>
    Task<(bool Deleted, Guid? ShareToken)> DeleteByUserKinkIdAsync(
        long userKinkId,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Remove todos os checklists ativos do usuário (política free/replace).
    /// </summary>
    /// <returns>Tokens de compartilhamento removidos, para invalidar o cache.</returns>
    Task<IReadOnlyList<Guid>> DeleteAllByUserKinkIdAsync(
        long userKinkId,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Desmarca <c>IsCurrent</c> em todos os checklists ativos do usuário.
    /// </summary>
    Task ClearCurrentFlagsAsync(long userKinkId, CancellationToken cancellationToken = default);

    /// <summary>
    /// Grava só a conversão de formato das respostas (PersistOnRead/backfill) sem carimbar <c>UpdatedAt</c>
    /// e sem incrementar <c>Version</c>; o <c>Version</c> atual segue como concurrency token (CAS).
    /// </summary>
    Task UpdateConvertedAnswersAsync(UserKinkCheclist entity, CancellationToken cancellationToken = default);
}
