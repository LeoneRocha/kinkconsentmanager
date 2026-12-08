using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;
using SmartCoreHub.Core.SDK.EntityFrameworkCore.Repositories;

namespace KinkConsentManager.Core.Infrastructure.Repositories;

/// <summary>
/// Repositório puro de acesso EF Core para vínculos de identidade externa (<see cref="UserKinkExternalLogin"/>).
/// </summary>
public sealed class UserKinkExternalLoginRepository
    : GenericRepository<UserKinkExternalLogin, KinkConsentManagerDbContext>, IUserKinkExternalLoginRepository
{
    /// <summary>
    /// Inicializa uma nova instância de <see cref="UserKinkExternalLoginRepository"/>.
    /// </summary>
    /// <param name="dbScope">Escopo EF Core do contexto <see cref="KinkConsentManagerDbContext"/>.</param>
    /// <param name="logger">Logger transversal da aplicação.</param>
    public UserKinkExternalLoginRepository(
        IKinkConsentManagerDbScope dbScope,
        IAppLogger logger)
        : base(dbScope, logger)
    {
    }

    /// <inheritdoc />
    public async Task<UserKinkExternalLogin?> GetByProviderSubjectHashesAsync(
        ExternalIdentityProvider provider,
        IReadOnlyCollection<string> subjectHashes,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(subjectHashes);
        if (provider == ExternalIdentityProvider.None || subjectHashes.Count == 0)
        {
            return null;
        }

        return await _dbSet
            .AsNoTracking()
            .FirstOrDefaultAsync(
                l => l.Provider == provider && subjectHashes.Contains(l.ProviderSubjectHash),
                cancellationToken);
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
