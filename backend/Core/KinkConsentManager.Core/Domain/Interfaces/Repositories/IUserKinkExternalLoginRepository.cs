using KinkConsentManager.Core.Domain.Entities;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;
using SmartCoreHub.Core.SDK.Infrastructure.Repositories.Generic;

namespace KinkConsentManager.Core.Domain.Interfaces.Repositories;

/// <summary>
/// Contrato de repositório dos vínculos de identidade externa (<see cref="UserKinkExternalLogin"/>).
/// Contém apenas operações puras de acesso ao banco via EF Core.
/// </summary>
public interface IUserKinkExternalLoginRepository : IGenericRepository<UserKinkExternalLogin>
{
    /// <summary>Busca o vínculo correspondente a um dos hashes HMAC pré-calculados para o provedor.</summary>
    /// <param name="provider">Provedor de identidade externa.</param>
    /// <param name="subjectHashes">Hashes HMAC pré-calculados para as versões de pepper disponíveis.</param>
    /// <param name="cancellationToken">Token de cancelamento.</param>
    Task<UserKinkExternalLogin?> GetByProviderSubjectHashesAsync(
        ExternalIdentityProvider provider,
        IReadOnlyCollection<string> subjectHashes,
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
