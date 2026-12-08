using System.Security.Cryptography;
using System.Text;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Security;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;
using KinkConsentManager.Core.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.EntityFrameworkCore.Repositories;

namespace KinkConsentManager.Core.Infrastructure.Repositories;

/// <summary>
/// Repositório dos vínculos de identidade externa. Com <c>KcmProtection:ExternalLogin:Enabled</c> o <c>sub</c>
/// é localizado pelo HMAC com pepper (versão atual e anteriores) e, se não houver, pela coluna legada.
/// </summary>
public sealed class UserKinkExternalLoginRepository
    : GenericRepository<UserKinkExternalLogin, KinkConsentManagerDbContext>, IUserKinkExternalLoginRepository
{
    private readonly IIdentifierHasher? _hasher;
    private readonly IOptions<KcmProtectionOptions>? _protection;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="UserKinkExternalLoginRepository"/>.
    /// </summary>
    /// <param name="dbScope">Escopo EF Core do contexto <see cref="KinkConsentManagerDbContext"/>.</param>
    /// <param name="logger">Logger transversal da aplicação.</param>
    /// <param name="hasher">Hasher com pepper (opcional; sem ele só o caminho legado existe).</param>
    /// <param name="protection">Flags <c>KcmProtection</c> (opcional).</param>
    public UserKinkExternalLoginRepository(
        IKinkConsentManagerDbScope dbScope,
        IAppLogger logger,
        IIdentifierHasher? hasher = null,
        IOptions<KcmProtectionOptions>? protection = null)
        : base(dbScope, logger)
    {
        _hasher = hasher;
        _protection = protection;
    }

    private bool HashEnabled => _hasher is not null && _protection?.Value.ExternalLogin.Enabled == true;

    /// <summary>Entrada canônica do hash: <c>{provider em minúsculas}|{sub}</c>.</summary>
    public static string BuildCanonicalInput(ExternalIdentityProvider provider, string providerSubject) =>
        $"{provider.ToString().ToLowerInvariant()}|{providerSubject}";

    /// <inheritdoc />
    public async Task<UserKinkExternalLogin?> GetByProviderSubjectAsync(
        ExternalIdentityProvider provider,
        string providerSubject,
        CancellationToken cancellationToken = default)
    {
        if (provider == ExternalIdentityProvider.None || string.IsNullOrWhiteSpace(providerSubject))
        {
            return null;
        }

        if (HashEnabled)
        {
            var canonical = BuildCanonicalInput(provider, providerSubject);
            foreach (var version in _hasher!.AvailableVersions)
            {
                var hash = _hasher.Compute(KeyPurposes.ExternalLogin, canonical, version);
                var byHash = await _dbSet
                    .AsNoTracking()
                    .FirstOrDefaultAsync(
                        l => l.Provider == provider && l.ProviderSubjectHash == hash,
                        cancellationToken);
                if (byHash is not null)
                {
                    return byHash;
                }
            }
        }

        return await _dbSet
            .AsNoTracking()
            .FirstOrDefaultAsync(
                l => l.Provider == provider && l.ProviderSubject == providerSubject,
                cancellationToken);
    }

    /// <inheritdoc />
    public bool ApplySubjectHash(UserKinkExternalLogin link, string providerSubject, bool isNewLink)
    {
        ArgumentNullException.ThrowIfNull(link);
        if (!HashEnabled || string.IsNullOrWhiteSpace(providerSubject))
        {
            return false;
        }

        var version = _hasher!.CurrentVersion;
        var hash = _hasher.Compute(
            KeyPurposes.ExternalLogin,
            BuildCanonicalInput(link.Provider, providerSubject),
            version);

        var changed = link.ProviderSubjectHash != hash
                      || link.ProviderSubjectHashVersion != version
                      || link.MigrationStatus != 1;
        link.ProviderSubjectHash = hash;
        link.ProviderSubjectHashVersion = (short)version;
        link.MigrationStatus = 1;

        if (isNewLink)
        {
            // Contas/vínculos novos: somente o hash (o sub nunca é gravado em texto).
            link.ProviderSubject = null;
        }

        return changed;
    }

    /// <inheritdoc />
    public bool SubjectMatches(UserKinkExternalLogin link, string providerSubject)
    {
        ArgumentNullException.ThrowIfNull(link);
        if (string.IsNullOrWhiteSpace(providerSubject))
        {
            return false;
        }

        if (HashEnabled && !string.IsNullOrEmpty(link.ProviderSubjectHash) && link.ProviderSubjectHashVersion is { } v)
        {
            return _hasher!.Verify(
                KeyPurposes.ExternalLogin,
                BuildCanonicalInput(link.Provider, providerSubject),
                link.ProviderSubjectHash,
                v);
        }

        return link.ProviderSubject is not null
               && CryptographicOperations.FixedTimeEquals(
                   Encoding.UTF8.GetBytes(link.ProviderSubject),
                   Encoding.UTF8.GetBytes(providerSubject));
    }

    /// <inheritdoc />
    public Task<UserKinkExternalLogin?> GetByUserAndProviderAsync(
        long userKinkId,
        ExternalIdentityProvider provider,
        CancellationToken cancellationToken = default) =>
        _dbSet
            .AsNoTracking()
            .FirstOrDefaultAsync(l => l.UserKinkId == userKinkId && l.Provider == provider, cancellationToken);

    /// <inheritdoc />
    public async Task<IReadOnlyList<UserKinkExternalLogin>> ListByUserAsync(
        long userKinkId,
        CancellationToken cancellationToken = default) =>
        await _dbSet
            .AsNoTracking()
            .Where(l => l.UserKinkId == userKinkId)
            .OrderBy(l => l.Provider)
            .ToListAsync(cancellationToken);

    /// <inheritdoc />
    public async Task RemoveAsync(UserKinkExternalLogin externalLogin, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(externalLogin);

        var tracked = await _dbSet.FirstOrDefaultAsync(l => l.Id == externalLogin.Id, cancellationToken);
        if (tracked is null)
        {
            return;
        }

        _dbSet.Remove(tracked);
        await _context.SaveChangesAsync(cancellationToken);
    }
}
