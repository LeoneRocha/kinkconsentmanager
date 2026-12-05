using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.EntityFrameworkCore.Repositories;

namespace KinkConsentManager.Core.Infrastructure.Repositories;

/// <summary>
/// Repositório EF Core para <c>kink_consent.UserKinkProfiles</c>.
/// </summary>
public sealed class UserKinkProfileRepository
    : GenericRepository<UserKinkProfile, KinkConsentManagerDbContext>, IUserKinkProfileRepository
{
    /// <summary>
    /// Inicializa uma nova instância de <see cref="UserKinkProfileRepository"/>.
    /// </summary>
    public UserKinkProfileRepository(
        IKinkConsentManagerDbScope dbScope,
        IAppLogger logger)
        : base(dbScope, logger)
    {
    }

    /// <inheritdoc />
    public Task<UserKinkProfile?> GetByUserKinkIdAsync(
        long userKinkId,
        CancellationToken cancellationToken = default)
    {
        if (userKinkId <= 0)
        {
            return Task.FromResult<UserKinkProfile?>(null);
        }

        return _dbSet
            .Include(p => p.UserKink)
            .FirstOrDefaultAsync(p => p.UserKinkId == userKinkId, cancellationToken);
    }
}
