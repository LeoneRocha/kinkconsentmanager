using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Security.ExternalIdentity;
using KinkConsentManager.Core.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.EntityFrameworkCore.Repositories;

namespace KinkConsentManager.Core.Infrastructure.Repositories;

/// <summary>
/// Repositório dos vínculos de identidade externa (somente identificador imutável do provedor).
/// </summary>
public sealed class UserKinkExternalLoginRepository
    : GenericRepository<UserKinkExternalLogin, KinkConsentManagerDbContext>, IUserKinkExternalLoginRepository
{
    /// <summary>
    /// Inicializa uma nova instância de <see cref="UserKinkExternalLoginRepository"/>.
    /// </summary>
    /// <param name="dbScope">Escopo EF Core do contexto <see cref="KinkConsentManagerDbContext"/>.</param>
    /// <param name="logger">Logger transversal da aplicação.</param>
    public UserKinkExternalLoginRepository(IKinkConsentManagerDbScope dbScope, IAppLogger logger)
        : base(dbScope, logger)
    {
    }

    /// <inheritdoc />
    public Task<UserKinkExternalLogin?> GetByProviderSubjectAsync(
        ExternalIdentityProvider provider,
        string providerSubject,
        CancellationToken cancellationToken = default)
    {
        if (provider == ExternalIdentityProvider.None || string.IsNullOrWhiteSpace(providerSubject))
        {
            return Task.FromResult<UserKinkExternalLogin?>(null);
        }

        // AsNoTrackingWithIdentityResolution: mutações posteriores usam UpdateAsync (_dbSet.Update).
        return _dbSet
            .AsNoTrackingWithIdentityResolution()
            .Include(l => l.UserKink)
            .FirstOrDefaultAsync(
                l => l.Provider == provider && l.ProviderSubject == providerSubject,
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
