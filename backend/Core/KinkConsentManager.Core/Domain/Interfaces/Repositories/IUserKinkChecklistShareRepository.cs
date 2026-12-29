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
    /// Onda 5 (D-09): obtém o link mais recente da conta incluindo expirados e revogados,
    /// permitindo ao plano Free reutilizar o mesmo registro ao gerar novo link.
    /// </summary>
    Task<UserKinkChecklistShare?> GetLatestByUserKinkIdAsync(
        long userKinkId,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Resolve share ativo + checklist ativo pelo token público. A completude não é requisito de leitura.
    /// </summary>
    Task<(UserKinkChecklistShare Share, UserKinkCheclist Checklist)?> GetActiveWithChecklistByTokenAsync(
        Guid shareToken,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Exclui fisicamente todos os links ativos do usuário; retorna tokens para invalidar cache.
    /// Usado no replace do plano free (1 link) e ao iniciar checklist novo.
    /// </summary>
    Task<IReadOnlyList<Guid>> RevokeAllActiveByUserKinkIdAsync(
        long userKinkId,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Lista todos os tokens de compartilhamento vinculados ao checklist (incluindo expirados), para invalidação de cache.
    /// </summary>
    Task<IReadOnlyList<Guid>> ListAllTokensByChecklistIdAsync(
        long checklistId,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Exclui fisicamente o link ativo do checklist (desativar = delete); retorna o token anterior se houver.
    /// </summary>
    Task<Guid?> RevokeActiveByChecklistIdAsync(
        long checklistId,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Atualiza somente as colunas de metadados informadas (Label, ExpiresAtUtc, UpdatedAt) sem sobrescrever <c>ShareToken</c>
    /// (CRC-14: evita corrida PATCH x regeneração sem exigir migration).
    /// </summary>
    Task<UserKinkChecklistShare?> UpdateMetadataAsync(
        long shareId,
        bool updateLabel,
        string? label,
        bool updateExpiresAt,
        DateTime? expiresAtUtc,
        DateTime updatedAtUtc,
        CancellationToken cancellationToken = default);
}
