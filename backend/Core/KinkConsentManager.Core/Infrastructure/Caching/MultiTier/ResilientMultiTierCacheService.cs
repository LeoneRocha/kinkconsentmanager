using System.Diagnostics;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using Polly.CircuitBreaker;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;

namespace KinkConsentManager.Core.Infrastructure.Caching.MultiTier;

/// <summary>
/// Motor centralizado reutilizável de cache resiliente em dois níveis (L1 em memória + L2 Redis TCP/TLS).
/// Concentra hash SHA-256 de chave, proteção única (<c>Zstd + AES-GCM</c>), validação de envelope (<c>czm:</c>/<c>gcm:</c>),
/// promoção L2→L1 sem recifrar, resiliência Polly por perfil, autocura de entradas ilegíveis e logs <c>RN-27</c>.
/// </summary>
public sealed class ResilientMultiTierCacheService : IResilientMultiTierCacheService
{
    private const string CircuitOperation = "Circuit";
    private const string RemoveOperation = "Remove";

    private static readonly JsonSerializerOptions EntrySerializerOptions = new(JsonSerializerDefaults.Web);

    private readonly ICacheService _cacheService;
    private readonly IMultiTierCacheProfileResolver _profileResolver;
    private readonly IMultiTierCacheResiliencePolicyRegistry _resilienceRegistry;
    private readonly IAppLogger? _logger;
    private readonly ICachePayloadTransformService? _payloadTransformService;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="ResilientMultiTierCacheService"/>.
    /// </summary>
    public ResilientMultiTierCacheService(
        ICacheService cacheService,
        IMultiTierCacheProfileResolver profileResolver,
        IMultiTierCacheResiliencePolicyRegistry resilienceRegistry,
        IAppLogger? logger = null,
        ICachePayloadTransformService? payloadTransformService = null)
    {
        _cacheService = cacheService ?? throw new ArgumentNullException(nameof(cacheService));
        _profileResolver = profileResolver ?? throw new ArgumentNullException(nameof(profileResolver));
        _resilienceRegistry = resilienceRegistry ?? throw new ArgumentNullException(nameof(resilienceRegistry));
        _logger = logger;
        _payloadTransformService = payloadTransformService;
    }

    /// <inheritdoc />
    public Task<T?> TryGetAsync<T>(
        string profileName,
        string rawKeyPart,
        CancellationToken cancellationToken = default)
        where T : class
    {
        if (string.IsNullOrWhiteSpace(profileName) || string.IsNullOrWhiteSpace(rawKeyPart))
        {
            return Task.FromResult<T?>(null);
        }

        cancellationToken.ThrowIfCancellationRequested();

        var profile = _profileResolver.Resolve(profileName);
        var keyBytes = Encoding.UTF8.GetBytes(rawKeyPart);
        return TryGetCoreAsync<T>(profile, keyBytes, legacyKeyOverride: null);
    }

    /// <inheritdoc />
    public Task SetAsync<T>(
        string profileName,
        string rawKeyPart,
        T value,
        CancellationToken cancellationToken = default)
        where T : class
    {
        ArgumentNullException.ThrowIfNull(value);
        if (string.IsNullOrWhiteSpace(profileName) || string.IsNullOrWhiteSpace(rawKeyPart))
        {
            return Task.CompletedTask;
        }

        cancellationToken.ThrowIfCancellationRequested();

        var profile = _profileResolver.Resolve(profileName);
        var keyBytes = Encoding.UTF8.GetBytes(rawKeyPart);
        return SetCoreAsync(profile, keyBytes, legacyKeyOverride: null, value);
    }

    /// <inheritdoc />
    public Task InvalidateAsync(
        string profileName,
        string rawKeyPart,
        CancellationToken cancellationToken = default)
    {
        // RN-03 / RN-04 / RN-20: nunca cancela invalidação por token da requisição nem depende da flag de leitura.
        if (string.IsNullOrWhiteSpace(profileName) || string.IsNullOrWhiteSpace(rawKeyPart))
        {
            return Task.CompletedTask;
        }

        var profile = _profileResolver.Resolve(profileName);
        var keyBytes = Encoding.UTF8.GetBytes(rawKeyPart);
        return InvalidateCoreAsync(profile, keyBytes, legacyKeyOverride: null);
    }

    /// <summary>
    /// Executa leitura usando bytes exatos da chave (usado por wrappers que preservam hash histórico, ex.: <c>Guid.ToByteArray()</c>).
    /// </summary>
    internal async Task<T?> TryGetCoreAsync<T>(
        ResolvedMultiTierCacheProfile profile,
        byte[] keyBytes,
        string? legacyKeyOverride)
        where T : class
    {
        if (!IsProfileUsable(profile))
        {
            return null;
        }

        var (key, entryId) = BuildKeyAndEntryId(profile, keyBytes, legacyKeyOverride);
        var useProtection = !profile.IsLegacyMode;

        if (profile.L1.IsEffective)
        {
            var l1Entry = await TryGetL1Async<T>(key, entryId, useProtection, profile.Protection);
            if (l1Entry is not null)
            {
                return l1Entry;
            }
        }

        if (profile.L2.IsEffective)
        {
            var (l2Protected, l2Entry) = await TryGetL2Async<T>(profile.ProfileName, key, entryId, profile.L2, useProtection, profile.Protection);
            if (l2Entry is not null)
            {
                if (profile.L1.IsEffective)
                {
                    await PromoteToL1Async(key, entryId, l2Protected, l2Entry, profile.L1, useProtection);
                }

                return l2Entry;
            }
        }

        return null;
    }

    /// <summary>
    /// Executa gravação protegida uma única vez usando bytes exatos da chave.
    /// </summary>
    internal async Task SetCoreAsync<T>(
        ResolvedMultiTierCacheProfile profile,
        byte[] keyBytes,
        string? legacyKeyOverride,
        T value)
        where T : class
    {
        if (!IsProfileUsable(profile))
        {
            return;
        }

        var (key, entryId) = BuildKeyAndEntryId(profile, keyBytes, legacyKeyOverride);
        var useProtection = !profile.IsLegacyMode;

        ProtectedCacheEntry? protectedEntry = null;
        if (useProtection)
        {
            protectedEntry = ProtectEntry(value, profile.Protection, entryId);
            if (protectedEntry is null)
            {
                return;
            }
        }

        var tasks = new List<Task>(2);

        if (profile.L1.IsEffective)
        {
            tasks.Add(WriteL1Async(key, entryId, protectedEntry, value, profile.L1, useProtection));
        }

        if (profile.L2.IsEffective)
        {
            tasks.Add(WriteL2Async(profile.ProfileName, key, entryId, protectedEntry, value, profile.L2, useProtection));
        }

        if (tasks.Count > 0)
        {
            await Task.WhenAll(tasks);
        }
    }

    /// <summary>
    /// Executa invalidação paralela de L1 e L2 usando bytes exatos da chave (sempre sem circuit breaker no L2).
    /// </summary>
    internal async Task InvalidateCoreAsync(
        ResolvedMultiTierCacheProfile profile,
        byte[] keyBytes,
        string? legacyKeyOverride)
    {
        var (key, entryId) = BuildKeyAndEntryId(profile, keyBytes, legacyKeyOverride);

        var tasks = new List<Task>(2)
        {
            RemoveL1Async(key, entryId)
        };

        if (profile.L2.IsEffective)
        {
            tasks.Add(RemoveL2Async(profile.ProfileName, key, entryId, profile.L2));
        }

        await Task.WhenAll(tasks);
    }

    private bool IsProfileUsable(ResolvedMultiTierCacheProfile profile) =>
        profile.IsAnyTierEffective
        && (profile.IsLegacyMode
            || (_payloadTransformService is not null
                && profile.Protection is { Enabled: true, CryptographyType: ECryptoServiceType.AesGcm }));

    private ProtectedCacheEntry? ProtectEntry<T>(
        T entry,
        ResolvedSharedChecklistCacheProtection protection,
        string entryId)
        where T : class
    {
        try
        {
            var plainBytes = JsonSerializer.SerializeToUtf8Bytes(entry, EntrySerializerOptions);
            var protectedBytes = _payloadTransformService!.Protect(
                plainBytes,
                new CachePayloadTransformOptions
                {
                    Compression = protection.Compression,
                    MinBytesToCompress = protection.MinBytesToCompress,
                    CryptographyType = protection.CryptographyType,
                    CryptographyKey = protection.CryptographyKey
                });

            return new ProtectedCacheEntry(protectedBytes);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            _logger?.LogError(
                "Cache operation failed (Operation={Operation}, Level={Level}, Result={Result}, EntryId={EntryId}, ExceptionType={ExceptionType}).",
                "Set",
                "Protect",
                "Error",
                entryId,
                ex.GetType().Name);
            return null;
        }
    }

    private T? TryUnprotectEntry<T>(
        ProtectedCacheEntry? stored,
        ResolvedSharedChecklistCacheProtection protection,
        string level,
        string entryId)
        where T : class
    {
        if (stored?.Payload is not { Length: > 0 } payload)
        {
            return null;
        }

        if (!HasKnownEnvelope(payload))
        {
            _logger?.LogError(
                "Cache operation failed (Operation={Operation}, Level={Level}, Result={Result}, EntryId={EntryId}).",
                "Get",
                level,
                "Unreadable",
                entryId);
            return null;
        }

        try
        {
            var plainBytes = _payloadTransformService!.Unprotect(
                payload,
                new CachePayloadTransformOptions
                {
                    CryptographyKey = protection.CryptographyKey
                });

            return JsonSerializer.Deserialize<T>(plainBytes, EntrySerializerOptions);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            LogUnreadable(level, entryId, ex);
            return null;
        }
    }

    private void LogUnreadable(string level, string entryId, Exception ex) =>
        _logger?.LogError(
            "Cache operation failed (Operation={Operation}, Level={Level}, Result={Result}, EntryId={EntryId}, ExceptionType={ExceptionType}).",
            "Get",
            level,
            "Unreadable",
            entryId,
            ex.GetType().Name);

    private static bool HasKnownEnvelope(ReadOnlySpan<byte> payload) =>
        payload.StartsWith("czm:"u8) || payload.StartsWith("gcm:"u8);

    private async Task<T?> TryGetL1Async<T>(
        string key,
        string entryId,
        bool useProtection,
        ResolvedSharedChecklistCacheProtection protection)
        where T : class
    {
        var startedAt = Stopwatch.GetTimestamp();
        try
        {
            if (useProtection)
            {
                var (found, stored) = await _cacheService.TryGetAsync<ProtectedCacheEntry>(key, ECacheProvider.Memory);
                var elapsedMs = Stopwatch.GetElapsedTime(startedAt).TotalMilliseconds;
                if (!found || stored is null)
                {
                    LogOperation("Get", "L1", "Miss", elapsedMs, entryId);
                    return null;
                }

                var entry = TryUnprotectEntry<T>(stored, protection, "L1", entryId);
                if (entry is null)
                {
                    await RemoveL1Async(key, entryId);
                    return null;
                }

                LogOperation("Get", "L1", "Hit", elapsedMs, entryId);
                return entry;
            }

            var (rawFound, cached) = await _cacheService.TryGetAsync<T>(key, ECacheProvider.Memory);
            var rawElapsedMs = Stopwatch.GetElapsedTime(startedAt).TotalMilliseconds;
            if (!rawFound || cached is null)
            {
                LogOperation("Get", "L1", "Miss", rawElapsedMs, entryId);
                return null;
            }

            LogOperation("Get", "L1", "Hit", rawElapsedMs, entryId);
            return cached;
        }
        catch (JsonException ex)
        {
            LogUnreadable("L1", entryId, ex);
            await RemoveL1Async(key, entryId);
            return null;
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            LogError("Get", "L1", Stopwatch.GetElapsedTime(startedAt).TotalMilliseconds, entryId, ex);
            return null;
        }
    }

    private async Task<(ProtectedCacheEntry? Protected, T? Entry)> TryGetL2Async<T>(
        string profileName,
        string key,
        string entryId,
        ResolvedSharedChecklistL2Tier l2,
        bool useProtection,
        ResolvedSharedChecklistCacheProtection protection)
        where T : class
    {
        var startedAt = Stopwatch.GetTimestamp();
        var policy = _resilienceRegistry.GetOrCreateReadPolicy(
            profileName,
            l2.Provider,
            l2.ReadTimeoutMilliseconds,
            l2.CircuitBreakerFailureThreshold,
            l2.CircuitBreakerBreakDurationSeconds,
            onBreak: () => _logger?.LogError(
                "Cache circuit opened (Operation={Operation}, Level={Level}, Result={Result}).",
                CircuitOperation,
                "L2",
                "Open"),
            onReset: () => _logger?.LogInfo(
                "Cache circuit closed (Operation={Operation}, Level={Level}, Result={Result}).",
                CircuitOperation,
                "L2",
                "Closed"));

        ProtectedCacheEntry? protectedStored = null;
        T? rawStored = null;
        var found = false;

        try
        {
            if (useProtection)
            {
                (found, protectedStored) = await policy.ExecuteAsync(
                    () => _cacheService.TryGetAsync<ProtectedCacheEntry>(key, l2.Provider));
            }
            else
            {
                (found, rawStored) = await policy.ExecuteAsync(
                    () => _cacheService.TryGetAsync<T>(key, l2.Provider));
            }
        }
        catch (BrokenCircuitException)
        {
            return (null, null);
        }
        catch (JsonException ex)
        {
            LogUnreadable("L2", entryId, ex);
            await RemoveL2Async(profileName, key, entryId, l2);
            return (null, null);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            LogError("Get", "L2", Stopwatch.GetElapsedTime(startedAt).TotalMilliseconds, entryId, ex);
            return (null, null);
        }

        var elapsedMs = Stopwatch.GetElapsedTime(startedAt).TotalMilliseconds;
        if (!found || (useProtection ? protectedStored is null : rawStored is null))
        {
            LogOperation("Get", "L2", "Miss", elapsedMs, entryId);
            return (null, null);
        }

        // Decifragem acontece FORA do circuit breaker (RN-19 / RN-25).
        if (useProtection)
        {
            var entry = TryUnprotectEntry<T>(protectedStored, protection, "L2", entryId);
            if (entry is null)
            {
                await RemoveL2Async(profileName, key, entryId, l2);
                return (null, null);
            }

            LogOperation("Get", "L2", "Hit", elapsedMs, entryId);
            return (protectedStored, entry);
        }

        LogOperation("Get", "L2", "Hit", elapsedMs, entryId);
        return (null, rawStored);
    }

    private async Task WriteL1Async<T>(
        string key,
        string entryId,
        ProtectedCacheEntry? protectedEntry,
        T entry,
        ResolvedSharedChecklistL1Tier l1,
        bool useProtection)
        where T : class
    {
        var startedAt = Stopwatch.GetTimestamp();
        var options = BuildProviderPassthroughOptions(TimeSpan.FromSeconds(l1.ExpirationSeconds));

        try
        {
            if (useProtection)
            {
                await _cacheService.SetAsync(key, protectedEntry!, options, ECacheProvider.Memory);
            }
            else
            {
                await _cacheService.SetAsync(key, entry, options, ECacheProvider.Memory);
            }

            LogOperation("Set", "L1", "Ok", Stopwatch.GetElapsedTime(startedAt).TotalMilliseconds, entryId);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            LogError("Set", "L1", Stopwatch.GetElapsedTime(startedAt).TotalMilliseconds, entryId, ex);
        }
    }

    private async Task PromoteToL1Async<T>(
        string key,
        string entryId,
        ProtectedCacheEntry? protectedEntry,
        T entry,
        ResolvedSharedChecklistL1Tier l1,
        bool useProtection)
        where T : class
    {
        var startedAt = Stopwatch.GetTimestamp();
        var options = BuildProviderPassthroughOptions(TimeSpan.FromSeconds(l1.ExpirationSeconds));

        try
        {
            if (useProtection)
            {
                await _cacheService.SetAsync(key, protectedEntry!, options, ECacheProvider.Memory);
            }
            else
            {
                await _cacheService.SetAsync(key, entry, options, ECacheProvider.Memory);
            }

            LogOperation("Promote", "L1", "Ok", Stopwatch.GetElapsedTime(startedAt).TotalMilliseconds, entryId);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            LogError("Promote", "L1", Stopwatch.GetElapsedTime(startedAt).TotalMilliseconds, entryId, ex);
        }
    }

    private async Task WriteL2Async<T>(
        string profileName,
        string key,
        string entryId,
        ProtectedCacheEntry? protectedEntry,
        T entry,
        ResolvedSharedChecklistL2Tier l2,
        bool useProtection)
        where T : class
    {
        var startedAt = Stopwatch.GetTimestamp();
        var options = BuildProviderPassthroughOptions(TimeSpan.FromSeconds(l2.ExpirationSeconds));
        var policy = _resilienceRegistry.GetOrCreateWritePolicy(
            profileName,
            l2.Provider,
            l2.WriteTimeoutMilliseconds,
            l2.CircuitBreakerFailureThreshold,
            l2.CircuitBreakerBreakDurationSeconds,
            onBreak: () => _logger?.LogError(
                "Cache circuit opened (Operation={Operation}, Level={Level}, Result={Result}).",
                CircuitOperation,
                "L2",
                "Open"),
            onReset: () => _logger?.LogInfo(
                "Cache circuit closed (Operation={Operation}, Level={Level}, Result={Result}).",
                CircuitOperation,
                "L2",
                "Closed"));

        try
        {
            if (useProtection)
            {
                await policy.ExecuteAsync(
                    () => _cacheService.SetAsync(key, protectedEntry!, options, l2.Provider));
            }
            else
            {
                await policy.ExecuteAsync(
                    () => _cacheService.SetAsync(key, entry, options, l2.Provider));
            }

            LogOperation("Set", "L2", "Ok", Stopwatch.GetElapsedTime(startedAt).TotalMilliseconds, entryId);
        }
        catch (BrokenCircuitException)
        {
            // Silencioso de propósito: a abertura do circuito já é registrada pelo onBreak da política, e logar cada
            // gravação recusada só repetiria o aviso. A gravação no L2 é de melhor esforço (o banco segue como fonte)
            // e a invalidação usa a política de remoção, que não passa pelo circuit breaker.
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            LogError("Set", "L2", Stopwatch.GetElapsedTime(startedAt).TotalMilliseconds, entryId, ex);
        }
    }

    private async Task RemoveL1Async(string key, string entryId)
    {
        var startedAt = Stopwatch.GetTimestamp();
        try
        {
            await _cacheService.RemoveAsync(key, ECacheProvider.Memory);
            LogOperation(RemoveOperation, "L1", "Ok", Stopwatch.GetElapsedTime(startedAt).TotalMilliseconds, entryId);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            LogError(RemoveOperation, "L1", Stopwatch.GetElapsedTime(startedAt).TotalMilliseconds, entryId, ex);
        }
    }

    private async Task RemoveL2Async(
        string profileName,
        string key,
        string entryId,
        ResolvedSharedChecklistL2Tier l2)
    {
        var startedAt = Stopwatch.GetTimestamp();
        var policy = _resilienceRegistry.GetOrCreateRemovePolicy(
            profileName,
            l2.Provider,
            l2.WriteTimeoutMilliseconds);

        try
        {
            await policy.ExecuteAsync(
                () => _cacheService.RemoveAsync(key, l2.Provider));
            LogOperation(RemoveOperation, "L2", "Ok", Stopwatch.GetElapsedTime(startedAt).TotalMilliseconds, entryId);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            LogError(RemoveOperation, "L2", Stopwatch.GetElapsedTime(startedAt).TotalMilliseconds, entryId, ex);
        }
    }

    private static CacheEntryOptions BuildProviderPassthroughOptions(TimeSpan absoluteExpiration) =>
        new()
        {
            AbsoluteExpirationRelativeToNow = absoluteExpiration,
            Compression = ECompressionType.None,
            CryptographyType = ECryptoServiceType.None
        };

    private static (string Key, string EntryId) BuildKeyAndEntryId(
        ResolvedMultiTierCacheProfile profile,
        ReadOnlySpan<byte> keyBytes,
        string? legacyKeyOverride)
    {
        var hashHex = Convert.ToHexStringLower(SHA256.HashData(keyBytes));
        var key = profile.IsLegacyMode && !string.IsNullOrEmpty(legacyKeyOverride)
            ? legacyKeyOverride
            : $"{profile.KeyNamespace}:{profile.KeyVersion}:{hashHex}";
        return (key, hashHex[..8]);
    }

    private void LogOperation(string operation, string level, string result, double durationMs, string entryId) =>
        _logger?.LogInfo(
            "Cache operation (Operation={Operation}, Level={Level}, Result={Result}, DurationMs={DurationMs}, EntryId={EntryId}).",
            operation,
            level,
            result,
            durationMs,
            entryId);

    private void LogError(string operation, string level, double durationMs, string entryId, Exception ex) =>
        _logger?.LogError(
            "Cache operation failed (Operation={Operation}, Level={Level}, DurationMs={DurationMs}, EntryId={EntryId}, ExceptionType={ExceptionType}).",
            operation,
            level,
            durationMs,
            entryId,
            ex.GetType().Name);
}
