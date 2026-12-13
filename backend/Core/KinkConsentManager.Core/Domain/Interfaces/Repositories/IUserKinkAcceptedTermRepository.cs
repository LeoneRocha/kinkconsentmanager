using KinkConsentManager.Core.Domain.Entities;
using SmartCoreHub.Core.SDK.Infrastructure.Repositories.Generic;

namespace KinkConsentManager.Core.Domain.Interfaces.Repositories;

/// <summary>
/// Contrato de repositório para persistência e consulta da aceitação dos Termos de Uso (<see cref="UserKinkAcceptedTerm"/>).
/// </summary>
public interface IUserKinkAcceptedTermRepository : IGenericRepository<UserKinkAcceptedTerm>
{
    /// <summary>
    /// Busca o registro único (0..1) de aceitação dos Termos de Uso pertencente ao usuário informado.
    /// </summary>
    /// <param name="userKinkId">Identificador do usuário.</param>
    /// <param name="cancellationToken">Token de cancelamento assíncrono.</param>
    Task<UserKinkAcceptedTerm?> GetByUserKinkIdAsync(
        long userKinkId,
        CancellationToken cancellationToken = default);
}
