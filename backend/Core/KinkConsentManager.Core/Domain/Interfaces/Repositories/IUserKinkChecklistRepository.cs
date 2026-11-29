using KinkConsentManager.Core.Domain.Entities;
using SmartCoreHub.Core.SDK.Infrastructure.Repositories.Generic;

namespace KinkConsentManager.Core.Domain.Interfaces.Repositories;

/// <summary>
/// Contrato de repositório para persistência 1:1 do checklist on-line (<see cref="UserKinkCheclist"/>).
/// Responsável apenas por consultas e mutações no banco (sem cache).
/// </summary>
public interface IUserKinkChecklistRepository : IGenericRepository<UserKinkCheclist>
{
    /// <summary>
    /// Obtém o checklist persistido pertencente ao usuário informado.
    /// </summary>
    /// <param name="userKinkId">Identificador do usuário proprietário.</param>
    /// <param name="cancellationToken">Token para cancelamento assíncrono.</param>
    /// <returns>Entidade encontrada ou <c>null</c> quando não houver registro.</returns>
    Task<UserKinkCheclist?> GetByUserKinkIdAsync(long userKinkId, CancellationToken cancellationToken = default);

    /// <summary>
    /// Obtém o checklist completo e compartilhado correspondente ao token público informado (somente banco).
    /// </summary>
    /// <param name="shareToken">Token GUID opaco de compartilhamento.</param>
    /// <param name="cancellationToken">Token para cancelamento assíncrono.</param>
    /// <returns>Entidade elegível para exibição pública ou <c>null</c>.</returns>
    Task<UserKinkCheclist?> GetByShareTokenAsync(Guid shareToken, CancellationToken cancellationToken = default);

    /// <summary>
    /// Remove o checklist persistido pertencente ao usuário informado, caso exista.
    /// </summary>
    /// <param name="userKinkId">Identificador do usuário proprietário.</param>
    /// <param name="cancellationToken">Token para cancelamento assíncrono.</param>
    /// <returns>
    /// <c>Deleted</c> indica se o registro existia e foi removido;
    /// <c>ShareToken</c> é o token público que estava associado (para invalidação de cache na camada de serviço).
    /// </returns>
    Task<(bool Deleted, Guid? ShareToken)> DeleteByUserKinkIdAsync(
        long userKinkId,
        CancellationToken cancellationToken = default);
}
