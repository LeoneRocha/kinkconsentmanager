using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.EntityFrameworkCore.Repositories;

namespace KinkConsentManager.Core.Infrastructure.Repositories;

/// <summary>
/// Repositório EF Core para persistência 1:1 do checklist on-line em <c>kink_consent.UserKinkCheclists</c>.
/// Sem acoplamento a cache — apenas consultas e mutações no banco.
/// </summary>
public sealed class UserKinkChecklistRepository
    : GenericRepository<UserKinkCheclist, KinkConsentManagerDbContext>, IUserKinkChecklistRepository
{
    /// <summary>
    /// Inicializa uma nova instância de <see cref="UserKinkChecklistRepository"/>.
    /// </summary>
    /// <param name="dbScope">Escopo EF Core do contexto <see cref="KinkConsentManagerDbContext"/>.</param>
    /// <param name="logger">Logger transversal da aplicação.</param>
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

        // Tracking necessário: Version é concurrency token e Upsert/Share mutam a mesma instância
        // (AsNoTracking + Version++ antes de UpdateAsync faz o WHERE usar a versão já incrementada → 409).
        return _dbSet.FirstOrDefaultAsync(c => c.UserKinkId == userKinkId, cancellationToken);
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

        // Somente leitura pública com Include: IdentityResolution evita instâncias duplicadas no grafo.
        return _dbSet.AsNoTrackingWithIdentityResolution()
            .Include(c => c.UserKink)
            .FirstOrDefaultAsync(
                c => c.ShareToken == shareToken
                     && c.IsActive
                     && c.IsShareEnabled
                     && c.Status == ChecklistCompletionStatus.Completed,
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

        // Tracking obrigatório para Remove (evita conflito de identidade com instâncias detached).
        var existing = await _dbSet.FirstOrDefaultAsync(c => c.UserKinkId == userKinkId, cancellationToken);
        if (existing is null)
        {
            return (false, null);
        }

        var shareToken = existing.ShareToken;
        _dbSet.Remove(existing);
        await _context.SaveChangesAsync(cancellationToken);

        return (true, shareToken);
    }
}
