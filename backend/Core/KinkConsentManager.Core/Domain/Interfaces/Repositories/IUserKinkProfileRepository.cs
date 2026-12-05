using KinkConsentManager.Core.Domain.Entities;
using SmartCoreHub.Core.SDK.Infrastructure.Repositories.Generic;

namespace KinkConsentManager.Core.Domain.Interfaces.Repositories;

/// <summary>
/// Contrato de repositório para o perfil opcional do usuário (<see cref="UserKinkProfile"/>).
/// </summary>
public interface IUserKinkProfileRepository : IGenericRepository<UserKinkProfile>
{
    /// <summary>
    /// Obtém o perfil do usuário pelo <paramref name="userKinkId"/>, incluindo a navegação <see cref="UserKinkProfile.UserKink"/>.
    /// </summary>
    Task<UserKinkProfile?> GetByUserKinkIdAsync(long userKinkId, CancellationToken cancellationToken = default);
}
