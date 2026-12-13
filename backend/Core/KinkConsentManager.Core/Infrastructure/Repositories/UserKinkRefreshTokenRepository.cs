using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.EntityFrameworkCore.Repositories;

namespace KinkConsentManager.Core.Infrastructure.Repositories;

/// <summary>
/// Repositório puro de acesso EF Core para refresh tokens com suporte a carregamento de usuário e revogação em lote por sessão.
/// </summary>
public sealed class UserKinkRefreshTokenRepository
    : GenericRepository<UserKinkRefreshToken, KinkConsentManagerDbContext>, IUserKinkRefreshTokenRepository
{
    /// <summary>
    /// Inicializa uma nova instância de <see cref="UserKinkRefreshTokenRepository"/>.
    /// </summary>
    /// <param name="dbScope">Escopo EF Core do contexto <see cref="KinkConsentManagerDbContext"/>.</param>
    /// <param name="logger">Logger transversal da aplicação.</param>
    public UserKinkRefreshTokenRepository(
        IKinkConsentManagerDbScope dbScope,
        IAppLogger logger)
        : base(dbScope, logger)
    {
    }

    /// <inheritdoc />
    public async Task<UserKinkRefreshToken?> GetByTokenHashAsync(string tokenHash, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(tokenHash))
        {
            return null;
        }

        // Include de UserKink + ExternalLogins + AcceptedTerm: IdentityResolution mantém grafo coerente sem change tracker.
        // Mutações posteriores usam UpdateAsync (_dbSet.Update).
        return await _dbSet
            .AsNoTrackingWithIdentityResolution()
            .Include(t => t.UserKink.ExternalLogins)
            .Include(t => t.UserKink.AcceptedTerm)
            .FirstOrDefaultAsync(t => t.TokenHash == tokenHash, cancellationToken);
    }

    /// <inheritdoc />
    public Task RevokeAllActiveByUserKinkIdAsync(
        long userKinkId,
        DateTime revokedAtUtc,
        CancellationToken cancellationToken = default) =>
        RevokeAllActiveExceptAsync(userKinkId, null, revokedAtUtc, cancellationToken);

    /// <inheritdoc />
    public async Task RevokeAllActiveExceptAsync(
        long userKinkId,
        string? exceptTokenHash,
        DateTime revokedAtUtc,
        CancellationToken cancellationToken = default)
    {
        var keepHash = string.IsNullOrWhiteSpace(exceptTokenHash) ? null : exceptTokenHash;

        // Tracking obrigatório: mutação in-place + SaveChangesAsync (sem UpdateAsync por item).
        var query = _dbSet
            .Where(t => t.UserKinkId == userKinkId && t.IsActive && t.RevokedAtUtc == null);

        if (keepHash is not null)
        {
            query = query.Where(t => t.TokenHash != keepHash);
        }

        var activeTokens = await query.ToListAsync(cancellationToken);

        if (activeTokens.Count == 0)
        {
            return;
        }

        foreach (var token in activeTokens)
        {
            token.RevokedAtUtc = revokedAtUtc;
            token.Deactivate();
        }

        await _context.SaveChangesAsync(cancellationToken);
    }

    /// <inheritdoc />
    public async Task<int> DeleteExpiredBeforeAsync(
        DateTime cutoffUtc,
        int batchSize,
        CancellationToken cancellationToken = default)
    {
        var safeBatch = batchSize > 0 ? batchSize : 500;

        var ids = await _dbSet
            .AsNoTracking()
            .Where(t => t.ExpiresAtUtc < cutoffUtc)
            .OrderBy(t => t.ExpiresAtUtc)
            .Select(t => t.Id)
            .Take(safeBatch)
            .ToListAsync(cancellationToken);

        return await DeleteByIdsAsync(ids, cancellationToken);
    }

    /// <inheritdoc />
    public async Task<int> DeleteInactiveAndExcessAsync(
        DateTime expiredCutoffUtc,
        DateTime revokedCutoffUtc,
        int maxRetainedRevokedPerUser,
        int maxActiveTokensPerUser,
        int batchSize,
        CancellationToken cancellationToken = default)
    {
        var safeBatch = batchSize > 0 ? batchSize : 500;

        var idsToDelete = await _dbSet
            .AsNoTracking()
            .Where(t =>
                t.ExpiresAtUtc <= expiredCutoffUtc ||
                (t.RevokedAtUtc != null && t.RevokedAtUtc < revokedCutoffUtc) ||
                (!t.IsActive && t.UpdatedAt < revokedCutoffUtc))
            .OrderBy(t => t.ExpiresAtUtc)
            .Select(t => t.Id)
            .Take(safeBatch)
            .ToListAsync(cancellationToken);

        if (maxRetainedRevokedPerUser > 0 && idsToDelete.Count < safeBatch)
        {
            var excessRevoked = await FindExcessIdsByGroupAsync(
                _dbSet.AsNoTracking().Where(t =>
                    (t.RevokedAtUtc != null || !t.IsActive) &&
                    !idsToDelete.Contains(t.Id)),
                t => new TokenSortCandidate(t.Id, t.UserKinkId, t.RevokedAtUtc ?? t.UpdatedAt),
                maxRetainedRevokedPerUser,
                safeBatch - idsToDelete.Count,
                cancellationToken);
            idsToDelete.AddRange(excessRevoked);
        }

        if (maxActiveTokensPerUser > 0 && idsToDelete.Count < safeBatch)
        {
            var excessActive = await FindExcessIdsByGroupAsync(
                _dbSet.AsNoTracking().Where(t =>
                    t.IsActive &&
                    t.RevokedAtUtc == null &&
                    t.ExpiresAtUtc > expiredCutoffUtc &&
                    !idsToDelete.Contains(t.Id)),
                t => new TokenSortCandidate(t.Id, t.UserKinkId, t.CreatedAt),
                maxActiveTokensPerUser,
                safeBatch - idsToDelete.Count,
                cancellationToken);
            idsToDelete.AddRange(excessActive);
        }

        return await DeleteByIdsAsync(idsToDelete, cancellationToken);
    }

    /// <inheritdoc />
    public async Task<int> TrimExcessActiveByUserAsync(
        long userKinkId,
        int maxActiveTokens,
        DateTime utcNow,
        CancellationToken cancellationToken = default)
    {
        if (maxActiveTokens <= 0)
        {
            return 0;
        }

        var excessIds = await _dbSet
            .AsNoTracking()
            .Where(t =>
                t.UserKinkId == userKinkId &&
                t.IsActive &&
                t.RevokedAtUtc == null &&
                t.ExpiresAtUtc > utcNow)
            .OrderByDescending(t => t.CreatedAt)
            .ThenByDescending(t => t.Id)
            .Skip(maxActiveTokens)
            .Select(t => t.Id)
            .ToListAsync(cancellationToken);

        return await DeleteByIdsAsync(excessIds, cancellationToken);
    }

    private sealed record TokenSortCandidate(long Id, long UserKinkId, DateTime SortUtc);

    private static async Task<List<long>> FindExcessIdsByGroupAsync(
        IQueryable<UserKinkRefreshToken> baseQuery,
        System.Linq.Expressions.Expression<Func<UserKinkRefreshToken, TokenSortCandidate>> selector,
        int maxRetainedPerUser,
        int remainingCapacity,
        CancellationToken cancellationToken)
    {
        var overloadedUserIds = await baseQuery
            .GroupBy(t => t.UserKinkId)
            .Where(g => g.Count() > maxRetainedPerUser)
            .Select(g => g.Key)
            .Take(50)
            .ToListAsync(cancellationToken);

        if (overloadedUserIds.Count == 0)
        {
            return [];
        }

        var candidateRows = await baseQuery
            .Where(t => overloadedUserIds.Contains(t.UserKinkId))
            .Select(selector)
            .ToListAsync(cancellationToken);

        var excessIds = new List<long>();
        foreach (var group in candidateRows.GroupBy(r => r.UserKinkId))
        {
            var toDrop = group
                .OrderByDescending(r => r.SortUtc)
                .ThenByDescending(r => r.Id)
                .Skip(maxRetainedPerUser)
                .Select(r => r.Id);

            foreach (var id in toDrop)
            {
                excessIds.Add(id);
                if (excessIds.Count >= remainingCapacity)
                {
                    return excessIds;
                }
            }
        }

        return excessIds;
    }

    private async Task<int> DeleteByIdsAsync(List<long> ids, CancellationToken cancellationToken)
    {
        if (ids.Count == 0)
        {
            return 0;
        }

        if (_context.Database.IsRelational())
        {
            return await _dbSet
                .Where(t => ids.Contains(t.Id))
                .ExecuteDeleteAsync(cancellationToken);
        }

        var entities = await _dbSet
            .Where(t => ids.Contains(t.Id))
            .ToListAsync(cancellationToken);

        if (entities.Count == 0)
        {
            return 0;
        }

        _dbSet.RemoveRange(entities);
        await _context.SaveChangesAsync(cancellationToken);
        return entities.Count;
    }
}
