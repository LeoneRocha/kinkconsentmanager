using System.Globalization;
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
    private const string UserKeyPrefix = "user:";

    private readonly IResilientMultiTierCacheService _multiTierCache;
    private readonly IMultiTierCacheProfileResolver _profileResolver;
    private readonly IAppLogger? _logger;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="AuthIdentityCacheService"/>.
    /// </summary>
    public AuthIdentityCacheService(
        IResilientMultiTierCacheService multiTierCache,
        IMultiTierCacheProfileResolver profileResolver,
        IAppLogger? logger = null)
    {
        _multiTierCache = multiTierCache ?? throw new ArgumentNullException(nameof(multiTierCache));
        _profileResolver = profileResolver ?? throw new ArgumentNullException(nameof(profileResolver));
        _logger = logger;
    }

    /// <inheritdoc />
    public bool IsEnabled
    {
        get
        {
            try
            {
                return _profileResolver.Resolve(MultiTierCacheProfileNames.AuthIdentityLookup).IsAnyTierEffective;
            }
            catch (Exception ex)
            {
                LogFailure("Resolve", ex);
                return false;
            }
        }
    }

    /// <inheritdoc />
    public async Task<AuthIdentityCacheEntry?> TryGetAsync(
        long userKinkId,
        CancellationToken cancellationToken = default)
    {
        if (userKinkId <= 0)
        {
            return null;
        }

        try
        {
            var entry = await _multiTierCache.TryGetAsync<AuthIdentityCacheEntry>(
                MultiTierCacheProfileNames.AuthIdentityLookup,
                BuildUserKey(userKinkId),
                cancellationToken);

            // Entrada decifrável mas incompleta (sem provedores) é tratada como miss.
            return entry is { LinkedProviders: not null } && entry.UserKinkId == userKinkId ? entry : null;
        }
        catch (Exception ex) when (!cancellationToken.IsCancellationRequested)
        {
            LogFailure("Get", ex);
            return null;
        }
    }

    /// <inheritdoc />
    public async Task SetAsync(UserKink user, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(user);
        if (!user.IsActive || user.Id <= 0)
        {
            return;
        }

        try
        {
            await _multiTierCache.SetAsync(
                MultiTierCacheProfileNames.AuthIdentityLookup,
                BuildUserKey(user.Id),
                MapToEntry(user),
                cancellationToken);
        }
        catch (Exception ex) when (!cancellationToken.IsCancellationRequested)
        {
            LogFailure("Set", ex);
        }
    }

    /// <inheritdoc />
    public async Task InvalidateUserAsync(long userKinkId)
    {
        try
        {
            await _multiTierCache.InvalidateAsync(
                MultiTierCacheProfileNames.AuthIdentityLookup,
                BuildUserKey(userKinkId),
                CancellationToken.None);
        }
        catch (Exception ex)
        {
            LogFailure("Remove", ex);
        }
    }

    private void LogFailure(string operation, Exception ex) =>
        _logger?.LogError(
            "Auth identity cache operation failed (Operation={Operation}, Profile={Profile}, ExceptionType={ExceptionType}).",
            operation,
            MultiTierCacheProfileNames.AuthIdentityLookup,
            ex.GetType().Name);

    private static string BuildUserKey(long userKinkId) =>
        string.Concat(UserKeyPrefix, userKinkId.ToString(CultureInfo.InvariantCulture));

    private static AuthIdentityCacheEntry MapToEntry(UserKink user)
    {
        var providers = user.ExternalLogins
            .Select(login => login.Provider)
            .Where(provider => provider != ExternalIdentityProvider.None)
            .Distinct()
            .Order()
            .ToArray();
        var term = user.AcceptedTerm;
        var summary = term is null
            ? null
            : new AuthTermsCacheSummary(
                term.ConsentType,
                term.ConsentVersion,
                term.Accepted,
                term.IsActive,
                term.AcceptedAtUtc);

        return new AuthIdentityCacheEntry(user.Id, providers, summary);
    }
}
