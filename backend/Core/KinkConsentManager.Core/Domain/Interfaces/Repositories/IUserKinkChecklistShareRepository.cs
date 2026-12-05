using KinkConsentManager.Core.Domain.Entities;
using SmartCoreHub.Core.SDK.Infrastructure.Repositories.Generic;

namespace KinkConsentManager.Core.Domain.Interfaces.Repositories;

/// <summary>
/// Contrato de repositório para links de compartilhamento (<see cref="UserKinkChecklistShare"/>).
/// </summary>
public interface IUserKinkChecklistShareRepository : IGenericRepository<UserKinkChecklistShare>
{
    /// <summary>
    /// Conta links ativos (não revogados / não expirados) do usuário.
    /// </summary>
    Task<int> CountActiveByUserKinkIdAsync(long userKinkId, CancellationToken cancellationToken = default);

    /// <summary>
    /// Obtém o link ativo do checklist informado (se houver).
    /// </summary>
    Task<UserKinkChecklistShare?> GetActiveByChecklistIdAsync(
        long checklistId,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Obtém qualquer link ativo da conta (free = no máximo um).
    /// </summary>
    Task<UserKinkChecklistShare?> GetActiveByUserKinkIdAsync(
        long userKinkId,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Resolve share ativo + checklist completo pelo token público.
    /// </summary>
    Task<(UserKinkChecklistShare Share, UserKinkCheclist Checklist)?> GetActiveWithChecklistByTokenAsync(
        Guid shareToken,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Soft-revoga todos os links ativos do usuário; retorna tokens para invalidar cache.
    /// </summary>
    Task<IReadOnlyList<Guid>> RevokeAllActiveByUserKinkIdAsync(
        long userKinkId,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Soft-revoga o link ativo do checklist; retorna o token anterior se houver.
    /// </summary>
    Task<Guid?> RevokeActiveByChecklistIdAsync(
        long checklistId,
        CancellationToken cancellationToken = default);
}
