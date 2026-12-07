using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Security.ExternalIdentity;
using SmartCoreHub.Core.SDK.Infrastructure.Repositories.Generic;

namespace KinkConsentManager.Core.Domain.Interfaces.Repositories;

/// <summary>
/// Contrato de repositório dos vínculos de identidade externa (<see cref="UserKinkExternalLogin"/>).
/// </summary>
public interface IUserKinkExternalLoginRepository : IGenericRepository<UserKinkExternalLogin>
{
    /// <summary>Busca o vínculo pela identidade externa, incluindo o <see cref="UserKink"/> proprietário.</summary>
    Task<UserKinkExternalLogin?> GetByProviderSubjectAsync(
        ExternalIdentityProvider provider,
        string providerSubject,
        CancellationToken cancellationToken = default);

    /// <summary>Busca o vínculo do usuário para o provedor informado.</summary>
    Task<UserKinkExternalLogin?> GetByUserAndProviderAsync(
        long userKinkId,
        ExternalIdentityProvider provider,
        CancellationToken cancellationToken = default);

    /// <summary>Lista os vínculos do usuário.</summary>
    Task<IReadOnlyList<UserKinkExternalLogin>> ListByUserAsync(
        long userKinkId,
        CancellationToken cancellationToken = default);

    /// <summary>Remove fisicamente o vínculo informado.</summary>
    Task RemoveAsync(UserKinkExternalLogin externalLogin, CancellationToken cancellationToken = default);
}
