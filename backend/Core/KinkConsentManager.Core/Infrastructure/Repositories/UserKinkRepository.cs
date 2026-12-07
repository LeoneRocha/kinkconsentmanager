using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Security;
using KinkConsentManager.Core.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Domain.ValueObjects;
using SmartCoreHub.Core.SDK.EntityFrameworkCore.Repositories;

namespace KinkConsentManager.Core.Infrastructure.Repositories;

/// <summary>
/// Repositório de usuários suportando autenticação dual (Login ou Email) case-insensitive no PostgreSQL.
/// </summary>
public sealed class UserKinkRepository
    : GenericRepository<UserKink, KinkConsentManagerDbContext>, IUserKinkRepository
{
    /// <summary>
    /// Inicializa uma nova instância de <see cref="UserKinkRepository"/>.
    /// </summary>
    /// <param name="dbScope">Escopo EF Core do contexto <see cref="KinkConsentManagerDbContext"/>.</param>
    /// <param name="logger">Logger transversal da aplicação.</param>
    public UserKinkRepository(IKinkConsentManagerDbScope dbScope, IAppLogger logger)
        : base(dbScope, logger)
    {
    }

    /// <inheritdoc />
    public Task<UserKink?> GetByLoginAsync(string login, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(login))
        {
            return Task.FromResult<UserKink?>(null);
        }

        var normalized = login.Trim().ToLowerInvariant();
        // AsNoTrackingWithIdentityResolution: mantém ExternalLogins para LinkedProviders; UpdateAsync anexa via _dbSet.Update.
        return _dbSet.AsNoTrackingWithIdentityResolution()
            .Include(u => u.ExternalLogins)
            .FirstOrDefaultAsync(u => u.NormalizedLogin == normalized, cancellationToken);
    }

    /// <inheritdoc />
    public Task<UserKink?> GetByEmailAsync(Email email, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(email);
        var emailHash = EmailHashHelper.ComputeHash(email);
        return _dbSet.AsNoTrackingWithIdentityResolution()
            .Include(u => u.ExternalLogins)
            .FirstOrDefaultAsync(u => u.EmailHash == emailHash, cancellationToken);
    }

    /// <inheritdoc />
    public async Task<UserKink?> GetByLoginOrEmailAsync(string loginOrEmail, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(loginOrEmail))
        {
            return null;
        }

        var trimmed = loginOrEmail.Trim();

        // Como Login nunca aceita '@', a presença de '@' identifica e-mail deterministicamente.
        if (trimmed.Contains('@'))
        {
            if (!TryCreateEmail(trimmed, out var email))
            {
                // Evita exceção 500 caso o usuário informe um e-mail malformado contendo '@'.
                return null;
            }

            return await GetByEmailAsync(email!, cancellationToken);
        }

        return await GetByLoginAsync(trimmed, cancellationToken);
    }

    /// <inheritdoc />
    public Task<bool> LoginExistsAsync(string login, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(login))
        {
            return Task.FromResult(false);
        }

        var normalized = login.Trim().ToLowerInvariant();
        // AnyAsync não materializa entidades; tracking não se aplica.
        return _dbSet.AnyAsync(u => u.NormalizedLogin == normalized, cancellationToken);
    }

    /// <inheritdoc />
    public Task<bool> EmailExistsAsync(Email email, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(email);
        var emailHash = EmailHashHelper.ComputeHash(email);
        return _dbSet.AnyAsync(u => u.EmailHash == emailHash, cancellationToken);
    }

    /// <inheritdoc />
    public Task<bool> ActiveLoginExistsAsync(string login, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(login))
        {
            return Task.FromResult(false);
        }

        var normalized = login.Trim().ToLowerInvariant();
        return _dbSet.AnyAsync(u => u.NormalizedLogin == normalized && u.IsActive, cancellationToken);
    }

    /// <inheritdoc />
    public Task<bool> ActiveEmailExistsAsync(Email email, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(email);
        var emailHash = EmailHashHelper.ComputeHash(email);
        return _dbSet.AnyAsync(u => u.EmailHash == emailHash && u.IsActive, cancellationToken);
    }

    /// <inheritdoc />
    public Task<UserKink?> GetByIdWithExternalLoginsAsync(long userKinkId, CancellationToken cancellationToken = default)
    {
        if (userKinkId <= 0)
        {
            return Task.FromResult<UserKink?>(null);
        }

        // AsNoTrackingWithIdentityResolution: UpdateAsync do GenericRepository anexa via _dbSet.Update.
        return _dbSet.AsNoTrackingWithIdentityResolution()
            .Include(u => u.ExternalLogins)
            .FirstOrDefaultAsync(u => u.Id == userKinkId, cancellationToken);
    }

    /// <inheritdoc />
    public Task<UserKink?> GetByActivationTokenHashAsync(
        string activationTokenHash,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(activationTokenHash))
        {
            return Task.FromResult<UserKink?>(null);
        }

        // AsNoTracking: UpdateAsync do GenericRepository anexa via _dbSet.Update.
        return _dbSet.AsNoTracking()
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

        var user = await _dbSet
            .Include(u => u.Profile)
            .Include(u => u.Checklists)
                .ThenInclude(c => c.Shares)
            .Include(u => u.RefreshTokens)
            .Include(u => u.ExternalLogins)
            .AsSplitQuery()
            .FirstOrDefaultAsync(u => u.Id == userKinkId, cancellationToken);

        if (user is null)
        {
            return Array.Empty<Guid>();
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
            .Concat(user.Checklists.Where(c => c.ShareToken.HasValue).Select(c => c.ShareToken!.Value))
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

        if (user.Profile is not null)
        {
            _context.Set<UserKinkProfile>().Remove(user.Profile);
        }

        _dbSet.Remove(user);
        await _context.SaveChangesAsync(cancellationToken);

        return shareTokens;
    }

    private static bool TryCreateEmail(string candidate, out Email? email)
    {
        try
        {
            email = new Email(candidate);
            return true;
        }
        catch (ArgumentException)
        {
            email = null;
            return false;
        }
    }
}
