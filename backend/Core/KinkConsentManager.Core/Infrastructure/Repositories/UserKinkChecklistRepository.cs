using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.EntityFrameworkCore.Repositories;

namespace KinkConsentManager.Core.Infrastructure.Repositories;

/// <summary>
/// Repositório EF Core para persistência do checklist on-line em <c>kink_consent.UserKinkCheclists</c>.
/// Sem acoplamento a cache — apenas consultas e mutações no banco.
/// </summary>
public sealed class UserKinkChecklistRepository
    : GenericRepository<UserKinkCheclist, KinkConsentManagerDbContext>, IUserKinkChecklistRepository
{
    /// <summary>
    /// Inicializa uma nova instância de <see cref="UserKinkChecklistRepository"/>.
    /// </summary>
    public UserKinkChecklistRepository(
        IKinkConsentManagerDbScope dbScope,
        IAppLogger logger)
        : base(dbScope, logger)
    {
    }

    /// <inheritdoc />
    public Task<UserKinkCheclist?> GetByUserKinkIdAsync(long userKinkId, CancellationToken cancellationToken = default)
    {
        if (userKinkId <= 0)
        {
            return Task.FromResult<UserKinkCheclist?>(null);
        }

        // Tracking necessário: Version é concurrency token e Upsert/Share mutam a mesma instância.
        return _dbSet.FirstOrDefaultAsync(
            c => c.UserKinkId == userKinkId && c.IsCurrent && c.IsActive,
            cancellationToken);
    }

    /// <inheritdoc />
    public async Task<IReadOnlyList<long>> ListIdsAfterAsync(
        long afterId,
        int take,
        CancellationToken cancellationToken = default)
    {
        if (take <= 0)
        {
            return Array.Empty<long>();
        }

        return await _dbSet.AsNoTracking()
            .Where(c => c.Id > afterId)
            .OrderBy(c => c.Id)
            .Select(c => c.Id)
            .Take(take)
            .ToListAsync(cancellationToken);
    }

    /// <inheritdoc />
    public Task<int> CountActiveByUserKinkIdAsync(long userKinkId, CancellationToken cancellationToken = default)
    {
        if (userKinkId <= 0)
        {
            return Task.FromResult(0);
        }

        return _dbSet.CountAsync(c => c.UserKinkId == userKinkId && c.IsActive, cancellationToken);
    }

    /// <inheritdoc />
    public async Task<IReadOnlyList<UserKinkCheclist>> ListActiveByUserKinkIdAsync(
        long userKinkId,
        CancellationToken cancellationToken = default)
    {
        if (userKinkId <= 0)
        {
            return Array.Empty<UserKinkCheclist>();
        }

        return await _dbSet.AsNoTracking()
            .Where(c => c.UserKinkId == userKinkId && c.IsActive)
            .OrderByDescending(c => c.IsCurrent)
            .ThenByDescending(c => c.UpdatedAt)
            .ToListAsync(cancellationToken);
    }

    /// <inheritdoc />
    public Task<UserKinkCheclist?> GetByShareTokenAsync(
        Guid shareToken,
        CancellationToken cancellationToken = default)
    {
        if (shareToken == Guid.Empty)
        {
            return Task.FromResult<UserKinkCheclist?>(null);
        }

        var now = DateTime.UtcNow;
        return _dbSet.AsNoTrackingWithIdentityResolution()
            .Include(c => c.UserKink)
            .Include(c => c.Shares)
            .FirstOrDefaultAsync(
                c => c.IsActive
                     && c.Status == ChecklistCompletionStatusType.Completed
                     && c.Shares.Any(s =>
                         s.ShareToken == shareToken
                         && s.IsActive
                         && s.RevokedAtUtc == null
                         && (s.ExpiresAtUtc == null || s.ExpiresAtUtc > now)),
                cancellationToken);
    }

    /// <inheritdoc />
    public async Task<(bool Deleted, Guid? ShareToken)> DeleteByUserKinkIdAsync(
        long userKinkId,
        CancellationToken cancellationToken = default)
    {
        if (userKinkId <= 0)
        {
            return (false, null);
        }

        var existing = await _dbSet.FirstOrDefaultAsync(
            c => c.UserKinkId == userKinkId && c.IsCurrent && c.IsActive,
            cancellationToken);
        if (existing is null)
        {
            return (false, null);
        }

        var shareToken = await _context.Set<UserKinkChecklistShare>()
            .Where(s => s.UserKinkCheclistId == existing.Id && s.IsActive && s.ShareToken != Guid.Empty)
            .Select(s => (Guid?)s.ShareToken)
            .FirstOrDefaultAsync(cancellationToken);
        _dbSet.Remove(existing);
        await _context.SaveChangesAsync(cancellationToken);

        return (true, shareToken);
    }

    /// <inheritdoc />
    public async Task<IReadOnlyList<Guid>> DeleteAllByUserKinkIdAsync(
        long userKinkId,
        CancellationToken cancellationToken = default)
    {
        if (userKinkId <= 0)
        {
            return Array.Empty<Guid>();
        }

        var existing = await _dbSet
            .Where(c => c.UserKinkId == userKinkId)
            .ToListAsync(cancellationToken);
        if (existing.Count == 0)
        {
            return Array.Empty<Guid>();
        }

        var checklistIds = existing.Select(c => c.Id).ToList();
        var shareTokens = await _context.Set<UserKinkChecklistShare>()
            .Where(s => checklistIds.Contains(s.UserKinkCheclistId) && s.ShareToken != Guid.Empty)
            .Select(s => s.ShareToken)
            .Distinct()
            .ToListAsync(cancellationToken);

        _dbSet.RemoveRange(existing);
        await _context.SaveChangesAsync(cancellationToken);
        return shareTokens;
    }

    /// <inheritdoc />
    public async Task ClearCurrentFlagsAsync(long userKinkId, CancellationToken cancellationToken = default)
    {
        if (userKinkId <= 0)
        {
            return;
        }

        var currents = await _dbSet
            .Where(c => c.UserKinkId == userKinkId && c.IsCurrent)
            .ToListAsync(cancellationToken);

        foreach (var item in currents)
        {
            item.IsCurrent = false;
            item.UpdateTimestamp();
        }

        if (currents.Count > 0)
        {
            await _context.SaveChangesAsync(cancellationToken);
        }
    }

    /// <inheritdoc />
    public async Task UpdateConvertedAnswersAsync(UserKinkCheclist entity, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(entity);

        // Sem UpdateTimestamp/UpdateAsync da base: preserva UpdatedAt, Version e ClientUpdatedAtUtc.
        if (_context.Entry(entity).State == EntityState.Detached)
        {
            _dbSet.Attach(entity);
            _context.Entry(entity).Property(c => c.AnswersJsonProtected).IsModified = true;
            _context.Entry(entity).Property(c => c.PayloadFormat).IsModified = true;
            _context.Entry(entity).Property(c => c.KekVersion).IsModified = true;
            _context.Entry(entity).Property(c => c.PayloadId).IsModified = true;
        }

        await _context.SaveChangesAsync(cancellationToken);
    }
}
