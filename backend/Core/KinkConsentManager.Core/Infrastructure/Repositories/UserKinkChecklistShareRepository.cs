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
    public Task<UserKinkChecklistShare?> GetLatestByUserKinkIdAsync(
        long userKinkId,
        CancellationToken cancellationToken = default)
    {
        if (userKinkId <= 0)
        {
            return Task.FromResult<UserKinkChecklistShare?>(null);
        }

        return _dbSet
            .OrderByDescending(s => s.UpdatedAt)
            .ThenByDescending(s => s.Id)
            .FirstOrDefaultAsync(s => s.UserKinkId == userKinkId, cancellationToken);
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
            .Include(s => s.UserKinkCheclist.UserKink)
            .FirstOrDefaultAsync(
                s => s.ShareToken == shareToken
                     && s.IsActive
                     && s.RevokedAtUtc == null
                     && (s.ExpiresAtUtc == null || s.ExpiresAtUtc > now)
                     && s.UserKinkCheclist.IsActive
                     && s.UserKinkCheclist.Status == ChecklistCompletionStatusType.Completed,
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

        var actives = await _dbSet
            .Where(s => s.UserKinkId == userKinkId
                        && s.IsActive
                        && s.RevokedAtUtc == null)
            .ToListAsync(cancellationToken);

        if (actives.Count == 0)
        {
            return Array.Empty<Guid>();
        }

        var tokens = actives.Select(s => s.ShareToken).ToList();
        _dbSet.RemoveRange(actives);
        await _context.SaveChangesAsync(cancellationToken);
        return tokens;
    }

    /// <inheritdoc />
    public async Task<IReadOnlyList<Guid>> ListAllTokensByChecklistIdAsync(
        long checklistId,
        CancellationToken cancellationToken = default)
    {
        if (checklistId <= 0)
        {
            return Array.Empty<Guid>();
        }

        return await _dbSet
            .AsNoTracking()
            .Where(s => s.UserKinkCheclistId == checklistId && s.ShareToken != Guid.Empty)
            .Select(s => s.ShareToken)
            .Distinct()
            .ToListAsync(cancellationToken);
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
        _dbSet.Remove(share);
        await _context.SaveChangesAsync(cancellationToken);
        return token;
    }

    /// <inheritdoc />
    public async Task<UserKinkChecklistShare?> UpdateMetadataAsync(
        long shareId,
        bool updateLabel,
        string? label,
        bool updateExpiresAt,
        DateTime? expiresAtUtc,
        DateTime updatedAtUtc,
        CancellationToken cancellationToken = default)
    {
        if (shareId <= 0)
        {
            return null;
        }

        if (_context.Database.IsRelational())
        {
            var query = _dbSet.Where(s => s.Id == shareId);
            int affected;
            if (updateLabel && updateExpiresAt)
            {
                affected = await query.ExecuteUpdateAsync(
                    s => s
                        .SetProperty(x => x.Label, label!)
                        .SetProperty(x => x.ExpiresAtUtc, expiresAtUtc)
                        .SetProperty(x => x.UpdatedAt, updatedAtUtc),
                    cancellationToken);
            }
            else if (updateLabel)
            {
                affected = await query.ExecuteUpdateAsync(
                    s => s
                        .SetProperty(x => x.Label, label!)
                        .SetProperty(x => x.UpdatedAt, updatedAtUtc),
                    cancellationToken);
            }
            else if (updateExpiresAt)
            {
                affected = await query.ExecuteUpdateAsync(
                    s => s
                        .SetProperty(x => x.ExpiresAtUtc, expiresAtUtc)
                        .SetProperty(x => x.UpdatedAt, updatedAtUtc),
                    cancellationToken);
            }
            else
            {
                affected = await query.ExecuteUpdateAsync(
                    s => s.SetProperty(x => x.UpdatedAt, updatedAtUtc),
                    cancellationToken);
            }

            if (affected == 0)
            {
                return null;
            }

            // O commit já aconteceu: o cancelamento da requisição não pode impedir a invalidação do cache.
            return await _dbSet
                .AsNoTracking()
                .FirstOrDefaultAsync(s => s.Id == shareId, CancellationToken.None);
        }

        var tracked = _context.ChangeTracker
            .Entries<UserKinkChecklistShare>()
            .FirstOrDefault(e => e.Entity.Id == shareId);
        if (tracked is not null)
        {
            await tracked.ReloadAsync(cancellationToken);
        }

        var entity = await _dbSet.FirstOrDefaultAsync(s => s.Id == shareId, cancellationToken);
        if (entity is null)
        {
            return null;
        }

        if (updateLabel)
        {
            entity.Label = label!;
        }

        if (updateExpiresAt)
        {
            entity.ExpiresAtUtc = expiresAtUtc;
        }

        entity.UpdatedAt = updatedAtUtc;
        await _context.SaveChangesAsync(cancellationToken);
        return entity;
    }
}
