using KinkConsentManager.Core.Domain.Entities;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;
using SmartCoreHub.Core.SDK.Infrastructure.Repositories.Generic;

namespace KinkConsentManager.Core.Domain.Interfaces.Repositories;

/// <summary>
/// Contrato de repositório dos vínculos de identidade externa (<see cref="UserKinkExternalLogin"/>).
/// </summary>
public interface IUserKinkExternalLoginRepository : IGenericRepository<UserKinkExternalLogin>
{
    /// <summary>Busca o vínculo pela identidade externa.</summary>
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

    /// <summary>
    /// Onda 1: preenche <c>ProviderSubjectHash</c> (+ versão e status) no vínculo, quando a proteção está ligada.
    /// Para <paramref name="isNewLink"/> o <c>ProviderSubject</c> em texto deixa de ser gravado (somente hash);
    /// em vínculos legados já existentes a coluna legada <b>não é alterada</b>.
    /// </summary>
    /// <returns><c>true</c> quando algum campo foi alterado.</returns>
    bool ApplySubjectHash(UserKinkExternalLogin link, string providerSubject, bool isNewLink);

    /// <summary>
    /// Confere se o vínculo corresponde ao <c>sub</c> informado (hash primeiro, texto legado como fallback),
    /// em tempo constante para o hash.
    /// </summary>
    bool SubjectMatches(UserKinkExternalLogin link, string providerSubject);
}
