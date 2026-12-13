using KinkConsentManager.Core.Domain.Entities;

namespace KinkConsentManager.Core.Domain.Interfaces.Services;

/// <summary>
/// Contrato do serviço especializado em cache em memória de checklists públicos compartilhados.
/// Isola <c>ICacheService</c> do repositório EF (que permanece apenas para persistência).
/// </summary>
public interface ISharedChecklistCacheService
{
    /// <summary>
    /// Tenta obter o checklist público correspondente ao token a partir do cache Memory.
    /// </summary>
    /// <param name="shareToken">Token GUID opaco de compartilhamento.</param>
    /// <param name="cancellationToken">Token para cancelamento assíncrono.</param>
    /// <returns>Entidade hidratada a partir do cache, ou <c>null</c> em miss / cache desabilitado.</returns>
    Task<UserKinkCheclist?> TryGetAsync(Guid shareToken, CancellationToken cancellationToken = default);

    /// <summary>
    /// Grava (ou atualiza) o snapshot do checklist público no cache Memory, respeitando o TTL configurado.
    /// </summary>
    /// <param name="entity">Entidade elegível para exibição pública (já carregada do banco).</param>
    /// <param name="shareToken">Token do link que originou a leitura. Plano pago pode ter vários links ativos no mesmo checklist.</param>
    /// <param name="cancellationToken">Token para cancelamento assíncrono.</param>
    Task SetAsync(UserKinkCheclist entity, Guid shareToken, CancellationToken cancellationToken = default);

    /// <summary>
    /// Remove a entrada de cache associada ao token informado (no-op se vazio ou cache desligado).
    /// </summary>
    /// <param name="shareToken">Token GUID opaco de compartilhamento.</param>
    /// <param name="cancellationToken">Token para cancelamento assíncrono.</param>
    Task InvalidateAsync(Guid shareToken, CancellationToken cancellationToken = default);
}
