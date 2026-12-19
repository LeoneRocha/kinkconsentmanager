using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.EntityFrameworkCore.Repositories;

namespace KinkConsentManager.Core.Infrastructure.Repositories;

/// <summary>
/// Repositório puro de acesso EF Core para <see cref="UserKink"/>.
/// </summary>
public sealed class UserKinkRepository
    : GenericRepository<UserKink, KinkConsentManagerDbContext>, IUserKinkRepository
{
    /// <summary>
    /// Inicializa uma nova instância de <see cref="UserKinkRepository"/>.
    /// </summary>
    /// <param name="dbScope">Escopo EF Core do contexto <see cref="KinkConsentManagerDbContext"/>.</param>
    /// <param name="logger">Logger transversal da aplicação.</param>
    public UserKinkRepository(
        IKinkConsentManagerDbScope dbScope,
        IAppLogger logger)
        : base(dbScope, logger)
    {
    }

    /// <inheritdoc />
    public async Task<UserKink?> GetByLoginBlindIndexesAsync(
        IReadOnlyCollection<string> blindIndexes,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(blindIndexes);
        if (blindIndexes.Count == 0)
        {
            return null;
        }

        return await _dbSet.AsNoTrackingWithIdentityResolution()
            .Include(u => u.ExternalLogins)
            .Include(u => u.AcceptedTerm)
            .FirstOrDefaultAsync(
                u => u.LoginBlindIndex != null && blindIndexes.Contains(u.LoginBlindIndex),
                cancellationToken);
    }

    /// <inheritdoc />
    public async Task<UserKink?> GetByEmailHashesAsync(
        IReadOnlyCollection<string> pepperedHashes,
        string legacyEmailHash,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(pepperedHashes);

        if (pepperedHashes.Count > 0)
        {
            var byPepper = await _dbSet.AsNoTrackingWithIdentityResolution()
                .Include(u => u.ExternalLogins)
                .Include(u => u.AcceptedTerm)
                .FirstOrDefaultAsync(
                    u => u.EmailHashPeppered != null && pepperedHashes.Contains(u.EmailHashPeppered),
                    cancellationToken);
            if (byPepper is not null)
            {
                return byPepper;
            }
        }

        if (string.IsNullOrWhiteSpace(legacyEmailHash))
        {
            return null;
        }

        return await _dbSet.AsNoTrackingWithIdentityResolution()
            .Include(u => u.ExternalLogins)
            .Include(u => u.AcceptedTerm)
            .FirstOrDefaultAsync(u => u.EmailHash == legacyEmailHash, cancellationToken);
    }

    /// <inheritdoc />
    public Task<bool> LoginBlindIndexExistsAsync(
        IReadOnlyCollection<string> blindIndexes,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(blindIndexes);
        if (blindIndexes.Count == 0)
        {
            return Task.FromResult(false);
        }

        return _dbSet.AnyAsync(
            u => u.LoginBlindIndex != null && blindIndexes.Contains(u.LoginBlindIndex),
            cancellationToken);
    }

    /// <inheritdoc />
    public Task<bool> ActiveLoginBlindIndexExistsAsync(
        IReadOnlyCollection<string> blindIndexes,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(blindIndexes);
        if (blindIndexes.Count == 0)
        {
            return Task.FromResult(false);
        }

        return _dbSet.AnyAsync(
            u => u.IsActive
                 && u.LoginBlindIndex != null
                 && blindIndexes.Contains(u.LoginBlindIndex),
            cancellationToken);
    }

    /// <inheritdoc />
    public Task<bool> EmailHashExistsAsync(
        IReadOnlyCollection<string> pepperedHashes,
        string legacyEmailHash,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(pepperedHashes);
        var hasLegacy = !string.IsNullOrWhiteSpace(legacyEmailHash);
        var hasPeppered = pepperedHashes.Count > 0;

        if (!hasLegacy && !hasPeppered)
        {
            return Task.FromResult(false);
        }

        return _dbSet.AnyAsync(
            u => (hasLegacy && u.EmailHash == legacyEmailHash)
                 || (hasPeppered && u.EmailHashPeppered != null && pepperedHashes.Contains(u.EmailHashPeppered)),
            cancellationToken);
    }

    /// <inheritdoc />
    public Task<bool> ActiveEmailHashExistsAsync(
        IReadOnlyCollection<string> pepperedHashes,
        string legacyEmailHash,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(pepperedHashes);
        var hasLegacy = !string.IsNullOrWhiteSpace(legacyEmailHash);
        var hasPeppered = pepperedHashes.Count > 0;

        if (!hasLegacy && !hasPeppered)
        {
            return Task.FromResult(false);
        }

        return _dbSet.AnyAsync(
            u => u.IsActive
                 && ((hasLegacy && u.EmailHash == legacyEmailHash)
                     || (hasPeppered && u.EmailHashPeppered != null && pepperedHashes.Contains(u.EmailHashPeppered))),
            cancellationToken);
    }

    /// <inheritdoc />
    public async Task<UserKink?> GetByIdWithExternalLoginsAsync(long userKinkId, CancellationToken cancellationToken = default)
    {
        if (userKinkId <= 0)
        {
            return null;
        }

        // AsNoTrackingWithIdentityResolution: UpdateAsync do GenericRepository anexa via _dbSet.Update.
        return await _dbSet.AsNoTrackingWithIdentityResolution()
            .Include(u => u.ExternalLogins)
            .Include(u => u.AcceptedTerm)
            .FirstOrDefaultAsync(u => u.Id == userKinkId, cancellationToken);
    }

    /// <inheritdoc />
    public async Task<UserKink?> GetByActivationTokenHashAsync(
        string activationTokenHash,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(activationTokenHash))
        {
            return null;
        }

        // AsNoTracking: UpdateAsync do GenericRepository anexa via _dbSet.Update.
        return await _dbSet.AsNoTracking()
            .FirstOrDefaultAsync(u => u.ActivationTokenHash == activationTokenHash, cancellationToken);
    }

    /// <inheritdoc />
    public async Task<IReadOnlyList<Guid>> HardDeleteWithCascadeAsync(
        long userKinkId,
        CancellationToken cancellationToken = default)
    {
        if (userKinkId <= 0)
        {
            return Array.Empty<Guid>();
        }

        IReadOnlyList<Guid> shareTokens = Array.Empty<Guid>();
        UserKinkAcceptedTerm? acceptedTerm = null;

        try
        {
            // Bloqueia a linha do usuário: um aceite gravado ou atualizado durante a exclusão não se perde na cascata
            // (a gravação do aceite usa o mesmo bloqueio e espera esta transação terminar).
            await UserKinkRowLock.RunAsync(
                _context,
                userKinkId,
                async token =>
                {
                    var staged = await StageHardDeleteAsync(userKinkId, token);
                    if (staged is null)
                    {
                        return true;
                    }

                    (shareTokens, acceptedTerm) = staged.Value;
                    await _context.SaveChangesAsync(token);
                    return true;
                },
                cancellationToken);
        }
        catch (DbUpdateException)
        {
            // Exclusão concorrente: só é "já feito" se a conta comprovadamente não existe mais; qualquer outro erro sobe.
            _context.ChangeTracker.Clear();
            var accountStillExists = await _dbSet.AsNoTracking()
                .AnyAsync(u => u.Id == userKinkId, cancellationToken);
            if (accountStillExists)
            {
                throw;
            }

            // A conta sumiu, mas a prova do aceite nunca pode se perder: se o arquivo não existe, grava a cópia já montada.
            if (acceptedTerm is not null && !await AcceptedTermArchiving.IsArchivedAsync(_context, acceptedTerm, cancellationToken))
            {
                await _context.Set<UserKinkAcceptedTermArchive>()
                    .AddAsync(AcceptedTermArchiving.BuildArchive(acceptedTerm, TermsArchiveReasonType.AccountDeleted), cancellationToken);
                await _context.SaveChangesAsync(cancellationToken);
            }
        }

        return shareTokens;
    }

    private async Task<(IReadOnlyList<Guid> ShareTokens, UserKinkAcceptedTerm? AcceptedTerm)?> StageHardDeleteAsync(
        long userKinkId,
        CancellationToken cancellationToken)
    {
        var user = await _dbSet
            .Include(u => u.Profile)
            .Include(u => u.Checklists)
                .ThenInclude(c => c.Shares)
            .Include(u => u.RefreshTokens)
            .Include(u => u.ExternalLogins)
            .Include(u => u.AcceptedTerm)
            .AsSplitQuery()
            .FirstOrDefaultAsync(u => u.Id == userKinkId, cancellationToken);

        if (user is null)
        {
            return null;
        }

        var sharesByUser = await _context.Set<UserKinkChecklistShare>()
            .Where(s => s.UserKinkId == userKinkId)
            .ToListAsync(cancellationToken);

        var allShares = user.Checklists
            .SelectMany(c => c.Shares)
            .Concat(sharesByUser)
            .DistinctBy(s => s.Id)
            .ToList();

        var shareTokens = allShares
            .Select(s => s.ShareToken)
            .Where(token => token != Guid.Empty)
            .Distinct()
            .ToList();

        // Remoção explícita além do ON DELETE CASCADE no PostgreSQL garante zero residuais também no EF InMemory.
        if (allShares.Count > 0)
        {
            _context.Set<UserKinkChecklistShare>().RemoveRange(allShares);
        }

        if (user.Checklists.Count > 0)
        {
            _context.Set<UserKinkCheclist>().RemoveRange(user.Checklists);
        }

        if (user.RefreshTokens.Count > 0)
        {
            _context.Set<UserKinkRefreshToken>().RemoveRange(user.RefreshTokens);
        }

        if (user.ExternalLogins.Count > 0)
        {
            _context.Set<UserKinkExternalLogin>().RemoveRange(user.ExternalLogins);
        }

        var acceptedTerm = user.AcceptedTerm;
        if (acceptedTerm is not null)
        {
            // Exceção documentada à R-GOV-ACCOUNT-DELETION: a prova do aceite é copiada (no mesmo SaveChanges) antes da remoção.
            await AcceptedTermArchiving.StageArchiveAsync(
                _context, acceptedTerm, TermsArchiveReasonType.AccountDeleted, cancellationToken);
            _context.Set<UserKinkAcceptedTerm>().Remove(acceptedTerm);
        }

        if (user.Profile is not null)
        {
            _context.Set<UserKinkProfile>().Remove(user.Profile);
        }

        _dbSet.Remove(user);
        return (shareTokens, acceptedTerm);
    }
}
