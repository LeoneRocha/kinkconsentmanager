using System.Diagnostics;
using System.Security.Cryptography;
using System.Text.Json;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using Microsoft.Extensions.Options;
using Polly.CircuitBreaker;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;

namespace KinkConsentManager.Core.Infrastructure.Caching;

/// <summary>
/// Envelope serializável gravado no L1 e no L2 com o payload já comprimido e cifrado uma única vez.
/// </summary>
public sealed record ProtectedCacheEntry(byte[] Payload);

/// <summary>
/// Serviço responsável pelo cache resiliente em dois níveis (L1 em memória + L2 Redis TCP/TLS)
/// de checklists públicos compartilhados, conforme especificação v0.6 (<c>RN-01</c> a <c>RN-27</c>).
/// </summary>
public sealed class SharedChecklistCacheService : ISharedChecklistCacheService
{
    private const string LegacyShareKeyPrefix = "checklist:share:v2:";
    private const string MultiTierShareKeyVersion = "v3";
    private const string L2PolicyTierName = "checklist-share-l2";

    private static readonly JsonSerializerOptions EntrySerializerOptions = new(JsonSerializerDefaults.Web);

    private readonly ICacheService _cacheService;
    private readonly ISharedChecklistMultiTierCacheConfigurationResolver _configResolver;
    private readonly ISharedChecklistCacheResiliencePolicyRegistry _resilienceRegistry;
    private readonly IAppLogger? _logger;
    private readonly ICachePayloadTransformService? _payloadTransformService;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="SharedChecklistCacheService"/> para uso via DI multi-tier.
    /// </summary>
    public SharedChecklistCacheService(
        ICacheService cacheService,
        ISharedChecklistMultiTierCacheConfigurationResolver configResolver,
        ISharedChecklistCacheResiliencePolicyRegistry resilienceRegistry,
        IAppLogger? logger,
        ICachePayloadTransformService? payloadTransformService = null)
    {
        _cacheService = cacheService ?? throw new ArgumentNullException(nameof(cacheService));
        _configResolver = configResolver ?? throw new ArgumentNullException(nameof(configResolver));
        _resilienceRegistry = resilienceRegistry ?? throw new ArgumentNullException(nameof(resilienceRegistry));
        _logger = logger;
        _payloadTransformService = payloadTransformService;
    }

    /// <summary>
    /// Construtor legado compatível com <see cref="ChecklistSharingCacheOptions"/> (L1 puro em memória, chave v2).
    /// </summary>
    public SharedChecklistCacheService(
        ICacheService cacheService,
        IOptions<ChecklistSharingCacheOptions> options)
        : this(
            cacheService,
            SharedChecklistMultiTierCacheConfigurationResolver.CreateLegacy(
                (options ?? throw new ArgumentNullException(nameof(options))).Value ?? new ChecklistSharingCacheOptions()),
            new SharedChecklistCacheResiliencePolicyRegistry(),
            logger: null,
            payloadTransformService: null)
    {
    }

    /// <inheritdoc />
    public async Task<UserKinkCheclist?> TryGetAsync(
        Guid shareToken,
        CancellationToken cancellationToken = default)
    {
        if (shareToken == Guid.Empty)
        {
            return null;
        }

        cancellationToken.ThrowIfCancellationRequested();

        var config = _configResolver.Resolve();
        if (!IsCacheUsable(config))
        {
            return null;
        }

        var (key, entryId) = BuildKeyAndEntryId(shareToken, config.IsLegacyMode);
        var useProtection = !config.IsLegacyMode;

        if (config.L1.IsEffective)
        {
            var l1Entry = await TryGetL1Async(key, entryId, useProtection, config.Protection);
            if (l1Entry is not null)
            {
                return MapFromCacheEntry(l1Entry);
            }
        }

        if (config.L2.IsEffective)
        {
            var (l2Protected, l2Entry) = await TryGetL2Async(key, entryId, config.L2, useProtection, config.Protection);
            if (l2Entry is not null)
            {
                if (config.L1.IsEffective)
                {
                    await PromoteToL1Async(key, entryId, l2Protected, l2Entry, config.L1, useProtection);
                }

                return MapFromCacheEntry(l2Entry);
            }
        }

        return null;
    }

    /// <inheritdoc />
    public async Task SetAsync(
        UserKinkCheclist entity,
        Guid shareToken,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(entity);
        cancellationToken.ThrowIfCancellationRequested();

        var config = _configResolver.Resolve();
        if (!IsCacheUsable(config) || shareToken == Guid.Empty)
        {
            return;
        }

        var share = entity.Shares.FirstOrDefault(s => s.ShareToken == shareToken);
        if (share is null)
        {
            return;
        }

        var entry = MapToCacheEntry(entity, share);
        var (key, entryId) = BuildKeyAndEntryId(shareToken, config.IsLegacyMode);
        var useProtection = !config.IsLegacyMode;

        ProtectedCacheEntry? protectedEntry = null;
        if (useProtection)
        {
            protectedEntry = ProtectEntry(entry, config.Protection, entryId);
            if (protectedEntry is null)
            {
                return;
            }
        }

        var tasks = new List<Task>(2);

        if (config.L1.IsEffective)
        {
            tasks.Add(WriteL1Async(key, entryId, protectedEntry, entry, config.L1, useProtection));
        }

        if (config.L2.IsEffective)
        {
            tasks.Add(WriteL2Async(key, entryId, protectedEntry, entry, config.L2, useProtection));
        }

        if (tasks.Count > 0)
        {
            await Task.WhenAll(tasks);
        }
    }

    /// <inheritdoc />
    public async Task InvalidateAsync(Guid shareToken, CancellationToken cancellationToken = default)
    {
        // RN-03 / RN-04 / RN-20: nunca cancela invalidação por token da requisição nem depende da flag de leitura.
        if (shareToken == Guid.Empty)
        {
            return;
        }

        var config = _configResolver.Resolve();
        var (key, entryId) = BuildKeyAndEntryId(shareToken, config.IsLegacyMode);

        var tasks = new List<Task>(2)
        {
            RemoveL1Async(key, entryId)
        };

        if (config.L2.IsEffective)
        {
            tasks.Add(RemoveL2Async(key, entryId, config.L2));
        }

        await Task.WhenAll(tasks);
    }

    // Fail-closed: no modo multi-tier nada é gravado nem lido sem AES-GCM; o modo legado é só memória, sem proteção.
    private bool IsCacheUsable(ResolvedSharedChecklistMultiTierCacheConfig config) =>
        config.IsAnyTierEffective
        && (config.IsLegacyMode
            || (_payloadTransformService is not null
                && config.Protection is { Enabled: true, CryptographyType: ECryptoServiceType.AesGcm }));

    private ProtectedCacheEntry? ProtectEntry(
        SharedChecklistCacheEntry entry,
        ResolvedSharedChecklistCacheProtection protection,
        string entryId)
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

    private SharedChecklistCacheEntry? TryUnprotectEntry(
        ProtectedCacheEntry? stored,
        ResolvedSharedChecklistCacheProtection protection,
        string level,
        string entryId)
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

            return JsonSerializer.Deserialize<SharedChecklistCacheEntry>(plainBytes, EntrySerializerOptions);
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

    private async Task<SharedChecklistCacheEntry?> TryGetL1Async(
        string key,
        string entryId,
        bool useProtection,
        ResolvedSharedChecklistCacheProtection protection)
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

                var entry = TryUnprotectEntry(stored, protection, "L1", entryId);
                if (entry is null)
                {
                    await RemoveL1Async(key, entryId);
                    return null;
                }

                LogOperation("Get", "L1", "Hit", elapsedMs, entryId);
                return entry;
            }

            var (rawFound, cached) = await _cacheService.TryGetAsync<SharedChecklistCacheEntry>(key, ECacheProvider.Memory);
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

    private async Task<(ProtectedCacheEntry? Protected, SharedChecklistCacheEntry? Entry)> TryGetL2Async(
        string key,
        string entryId,
        ResolvedSharedChecklistL2Tier l2,
        bool useProtection,
        ResolvedSharedChecklistCacheProtection protection)
    {
        var startedAt = Stopwatch.GetTimestamp();
        var policy = _resilienceRegistry.GetOrCreateReadPolicy(
            L2PolicyTierName,
            l2.Provider,
            l2.ReadTimeoutMilliseconds,
            l2.CircuitBreakerFailureThreshold,
            l2.CircuitBreakerBreakDurationSeconds,
            onBreak: () => _logger?.LogError(
                "Cache circuit opened (Operation={Operation}, Level={Level}, Result={Result}).",
                "Circuit",
                "L2",
                "Open"),
            onReset: () => _logger?.LogInfo(
                "Cache circuit closed (Operation={Operation}, Level={Level}, Result={Result}).",
                "Circuit",
                "L2",
                "Closed"));

        ProtectedCacheEntry? protectedStored = null;
        SharedChecklistCacheEntry? rawStored = null;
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
                    () => _cacheService.TryGetAsync<SharedChecklistCacheEntry>(key, l2.Provider));
            }
        }
        catch (BrokenCircuitException)
        {
            // RN-27: circuito aberto não gera Error por acesso; apenas a transição de abertura gera Error.
            return (null, null);
        }
        catch (JsonException ex)
        {
            // CA-19 / RN-19: valor corrompido não-JSON no provedor é falta de cache, remove a chave e não abre o circuito.
            LogUnreadable("L2", entryId, ex);
            await RemoveL2Async(key, entryId, l2);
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
            var entry = TryUnprotectEntry(protectedStored, protection, "L2", entryId);
            if (entry is null)
            {
                await RemoveL2Async(key, entryId, l2);
                return (null, null);
            }

            LogOperation("Get", "L2", "Hit", elapsedMs, entryId);
            return (protectedStored, entry);
        }

        LogOperation("Get", "L2", "Hit", elapsedMs, entryId);
        return (null, rawStored);
    }

    private async Task WriteL1Async(
        string key,
        string entryId,
        ProtectedCacheEntry? protectedEntry,
        SharedChecklistCacheEntry entry,
        ResolvedSharedChecklistL1Tier l1,
        bool useProtection)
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

    private async Task PromoteToL1Async(
        string key,
        string entryId,
        ProtectedCacheEntry? protectedEntry,
        SharedChecklistCacheEntry entry,
        ResolvedSharedChecklistL1Tier l1,
        bool useProtection)
    {
        var startedAt = Stopwatch.GetTimestamp();
        var options = BuildProviderPassthroughOptions(TimeSpan.FromSeconds(l1.ExpirationSeconds));

        try
        {
            if (useProtection && protectedEntry is not null)
            {
                await _cacheService.SetAsync(key, protectedEntry, options, ECacheProvider.Memory);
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

    private async Task WriteL2Async(
        string key,
        string entryId,
        ProtectedCacheEntry? protectedEntry,
        SharedChecklistCacheEntry entry,
        ResolvedSharedChecklistL2Tier l2,
        bool useProtection)
    {
        var startedAt = Stopwatch.GetTimestamp();
        var policy = _resilienceRegistry.GetOrCreateWritePolicy(
            L2PolicyTierName,
            l2.Provider,
            l2.WriteTimeoutMilliseconds,
            l2.CircuitBreakerFailureThreshold,
            l2.CircuitBreakerBreakDurationSeconds,
            onBreak: () => _logger?.LogError(
                "Cache circuit opened (Operation={Operation}, Level={Level}, Result={Result}).",
                "Circuit",
                "L2",
                "Open"),
            onReset: () => _logger?.LogInfo(
                "Cache circuit closed (Operation={Operation}, Level={Level}, Result={Result}).",
                "Circuit",
                "L2",
                "Closed"));

        var options = BuildProviderPassthroughOptions(TimeSpan.FromSeconds(l2.ExpirationSeconds));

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
            // RN-27: circuito aberto não gera Error por acesso.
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
            LogOperation("Remove", "L1", "Ok", Stopwatch.GetElapsedTime(startedAt).TotalMilliseconds, entryId);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            LogError("Remove", "L1", Stopwatch.GetElapsedTime(startedAt).TotalMilliseconds, entryId, ex);
        }
    }

    private async Task RemoveL2Async(string key, string entryId, ResolvedSharedChecklistL2Tier l2)
    {
        var startedAt = Stopwatch.GetTimestamp();
        var policy = _resilienceRegistry.GetOrCreateRemovePolicy(
            L2PolicyTierName,
            l2.Provider,
            l2.WriteTimeoutMilliseconds);

        try
        {
            await policy.ExecuteAsync(
                () => _cacheService.RemoveAsync(key, l2.Provider));
            LogOperation("Remove", "L2", "Ok", Stopwatch.GetElapsedTime(startedAt).TotalMilliseconds, entryId);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            LogError("Remove", "L2", Stopwatch.GetElapsedTime(startedAt).TotalMilliseconds, entryId, ex);
        }
    }

    private static CacheEntryOptions BuildProviderPassthroughOptions(TimeSpan absoluteExpiration) =>
        new()
        {
            AbsoluteExpirationRelativeToNow = absoluteExpiration,
            Compression = ECompressionType.None,
            CryptographyType = ECryptoServiceType.None
        };

    private static (string Key, string EntryId) BuildKeyAndEntryId(Guid shareToken, bool isLegacyMode)
    {
        var hashHex = Convert.ToHexStringLower(SHA256.HashData(shareToken.ToByteArray()));
        var key = isLegacyMode
            ? $"{LegacyShareKeyPrefix}{shareToken:N}"
            : $"share:{MultiTierShareKeyVersion}:{hashHex}";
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

    private static SharedChecklistCacheEntry MapToCacheEntry(UserKinkCheclist entity, UserKinkChecklistShare share)
    {
        return new SharedChecklistCacheEntry
        {
            Id = entity.Id,
            UserKinkId = entity.UserKinkId,
            SchemaVersion = entity.SchemaVersion,
            VersionType = entity.VersionType,
            Language = entity.Language,
            PayloadId = entity.PayloadId,
            AnswersJsonProtected = entity.AnswersJsonProtected,
            PayloadFormat = entity.PayloadFormat,
            KekVersion = entity.KekVersion,
            ClientUpdatedAtUtc = entity.ClientUpdatedAtUtc,
            Version = entity.Version,
            Status = entity.Status,
            CompletedAtUtc = entity.CompletedAtUtc,
            IsShareEnabled = true,
            ShareToken = share.ShareToken,
            SharedAtUtc = share.CreatedAt,
            ExpiresAtUtc = share.ExpiresAtUtc,
            IsActive = entity.IsActive,
            CreatedAt = entity.CreatedAt,
            UpdatedAt = entity.UpdatedAt,
            OwnerPayloadId = entity.UserKink?.PayloadId ?? Guid.Empty,
            OwnerLoginProtected = entity.UserKink?.LoginProtected,
            IncludeProfile = share.IncludeProfile,
            AllowPartnerExport = share.AllowPartnerExport,
            ProfileSnapshotPayloadId = share.PayloadId,
            ProfileSnapshotProtected = share.ProfileSnapshotProtected,
            ProfileSnapshotFormat = share.ProfileSnapshotFormat,
            ProfileSnapshotKekVersion = share.ProfileSnapshotKekVersion
        };
    }

    private static UserKinkCheclist MapFromCacheEntry(SharedChecklistCacheEntry entry)
    {
        var owner = new UserKink
        {
            Id = entry.UserKinkId,
            PayloadId = entry.OwnerPayloadId,
            LoginProtected = entry.OwnerLoginProtected,
            IsActive = true,
            PasswordHash = string.Empty
        };

        var checklist = new UserKinkCheclist
        {
            Id = entry.Id,
            UserKinkId = entry.UserKinkId,
            SchemaVersion = entry.SchemaVersion,
            VersionType = entry.VersionType,
            Language = entry.Language,
            PayloadId = entry.PayloadId,
            AnswersJsonProtected = entry.AnswersJsonProtected,
            PayloadFormat = entry.PayloadFormat,
            KekVersion = entry.KekVersion,
            ClientUpdatedAtUtc = entry.ClientUpdatedAtUtc,
            Version = entry.Version,
            Status = entry.Status,
            CompletedAtUtc = entry.CompletedAtUtc,
            IsActive = entry.IsActive,
            CreatedAt = entry.CreatedAt,
            UpdatedAt = entry.UpdatedAt,
            UserKink = owner
        };

        if (entry.ShareToken is Guid token && token != Guid.Empty)
        {
            checklist.Shares.Add(new UserKinkChecklistShare
            {
                UserKinkCheclistId = entry.Id,
                UserKinkId = entry.UserKinkId,
                ShareToken = token,
                ExpiresAtUtc = entry.ExpiresAtUtc,
                IncludeProfile = entry.IncludeProfile,
                AllowPartnerExport = entry.AllowPartnerExport,
                PayloadId = entry.ProfileSnapshotPayloadId,
                ProfileSnapshotProtected = entry.ProfileSnapshotProtected,
                ProfileSnapshotFormat = entry.ProfileSnapshotFormat,
                ProfileSnapshotKekVersion = entry.ProfileSnapshotKekVersion,
                IsActive = true
            });
        }

        return checklist;
    }
}
