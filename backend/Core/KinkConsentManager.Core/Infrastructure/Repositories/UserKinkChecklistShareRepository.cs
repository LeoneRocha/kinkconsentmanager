using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.EntityFrameworkCore.Repositories;

namespace KinkConsentManager.Core.Infrastructure.Repositories;

/// <summary>
/// Repositório EF Core para <c>kink_consent.UserKinkChecklistShares</c>.
/// </summary>
public sealed class UserKinkChecklistShareRepository
    : GenericRepository<UserKinkChecklistShare, KinkConsentManagerDbContext>, IUserKinkChecklistShareRepository
{
    /// <summary>
    /// Inicializa uma nova instância de <see cref="UserKinkChecklistShareRepository"/>.
    /// </summary>
    public UserKinkChecklistShareRepository(
        IKinkConsentManagerDbScope dbScope,
        IAppLogger logger)
        : base(dbScope, logger)
    {
    }

    /// <inheritdoc />
    public Task<int> CountActiveByUserKinkIdAsync(long userKinkId, CancellationToken cancellationToken = default)
    {
        if (userKinkId <= 0)
        {
            return Task.FromResult(0);
        }

        var now = DateTime.UtcNow;
        return _dbSet.CountAsync(
            s => s.UserKinkId == userKinkId
                 && s.IsActive
                 && s.RevokedAtUtc == null
                 && (s.ExpiresAtUtc == null || s.ExpiresAtUtc > now),
            cancellationToken);
    }

    /// <inheritdoc />
    public Task<UserKinkChecklistShare?> GetActiveByChecklistIdAsync(
        long checklistId,
        CancellationToken cancellationToken = default)
    {
        if (checklistId <= 0)
        {
            return Task.FromResult<UserKinkChecklistShare?>(null);
        }

        var now = DateTime.UtcNow;
        return _dbSet.FirstOrDefaultAsync(
            s => s.UserKinkCheclistId == checklistId
                 && s.IsActive
                 && s.RevokedAtUtc == null
                 && (s.ExpiresAtUtc == null || s.ExpiresAtUtc > now),
            cancellationToken);
    }

    /// <inheritdoc />
    public Task<UserKinkChecklistShare?> GetActiveByUserKinkIdAsync(
        long userKinkId,
        CancellationToken cancellationToken = default)
    {
        if (userKinkId <= 0)
        {
            return Task.FromResult<UserKinkChecklistShare?>(null);
        }

        var now = DateTime.UtcNow;
        return _dbSet
            .OrderByDescending(s => s.UpdatedAt)
            .FirstOrDefaultAsync(
                s => s.UserKinkId == userKinkId
                     && s.IsActive
                     && s.RevokedAtUtc == null
                     && (s.ExpiresAtUtc == null || s.ExpiresAtUtc > now),
                cancellationToken);
    }

    /// <inheritdoc />
    public async Task<(UserKinkChecklistShare Share, UserKinkCheclist Checklist)?> GetActiveWithChecklistByTokenAsync(
        Guid shareToken,
        CancellationToken cancellationToken = default)
    {
        if (shareToken == Guid.Empty)
        {
            return null;
        }

        var now = DateTime.UtcNow;
        var share = await _dbSet
            .AsNoTrackingWithIdentityResolution()
            .Include(s => s.UserKinkCheclist)
            .ThenInclude(c => c.UserKink)
            .FirstOrDefaultAsync(
                s => s.ShareToken == shareToken
                     && s.IsActive
                     && s.RevokedAtUtc == null
                     && (s.ExpiresAtUtc == null || s.ExpiresAtUtc > now)
                     && s.UserKinkCheclist.IsActive
                     && s.UserKinkCheclist.Status == ChecklistCompletionStatus.Completed,
                cancellationToken);

        if (share is null)
        {
            return null;
        }

        return (share, share.UserKinkCheclist);
    }

    /// <inheritdoc />
    public async Task<IReadOnlyList<Guid>> RevokeAllActiveByUserKinkIdAsync(
        long userKinkId,
        CancellationToken cancellationToken = default)
    {
        if (userKinkId <= 0)
        {
            return Array.Empty<Guid>();
        }

        var now = DateTime.UtcNow;
        var actives = await _dbSet
            .Where(s => s.UserKinkId == userKinkId
                        && s.IsActive
                        && s.RevokedAtUtc == null)
            .ToListAsync(cancellationToken);

        if (actives.Count == 0)
        {
            return Array.Empty<Guid>();
        }

        var tokens = new List<Guid>(actives.Count);
        foreach (var share in actives)
        {
            tokens.Add(share.ShareToken);
            share.IsActive = false;
            share.RevokedAtUtc = now;
            share.UpdateTimestamp();
        }

        await _context.SaveChangesAsync(cancellationToken);
        return tokens;
    }

    /// <inheritdoc />
    public async Task<Guid?> RevokeActiveByChecklistIdAsync(
        long checklistId,
        CancellationToken cancellationToken = default)
    {
        if (checklistId <= 0)
        {
            return null;
        }

        var share = await GetActiveByChecklistIdAsync(checklistId, cancellationToken);
        if (share is null)
        {
            return null;
        }

        var token = share.ShareToken;
        share.IsActive = false;
        share.RevokedAtUtc = DateTime.UtcNow;
        share.UpdateTimestamp();
        await _context.SaveChangesAsync(cancellationToken);
        return token;
    }
}
