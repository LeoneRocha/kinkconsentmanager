using System.Collections.Concurrent;
using System.Security.Cryptography;
using Microsoft.Extensions.Options;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using StackExchange.Redis;

namespace KinkConsentManager.Core.Infrastructure.Caching.MultiTier;

/// <summary>
/// Resolve a configuração efetiva de um perfil nomeado de cache multi-tier,
/// aplicando kill switch global, proteção estrita (<c>AES-GCM</c> + <c>Zstd</c>/<c>None</c>)
/// e exigência de TLS (<c>rediss://</c> ou <c>ssl=True</c>) no L2.
/// </summary>
public interface IMultiTierCacheProfileResolver
{
    /// <summary>
    /// Resolve a configuração efetiva atual para o perfil informado.
    /// </summary>
    ResolvedMultiTierCacheProfile Resolve(string profileName);
}

/// <summary>
/// Implementação centralizada de <see cref="IMultiTierCacheProfileResolver"/>.
/// Mantém retrocompatibilidade (<c>D1</c>) para o perfil <c>ChecklistSharing</c>:
/// sem override em <c>MultiTierCache:Profiles:ChecklistSharing</c>, delega ao
/// <see cref="ISharedChecklistMultiTierCacheConfigurationResolver"/>.
/// </summary>
public sealed class MultiTierCacheProfileResolver : IMultiTierCacheProfileResolver
{
    private const int RequiredKeyLengthBytes = 32;
    private const string TlsUriScheme = "rediss";
    private const string UriSeparator = "://";
    private const string StartupOperation = "Startup";
    private const string DisabledResult = "Disabled";
    private const string L2Level = "L2";

    private readonly IOptionsMonitor<MultiTierCacheOptions>? _optionsMonitor;
    private readonly MultiTierCacheOptions? _staticOptions;
    private readonly ISharedChecklistMultiTierCacheConfigurationResolver? _legacyChecklistResolver;
    private readonly IOptions<CacheConfigurationDto>? _cacheConfiguration;
    private readonly IAppLogger? _logger;
    private readonly ConcurrentDictionary<string, byte> _loggedKeys = new(StringComparer.OrdinalIgnoreCase);

    /// <summary>
    /// Inicializa uma nova instância de <see cref="MultiTierCacheProfileResolver"/> para uso via DI.
    /// </summary>
    public MultiTierCacheProfileResolver(
        IOptionsMonitor<MultiTierCacheOptions> optionsMonitor,
        ISharedChecklistMultiTierCacheConfigurationResolver? legacyChecklistResolver = null,
        IOptions<CacheConfigurationDto>? cacheConfiguration = null,
        IAppLogger? logger = null)
    {
        _optionsMonitor = optionsMonitor ?? throw new ArgumentNullException(nameof(optionsMonitor));
        _legacyChecklistResolver = legacyChecklistResolver;
        _cacheConfiguration = cacheConfiguration;
        _logger = logger;
    }

    private MultiTierCacheProfileResolver(
        MultiTierCacheOptions staticOptions,
        ISharedChecklistMultiTierCacheConfigurationResolver? legacyChecklistResolver,
        IOptions<CacheConfigurationDto>? cacheConfiguration,
        IAppLogger? logger)
    {
        _staticOptions = staticOptions;
        _legacyChecklistResolver = legacyChecklistResolver;
        _cacheConfiguration = cacheConfiguration;
        _logger = logger;
    }

    /// <summary>
    /// Cria um resolver estático (útil para testes unitários).
    /// </summary>
    public static IMultiTierCacheProfileResolver CreateStatic(
        MultiTierCacheOptions options,
        ISharedChecklistMultiTierCacheConfigurationResolver? legacyChecklistResolver = null,
        CacheConfigurationDto? cacheConfiguration = null,
        IAppLogger? logger = null)
    {
        ArgumentNullException.ThrowIfNull(options);
        return new MultiTierCacheProfileResolver(
            options,
            legacyChecklistResolver,
            cacheConfiguration is null ? null : Options.Create(cacheConfiguration),
            logger);
    }

    /// <inheritdoc />
    public ResolvedMultiTierCacheProfile Resolve(string profileName)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(profileName);
        var normalizedProfile = profileName.Trim();

        if (_cacheConfiguration?.Value is { Enabled: false })
        {
            LogOnce($"disabled:{normalizedProfile}", () =>
                _logger?.LogInfo(
                    "Cache startup (Operation={Operation}, Profile={Profile}, Level={Level}, Result={Result}). Disabled by CacheConfig:Enabled=false.",
                    StartupOperation,
                    normalizedProfile,
                    "L1+L2",
                    DisabledResult));
            return CreateDisabledProfile(normalizedProfile);
        }

        var options = _optionsMonitor?.CurrentValue ?? _staticOptions ?? new MultiTierCacheOptions();
        var hasExplicitOverride = options.Profiles is not null
            && options.Profiles.TryGetValue(normalizedProfile, out var profileOverride)
            && profileOverride is not null;

        // D1: sem override explícito em MultiTierCache:Profiles:ChecklistSharing, preserva ChecklistSharing:MultiTierCache/Cache.
        if (!hasExplicitOverride
            && string.Equals(normalizedProfile, MultiTierCacheProfileNames.ChecklistSharing, StringComparison.OrdinalIgnoreCase)
            && _legacyChecklistResolver is not null)
        {
            var legacy = _legacyChecklistResolver.Resolve();
            return new ResolvedMultiTierCacheProfile(
                ProfileName: MultiTierCacheProfileNames.ChecklistSharing,
                Enabled: legacy.Enabled,
                IsLegacyMode: legacy.IsLegacyMode,
                KeyNamespace: "share",
                KeyVersion: "v3",
                Protection: legacy.Protection,
                L1: legacy.L1,
                L2: legacy.L2);
        }

        options.Profiles ??= new Dictionary<string, MultiTierCacheProfileOverrideOptions>(StringComparer.OrdinalIgnoreCase);
        options.Profiles.TryGetValue(normalizedProfile, out var resolvedOverride);
        var merged = MergeProfile(options.Defaults ?? new MultiTierCacheProfileOptions(), resolvedOverride, normalizedProfile);

        if (!merged.Enabled)
        {
            LogOnce($"disabled:{normalizedProfile}", () =>
                _logger?.LogInfo(
                    "Cache startup (Operation={Operation}, Profile={Profile}, Level={Level}, Result={Result}).",
                    StartupOperation,
                    normalizedProfile,
                    "L1+L2",
                    DisabledResult));
            return CreateDisabledProfile(normalizedProfile, merged.KeyNamespace, merged.KeyVersion);
        }

        var protection = ResolveProtection(normalizedProfile, merged.Protection);
        if (protection is null)
        {
            return CreateDisabledProfile(normalizedProfile, merged.KeyNamespace, merged.KeyVersion);
        }

        var l1 = new ResolvedSharedChecklistL1Tier(
            Enabled: merged.L1Memory.Enabled && merged.L1Memory.ExpirationSeconds > 0,
            ExpirationSeconds: Math.Max(0, merged.L1Memory.ExpirationSeconds));

        var l2 = ResolveL2Tier(normalizedProfile, merged.L2Distributed, _cacheConfiguration?.Value);

        LogOnce($"state:{normalizedProfile}:{l1.IsEffective}:{l2.IsEffective}", () =>
            _logger?.LogInfo(
                "Cache startup (Operation={Operation}, Profile={Profile}, Level={Level}, Result={Result}, L1Enabled={L1Enabled}, L1ExpirationSeconds={L1ExpirationSeconds}, L2Enabled={L2Enabled}, L2ExpirationSeconds={L2ExpirationSeconds}).",
                StartupOperation,
                normalizedProfile,
                l2.IsEffective ? "L1+L2" : "L1",
                l1.IsEffective || l2.IsEffective ? "Enabled" : DisabledResult,
                l1.IsEffective,
                l1.ExpirationSeconds,
                l2.IsEffective,
                l2.ExpirationSeconds));

        return new ResolvedMultiTierCacheProfile(
            ProfileName: normalizedProfile,
            Enabled: true,
            IsLegacyMode: false,
            KeyNamespace: merged.KeyNamespace,
            KeyVersion: merged.KeyVersion,
            Protection: protection,
            L1: l1,
            L2: l2);
    }

    private static MultiTierCacheProfileOptions MergeProfile(
        MultiTierCacheProfileOptions defaults,
        MultiTierCacheProfileOverrideOptions? over,
        string profileName)
    {
        var defaultNamespace = string.IsNullOrWhiteSpace(defaults.KeyNamespace)
            ? profileName.ToLowerInvariant()
            : defaults.KeyNamespace.Trim();
        var keyNamespace = string.IsNullOrWhiteSpace(over?.KeyNamespace)
            ? defaultNamespace
            : over.KeyNamespace.Trim();
        var defaultKeyVersion = string.IsNullOrWhiteSpace(defaults.KeyVersion)
            ? "v1"
            : defaults.KeyVersion.Trim();
        var keyVersion = string.IsNullOrWhiteSpace(over?.KeyVersion)
            ? defaultKeyVersion
            : over.KeyVersion.Trim();

        return new MultiTierCacheProfileOptions
        {
            // Interruptor geral: Defaults:Enabled=false vence o perfil; o perfil só pode se desligar.
            Enabled = defaults.Enabled && (over?.Enabled ?? true),
            KeyNamespace = keyNamespace,
            KeyVersion = keyVersion,
            Protection = new SharedChecklistCacheProtectionOptions
            {
                Compression = over?.Protection?.Compression ?? defaults.Protection.Compression,
                MinBytesToCompress = over?.Protection?.MinBytesToCompress ?? defaults.Protection.MinBytesToCompress,
                CryptographyType = over?.Protection?.CryptographyType ?? defaults.Protection.CryptographyType,
                CryptographyKey = !string.IsNullOrWhiteSpace(over?.Protection?.CryptographyKey)
                    ? over.Protection.CryptographyKey
                    : defaults.Protection.CryptographyKey
            },
            L1Memory = new SharedChecklistL1MemoryTierOptions
            {
                Enabled = over?.L1Memory?.Enabled ?? defaults.L1Memory.Enabled,
                ExpirationSeconds = over?.L1Memory?.ExpirationSeconds ?? defaults.L1Memory.ExpirationSeconds
            },
            L2Distributed = new SharedChecklistL2DistributedTierOptions
            {
                Enabled = defaults.L2Distributed.Enabled && (over?.L2Distributed?.Enabled ?? true),
                Provider = !string.IsNullOrWhiteSpace(over?.L2Distributed?.Provider)
                    ? over.L2Distributed.Provider
                    : defaults.L2Distributed.Provider,
                ExpirationSeconds = over?.L2Distributed?.ExpirationSeconds ?? defaults.L2Distributed.ExpirationSeconds,
                ReadTimeoutMilliseconds = over?.L2Distributed?.ReadTimeoutMilliseconds ?? defaults.L2Distributed.ReadTimeoutMilliseconds,
                WriteTimeoutMilliseconds = over?.L2Distributed?.WriteTimeoutMilliseconds ?? defaults.L2Distributed.WriteTimeoutMilliseconds,
                CircuitBreakerFailureThreshold = over?.L2Distributed?.CircuitBreakerFailureThreshold ?? defaults.L2Distributed.CircuitBreakerFailureThreshold,
                CircuitBreakerBreakDurationSeconds = over?.L2Distributed?.CircuitBreakerBreakDurationSeconds ?? defaults.L2Distributed.CircuitBreakerBreakDurationSeconds
            }
        };
    }

    private ResolvedSharedChecklistCacheProtection? ResolveProtection(
        string profileName,
        SharedChecklistCacheProtectionOptions options)
    {
        if (options.CryptographyType != ECryptoServiceType.AesGcm
            || options.Compression is not (ECompressionType.Zstd or ECompressionType.None))
        {
            LogOnce($"invalid-prot:{profileName}", () =>
                _logger?.LogError(
                    "Cache startup error (Operation={Operation}, Profile={Profile}, Level={Level}, Result={Result}). Protection accepts only CryptographyType AesGcm and Compression Zstd or None; L1 and L2 are disabled.",
                    StartupOperation,
                    profileName,
                    "Protect",
                    "Error"));
            return null;
        }

        if (!IsValidBase64Key(options.CryptographyKey))
        {
            LogOnce($"invalid-key:{profileName}", () =>
                _logger?.LogError(
                    "Cache startup error (Operation={Operation}, Profile={Profile}, Level={Level}, Result={Result}). Protection CryptographyKey must be a valid Base64 string encoding 32 bytes; L1 and L2 are disabled.",
                    StartupOperation,
                    profileName,
                    "Protect",
                    "Error"));
            return null;
        }

        return new ResolvedSharedChecklistCacheProtection(
            Enabled: true,
            Compression: options.Compression,
            MinBytesToCompress: Math.Max(1, options.MinBytesToCompress),
            CryptographyType: options.CryptographyType,
            CryptographyKey: options.CryptographyKey!.Trim());
    }

    private ResolvedSharedChecklistL2Tier ResolveL2Tier(
        string profileName,
        SharedChecklistL2DistributedTierOptions options,
        CacheConfigurationDto? cacheConfig)
    {
        if (!options.Enabled || options.ExpirationSeconds <= 0)
        {
            return CreateDisabledL2Tier();
        }

        if (!Enum.TryParse<ECacheProvider>(options.Provider, ignoreCase: true, out var provider)
            || provider != ECacheProvider.Redis)
        {
            LogOnce($"invalid-l2:{profileName}", () =>
                _logger?.LogError(
                    "Cache startup error (Operation={Operation}, Profile={Profile}, Level={Level}, Result={Result}). Unsupported L2 provider '{Provider}'; only Redis (TCP/TLS) is allowed.",
                    StartupOperation,
                    profileName,
                    L2Level,
                    DisabledResult,
                    options.Provider));
            return CreateDisabledL2Tier();
        }

        if (cacheConfig is not null)
        {
            if (HasCustomDistributedOverride(cacheConfig.ProviderOptions?.CustomDistributed))
            {
                LogOnce($"custom-dist:{profileName}", () =>
                    _logger?.LogError(
                        "Cache startup error (Operation={Operation}, Profile={Profile}, Level={Level}, Result={Result}). CacheConfig CustomDistributed ConnectionString must be empty and effective SSL scheme must be rediss; L2 disabled.",
                        StartupOperation,
                        profileName,
                        L2Level,
                        DisabledResult));
                return CreateDisabledL2Tier();
            }

            var connectionString = cacheConfig.ProviderOptions?.Redis?.ConnectionString;
            if (string.IsNullOrWhiteSpace(connectionString))
            {
                LogOnce($"missing-redis:{profileName}", () =>
                    _logger?.LogWarning(
                        "Cache startup warning (Operation={Operation}, Profile={Profile}, Level={Level}, Result={Result}). Redis connection string is empty; running with L1 + database.",
                        StartupOperation,
                        profileName,
                        L2Level,
                        DisabledResult));
                return CreateDisabledL2Tier();
            }

            if (!HasTlsEnabled(connectionString))
            {
                LogOnce($"insecure-redis:{profileName}", () =>
                    _logger?.LogError(
                        "Cache startup error (Operation={Operation}, Profile={Profile}, Level={Level}, Result={Result}). Redis connection string must enforce TLS (rediss:// URI, or ssl=True in the classic format); L2 disabled.",
                        StartupOperation,
                        profileName,
                        L2Level,
                        DisabledResult));
                return CreateDisabledL2Tier();
            }
        }

        return new ResolvedSharedChecklistL2Tier(
            Enabled: true,
            Provider: ECacheProvider.Redis,
            ExpirationSeconds: options.ExpirationSeconds,
            ReadTimeoutMilliseconds: Math.Max(10, options.ReadTimeoutMilliseconds),
            WriteTimeoutMilliseconds: Math.Max(10, options.WriteTimeoutMilliseconds),
            CircuitBreakerFailureThreshold: Math.Max(1, options.CircuitBreakerFailureThreshold),
            CircuitBreakerBreakDurationSeconds: Math.Max(1, options.CircuitBreakerBreakDurationSeconds));
    }

    private void LogOnce(string key, Action logAction)
    {
        if (_loggedKeys.TryAdd(key, 0))
        {
            logAction();
        }
    }

    private static bool IsValidBase64Key(string? rawKey)
    {
        if (string.IsNullOrWhiteSpace(rawKey))
        {
            return false;
        }

        Span<byte> buffer = stackalloc byte[RequiredKeyLengthBytes];
        var isValid = Convert.TryFromBase64String(rawKey.Trim(), buffer, out var bytesWritten)
            && bytesWritten == RequiredKeyLengthBytes;
        CryptographicOperations.ZeroMemory(buffer);
        return isValid;
    }

    private static bool HasCustomDistributedOverride(CustomDistributedOptions? options) =>
        options is not null
        && (!string.IsNullOrWhiteSpace(options.ConnectionString)
            || !IsTlsScheme(ResolveEffectiveSslScheme(options))
            || (options.SupportedSchemes is { Length: > 0 } supported && !supported.Any(IsTlsScheme)));

    private static string ResolveEffectiveSslScheme(CustomDistributedOptions options)
    {
        if (!string.IsNullOrWhiteSpace(options.SslScheme))
        {
            return options.SslScheme;
        }

        return string.IsNullOrWhiteSpace(options.Scheme) ? TlsUriScheme : options.Scheme;
    }

    private static bool IsTlsScheme(string? scheme) =>
        string.Equals(scheme, TlsUriScheme, StringComparison.OrdinalIgnoreCase);

    private static bool HasTlsEnabled(string connectionString)
    {
        var trimmed = connectionString.Trim();
        if (trimmed.Contains(UriSeparator, StringComparison.Ordinal))
        {
            return trimmed.StartsWith(TlsUriScheme + UriSeparator, StringComparison.OrdinalIgnoreCase);
        }

        try
        {
            return ConfigurationOptions.Parse(trimmed).Ssl;
        }
        catch (Exception)
        {
            return false;
        }
    }

    private static ResolvedMultiTierCacheProfile CreateDisabledProfile(
        string profileName,
        string keyNamespace = "default",
        string keyVersion = "v1") =>
        new(
            ProfileName: profileName,
            Enabled: false,
            IsLegacyMode: false,
            KeyNamespace: keyNamespace,
            KeyVersion: keyVersion,
            Protection: new ResolvedSharedChecklistCacheProtection(
                Enabled: false,
                Compression: ECompressionType.None,
                MinBytesToCompress: 1024,
                CryptographyType: ECryptoServiceType.None,
                CryptographyKey: null),
            L1: new ResolvedSharedChecklistL1Tier(Enabled: false, ExpirationSeconds: 0),
            L2: CreateDisabledL2Tier());

    private static ResolvedSharedChecklistL2Tier CreateDisabledL2Tier() =>
        new(
            Enabled: false,
            Provider: ECacheProvider.Redis,
            ExpirationSeconds: 0,
            ReadTimeoutMilliseconds: 300,
            WriteTimeoutMilliseconds: 1000,
            CircuitBreakerFailureThreshold: 3,
            CircuitBreakerBreakDurationSeconds: 30);
}
