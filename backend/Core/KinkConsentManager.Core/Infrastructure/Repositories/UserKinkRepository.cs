using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Security;
using KinkConsentManager.Core.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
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
    private readonly IIdentifierHasher? _hasher;
    private readonly IOptions<KcmProtectionOptions>? _protection;
    private readonly IProfilePayloadProtector? _profileProtector;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="UserKinkRepository"/>.
    /// </summary>
    /// <param name="dbScope">Escopo EF Core do contexto <see cref="KinkConsentManagerDbContext"/>.</param>
    /// <param name="logger">Logger transversal da aplicação.</param>
    /// <param name="hasher">Hasher com pepper (opcional; sem ele só o hash SHA-256 legado existe).</param>
    /// <param name="protection">Flags <c>KcmProtection</c> (opcional).</param>
    /// <param name="profileProtector">Protetor de envelope para <c>LoginProtected</c> (opcional).</param>
    public UserKinkRepository(
        IKinkConsentManagerDbScope dbScope,
        IAppLogger logger,
        IIdentifierHasher? hasher = null,
        IOptions<KcmProtectionOptions>? protection = null,
        IProfilePayloadProtector? profileProtector = null)
        : base(dbScope, logger)
    {
        _hasher = hasher;
        _protection = protection;
        _profileProtector = profileProtector;
    }

    private bool EmailPepperEnabled => _hasher is not null && _protection?.Value.EmailHash.Enabled == true;
    private bool LoginBlindIndexEnabled => _hasher is not null && _protection?.Value.Account.LoginBlindIndex == true;

    private string[] LoginBlindIndexes(string normalizedLogin) =>
        _hasher!.AvailableVersions
            .Select(v => _hasher.Compute(KeyPurposes.Login, normalizedLogin, v))
            .ToArray();

    /// <inheritdoc />
    public bool ApplyLoginProtection(UserKink user)
    {
        ArgumentNullException.ThrowIfNull(user);
        if (!LoginBlindIndexEnabled || string.IsNullOrWhiteSpace(user.NormalizedLogin))
        {
            return false;
        }

        if (user.PayloadId == Guid.Empty)
        {
            user.PayloadId = Guid.NewGuid();
        }

        var version = _hasher!.CurrentVersion;
        user.LoginBlindIndex = _hasher.Compute(KeyPurposes.Login, user.NormalizedLogin, version);
        user.LoginBlindIndexVersion = (short)version;

        if (_profileProtector is not null)
        {
            var context = new PayloadContext(PayloadContext.LoginKind, user.PayloadId, 0);
            user.LoginProtected = _profileProtector.ProtectText(user.Login, context, out var kekVersion);
            user.ProtectionFormat = 1;
            user.KekVersion = kekVersion;
        }

        user.LoginMigrationStatus = 1;
        return true;
    }

    /// <inheritdoc />
    public string ReadLogin(UserKink user)
    {
        ArgumentNullException.ThrowIfNull(user);
        if (user.LoginMigrationStatus == 1
            && !string.IsNullOrEmpty(user.LoginProtected)
            && _profileProtector is not null)
        {
            var context = new PayloadContext(PayloadContext.LoginKind, user.PayloadId, 0);
            return _profileProtector.UnprotectText(user.LoginProtected, context);
        }

        return user.Login;
    }

    private string[] PepperedEmailHashes(Email email) =>
        _hasher!.AvailableVersions
            .Select(v => _hasher.Compute(KeyPurposes.Email, email.Value, v))
            .ToArray();

    /// <inheritdoc />
    public bool ApplyEmailPepper(UserKink user, Email email)
    {
        ArgumentNullException.ThrowIfNull(user);
        ArgumentNullException.ThrowIfNull(email);
        if (!EmailPepperEnabled)
        {
            return false;
        }

        var version = _hasher!.CurrentVersion;
        user.EmailHashPeppered = _hasher.Compute(KeyPurposes.Email, email.Value, version);
        user.EmailHashPepperedVersion = (short)version;
        user.EmailHashMigrationStatus = 1;
        return true;
    }

    private async Task BackfillEmailPepperAsync(UserKink user, Email email, CancellationToken cancellationToken)
    {
        // Preenchimento preguiçoso (Onda 1): o e-mail em texto só existe agora, na requisição. A coluna legada não muda.
        ApplyEmailPepper(user, email);
        if (!_context.Database.IsRelational())
        {
            return;
        }

        var hash = user.EmailHashPeppered!;
        var version = user.EmailHashPepperedVersion;
        try
        {
            await _dbSet
                .Where(u => u.Id == user.Id && u.EmailHashPeppered == null)
                .ExecuteUpdateAsync(
                    s => s
                        .SetProperty(u => u.EmailHashPeppered, hash)
                        .SetProperty(u => u.EmailHashPepperedVersion, version)
                        .SetProperty(u => u.EmailHashMigrationStatus, (short)1),
                    cancellationToken);
        }
        catch (DbUpdateException)
        {
            // Colisão improvável no índice único do hash novo: mantém o legado e segue (status continua pendente).
            user.EmailHashPeppered = null;
            user.EmailHashPepperedVersion = null;
            user.EmailHashMigrationStatus = 0;
        }
    }

    /// <inheritdoc />
    public async Task<UserKink?> GetByLoginAsync(string login, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(login))
        {
            return null;
        }

        var normalized = login.Trim().ToLowerInvariant();
        if (LoginBlindIndexEnabled)
        {
            var indexes = LoginBlindIndexes(normalized);
            var byBlindIndex = await _dbSet.AsNoTrackingWithIdentityResolution()
                .Include(u => u.ExternalLogins)
                .FirstOrDefaultAsync(
                    u => u.LoginBlindIndex != null && indexes.Contains(u.LoginBlindIndex),
                    cancellationToken);
            if (byBlindIndex is not null)
            {
                return byBlindIndex;
            }
        }

        // AsNoTrackingWithIdentityResolution: mantém ExternalLogins para LinkedProviders; UpdateAsync anexa via _dbSet.Update.
        return await _dbSet.AsNoTrackingWithIdentityResolution()
            .Include(u => u.ExternalLogins)
            .FirstOrDefaultAsync(u => u.NormalizedLogin == normalized, cancellationToken);
    }

    /// <inheritdoc />
    public async Task<UserKink?> GetByEmailAsync(Email email, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(email);

        if (EmailPepperEnabled)
        {
            var peppered = PepperedEmailHashes(email);
            var byPepper = await _dbSet.AsNoTrackingWithIdentityResolution()
                .Include(u => u.ExternalLogins)
                .FirstOrDefaultAsync(
                    u => u.EmailHashPeppered != null && peppered.Contains(u.EmailHashPeppered),
                    cancellationToken);
            if (byPepper is not null)
            {
                return byPepper;
            }
        }

        var emailHash = EmailHashHelper.ComputeHash(email);
        var legacy = await _dbSet.AsNoTrackingWithIdentityResolution()
            .Include(u => u.ExternalLogins)
            .FirstOrDefaultAsync(u => u.EmailHash == emailHash, cancellationToken);

        if (legacy is not null && EmailPepperEnabled && legacy.EmailHashPeppered is null)
        {
            await BackfillEmailPepperAsync(legacy, email, cancellationToken);
        }

        return legacy;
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
        if (LoginBlindIndexEnabled)
        {
            var indexes = LoginBlindIndexes(normalized);
            return _dbSet.AnyAsync(
                u => u.NormalizedLogin == normalized
                     || (u.LoginBlindIndex != null && indexes.Contains(u.LoginBlindIndex)),
                cancellationToken);
        }

        // AnyAsync não materializa entidades; tracking não se aplica.
        return _dbSet.AnyAsync(u => u.NormalizedLogin == normalized, cancellationToken);
    }

    /// <inheritdoc />
    public Task<bool> EmailExistsAsync(Email email, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(email);
        var emailHash = EmailHashHelper.ComputeHash(email);
        if (EmailPepperEnabled)
        {
            var peppered = PepperedEmailHashes(email);
            return _dbSet.AnyAsync(
                u => u.EmailHash == emailHash
                     || (u.EmailHashPeppered != null && peppered.Contains(u.EmailHashPeppered)),
                cancellationToken);
        }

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
        if (LoginBlindIndexEnabled)
        {
            var indexes = LoginBlindIndexes(normalized);
            return _dbSet.AnyAsync(
                u => u.IsActive
                     && (u.NormalizedLogin == normalized
                         || (u.LoginBlindIndex != null && indexes.Contains(u.LoginBlindIndex))),
                cancellationToken);
        }

        return _dbSet.AnyAsync(u => u.NormalizedLogin == normalized && u.IsActive, cancellationToken);
    }

    /// <inheritdoc />
    public Task<bool> ActiveEmailExistsAsync(Email email, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(email);
        var emailHash = EmailHashHelper.ComputeHash(email);
        if (EmailPepperEnabled)
        {
            var peppered = PepperedEmailHashes(email);
            return _dbSet.AnyAsync(
                u => u.IsActive
                     && (u.EmailHash == emailHash
                         || (u.EmailHashPeppered != null && peppered.Contains(u.EmailHashPeppered))),
                cancellationToken);
        }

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
