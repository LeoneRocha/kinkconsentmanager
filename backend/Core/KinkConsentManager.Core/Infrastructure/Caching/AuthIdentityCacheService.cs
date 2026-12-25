using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Infrastructure.Caching.MultiTier;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;

namespace KinkConsentManager.Core.Infrastructure.Caching;

/// <summary>
/// Wrapper fino de domínio sobre <see cref="IResilientMultiTierCacheService"/> para o perfil
/// <c>AuthIdentityLookup</c> (login por senha e Google/Microsoft).
/// Nunca registra login, e-mail, hashes de senha/e-mail ou subject em log.
/// </summary>
public sealed class AuthIdentityCacheService : IAuthIdentityCacheService
{
    private readonly IResilientMultiTierCacheService _multiTierCache;
    private readonly IAppLogger? _logger;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="AuthIdentityCacheService"/>.
    /// </summary>
    public AuthIdentityCacheService(
        IResilientMultiTierCacheService multiTierCache,
        IAppLogger? logger = null)
    {
        _multiTierCache = multiTierCache ?? throw new ArgumentNullException(nameof(multiTierCache));
        _logger = logger;
    }

    /// <inheritdoc />
    public async Task<UserKink?> TryGetByLoginBlindIndexAsync(
        string loginBlindIndex,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(loginBlindIndex))
        {
            return null;
        }

        var entry = await _multiTierCache.TryGetAsync<AuthLoginCacheEntry>(
            MultiTierCacheProfileNames.AuthIdentityLookup,
            BuildLoginKey(loginBlindIndex),
            cancellationToken);

        return entry is null ? null : MapToUser(entry);
    }

    /// <inheritdoc />
    public async Task<UserKink?> TryGetByEmailHashAsync(
        string emailHash,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(emailHash))
        {
            return null;
        }

        var entry = await _multiTierCache.TryGetAsync<AuthLoginCacheEntry>(
            MultiTierCacheProfileNames.AuthIdentityLookup,
            BuildEmailKey(emailHash),
            cancellationToken);

        return entry is null ? null : MapToUser(entry);
    }

    /// <inheritdoc />
    public async Task SetPasswordIdentityAsync(
        UserKink user,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(user);
        if (!user.IsActive)
        {
            return;
        }

        var entry = MapToLoginEntry(user);
        var keys = new HashSet<string>(StringComparer.Ordinal);

        if (!string.IsNullOrWhiteSpace(user.LoginBlindIndex))
        {
            keys.Add(BuildLoginKey(user.LoginBlindIndex));
        }

        if (!string.IsNullOrWhiteSpace(user.EmailHashPeppered))
        {
            keys.Add(BuildEmailKey(user.EmailHashPeppered));
        }

        if (!string.IsNullOrWhiteSpace(user.EmailHash))
        {
            keys.Add(BuildEmailKey(user.EmailHash));
        }

        foreach (var key in keys)
        {
            await _multiTierCache.SetAsync(
                MultiTierCacheProfileNames.AuthIdentityLookup,
                key,
                entry,
                cancellationToken);
        }
    }

    /// <inheritdoc />
    public Task<AuthExternalLoginCacheEntry?> TryGetExternalIdentityAsync(
        ExternalIdentityProvider provider,
        string providerSubjectHash,
        CancellationToken cancellationToken = default)
    {
        if (provider == ExternalIdentityProvider.None || string.IsNullOrWhiteSpace(providerSubjectHash))
        {
            return Task.FromResult<AuthExternalLoginCacheEntry?>(null);
        }

        return _multiTierCache.TryGetAsync<AuthExternalLoginCacheEntry>(
            MultiTierCacheProfileNames.AuthIdentityLookup,
            BuildExternalKey(provider, providerSubjectHash),
            cancellationToken);
    }

    /// <inheritdoc />
    public Task SetExternalIdentityAsync(
        UserKink user,
        UserKinkExternalLogin link,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(user);
        ArgumentNullException.ThrowIfNull(link);

        if (!user.IsActive
            || link.Provider == ExternalIdentityProvider.None
            || string.IsNullOrWhiteSpace(link.ProviderSubjectHash))
        {
            return Task.CompletedTask;
        }

        var entry = new AuthExternalLoginCacheEntry(
            UserKinkId: user.Id,
            ExternalLoginId: link.Id,
            Provider: link.Provider,
            ProviderSubjectHash: link.ProviderSubjectHash,
            ProviderSubjectHashVersion: link.ProviderSubjectHashVersion,
            PayloadId: user.PayloadId,
            ProtectionFormat: user.ProtectionFormat,
            KekVersion: user.KekVersion,
            LoginProtected: user.LoginProtected,
            LoginBlindIndex: user.LoginBlindIndex,
            IsActive: user.IsActive,
            AccountKind: user.AccountKind,
            PlanTier: user.PlanTier,
            LastLoginAt: user.LastLoginAt,
            LastUsedAtUtc: link.LastUsedAtUtc);

        return _multiTierCache.SetAsync(
            MultiTierCacheProfileNames.AuthIdentityLookup,
            BuildExternalKey(link.Provider, link.ProviderSubjectHash),
            entry,
            cancellationToken);
    }

    /// <inheritdoc />
    public async Task InvalidateUserAsync(
        string? loginBlindIndex,
        IEnumerable<string?>? emailHashes = null,
        IEnumerable<(ExternalIdentityProvider Provider, string ProviderSubjectHash)>? externalLinks = null,
        CancellationToken cancellationToken = default)
    {
        var keys = new HashSet<string>(StringComparer.Ordinal);

        if (!string.IsNullOrWhiteSpace(loginBlindIndex))
        {
            keys.Add(BuildLoginKey(loginBlindIndex));
        }

        if (emailHashes is not null)
        {
            foreach (var emailHash in emailHashes)
            {
                if (!string.IsNullOrWhiteSpace(emailHash))
                {
                    keys.Add(BuildEmailKey(emailHash));
                }
            }
        }

        if (externalLinks is not null)
        {
            foreach (var (provider, subjectHash) in externalLinks)
            {
                if (provider != ExternalIdentityProvider.None && !string.IsNullOrWhiteSpace(subjectHash))
                {
                    keys.Add(BuildExternalKey(provider, subjectHash));
                }
            }
        }

        foreach (var key in keys)
        {
            try
            {
                await _multiTierCache.InvalidateAsync(
                    MultiTierCacheProfileNames.AuthIdentityLookup,
                    key,
                    CancellationToken.None);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                _logger?.LogError(
                    "Failed to invalidate auth identity cache entry (Profile={Profile}, ExceptionType={ExceptionType}).",
                    MultiTierCacheProfileNames.AuthIdentityLookup,
                    ex.GetType().Name);
            }
        }
    }

    private static string BuildLoginKey(string loginBlindIndex) => $"login:{loginBlindIndex.Trim()}";

    private static string BuildEmailKey(string emailHash) => $"email:{emailHash.Trim()}";

    private static string BuildExternalKey(ExternalIdentityProvider provider, string subjectHash) =>
        $"ext:{provider}:{subjectHash.Trim()}";

    private static AuthLoginCacheEntry MapToLoginEntry(UserKink user) =>
        new(
            UserKinkId: user.Id,
            PayloadId: user.PayloadId,
            ProtectionFormat: user.ProtectionFormat,
            KekVersion: user.KekVersion,
            LoginProtected: user.LoginProtected,
            LoginBlindIndex: user.LoginBlindIndex,
            LoginBlindIndexVersion: user.LoginBlindIndexVersion,
            EmailHash: user.EmailHash,
            EmailHashPeppered: user.EmailHashPeppered,
            EmailHashPepperedVersion: user.EmailHashPepperedVersion,
            PasswordHash: user.PasswordHash,
            IsActive: user.IsActive,
            AccountKind: user.AccountKind,
            PlanTier: user.PlanTier,
            LastLoginAt: user.LastLoginAt,
            CreatedAt: user.CreatedAt,
            UpdatedAt: user.UpdatedAt);

    private static UserKink MapToUser(AuthLoginCacheEntry entry) =>
        new()
        {
            Id = entry.UserKinkId,
            PayloadId = entry.PayloadId,
            ProtectionFormat = entry.ProtectionFormat,
            KekVersion = entry.KekVersion,
            LoginProtected = entry.LoginProtected,
            LoginBlindIndex = entry.LoginBlindIndex,
            LoginBlindIndexVersion = entry.LoginBlindIndexVersion,
            EmailHash = entry.EmailHash,
            EmailHashPeppered = entry.EmailHashPeppered,
            EmailHashPepperedVersion = entry.EmailHashPepperedVersion,
            PasswordHash = entry.PasswordHash,
            IsActive = entry.IsActive,
            AccountKind = entry.AccountKind,
            PlanTier = entry.PlanTier,
            LastLoginAt = entry.LastLoginAt,
            CreatedAt = entry.CreatedAt,
            UpdatedAt = entry.UpdatedAt
        };
}
