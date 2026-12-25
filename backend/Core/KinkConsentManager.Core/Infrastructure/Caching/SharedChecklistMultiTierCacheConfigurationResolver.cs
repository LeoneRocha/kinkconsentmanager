using System.Security.Cryptography;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Options;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using StackExchange.Redis;

namespace KinkConsentManager.Core.Infrastructure.Caching;

/// <summary>
/// Configuração efetiva resolvida para a proteção única do conteúdo de cache.
/// </summary>
public sealed record ResolvedSharedChecklistCacheProtection(
    bool Enabled,
    ECompressionType Compression,
    int MinBytesToCompress,
    ECryptoServiceType CryptographyType,
    string? CryptographyKey);

/// <summary>
/// Configuração efetiva resolvida para o nível L1 (memória local).
/// </summary>
public sealed record ResolvedSharedChecklistL1Tier(
    bool Enabled,
    int ExpirationSeconds)
{
    /// <summary>Indica se o nível L1 está habilitado e possui expiração positiva.</summary>
    public bool IsEffective => Enabled && ExpirationSeconds > 0;
}

/// <summary>
/// Configuração efetiva resolvida para o nível L2 (Redis TCP/TLS).
/// </summary>
public sealed record ResolvedSharedChecklistL2Tier(
    bool Enabled,
    ECacheProvider Provider,
    int ExpirationSeconds,
    int ReadTimeoutMilliseconds,
    int WriteTimeoutMilliseconds,
    int CircuitBreakerFailureThreshold,
    int CircuitBreakerBreakDurationSeconds)
{
    /// <summary>Indica se o nível L2 está habilitado e possui expiração positiva.</summary>
    public bool IsEffective => Enabled && ExpirationSeconds > 0;
}

/// <summary>
/// Configuração efetiva resolvida para o cache em dois níveis de compartilhamento.
/// </summary>
public sealed record ResolvedSharedChecklistMultiTierCacheConfig(
    bool Enabled,
    bool IsLegacyMode,
    ResolvedSharedChecklistCacheProtection Protection,
    ResolvedSharedChecklistL1Tier L1,
    ResolvedSharedChecklistL2Tier L2)
{
    /// <summary>Indica se ao menos um nível (L1 ou L2) está efetivamente ativo.</summary>
    public bool IsAnyTierEffective => Enabled && (L1.IsEffective || L2.IsEffective);
}

/// <summary>
/// Resolve a configuração efetiva de cache multi-tier do compartilhamento com validação estrita de chave e transporte TLS.
/// </summary>
public interface ISharedChecklistMultiTierCacheConfigurationResolver
{
    /// <summary>
    /// Calcula a configuração efetiva atual da proteção e dos níveis L1 e L2.
    /// </summary>
    ResolvedSharedChecklistMultiTierCacheConfig Resolve();
}

/// <summary>
/// Implementação v0.6 de <see cref="ISharedChecklistMultiTierCacheConfigurationResolver"/>.
/// Aplica fallback legado (<c>ChecklistSharing:Cache</c>), validação estrita da chave de 32 bytes Base64 em
/// <c>Protection:CryptographyKey</c> e exigência de TLS (<c>rediss://</c> ou <c>ssl=True</c>) no Redis L2.
/// </summary>
public sealed class SharedChecklistMultiTierCacheConfigurationResolver : ISharedChecklistMultiTierCacheConfigurationResolver
{
    private const int RequiredKeyLengthBytes = 32;
    private const string TlsUriScheme = "rediss";
    private const string UriSeparator = "://";
    private const string StartupOperation = "Startup";
    private const string DisabledResult = "Disabled";
    private const string L2Level = "L2";

    private readonly IOptionsMonitor<ChecklistSharingMultiTierCacheOptions>? _multiTierOptions;
    private readonly ChecklistSharingMultiTierCacheOptions? _staticMultiTierOptions;
    private readonly IConfiguration? _configuration;
    private readonly IOptions<ChecklistSharingCacheOptions>? _legacyOptions;
    private readonly ChecklistSharingCacheOptions? _staticLegacyOptions;
    private readonly IOptions<CacheConfigurationDto>? _cacheConfiguration;
    private readonly IAppLogger? _logger;
    private readonly bool _forceLegacy;

    private int _loggedInvalidKey;
    private int _loggedInvalidL2Provider;
    private int _loggedMissingRedisConnection;
    private int _loggedInsecureRedisConnection;
    private int _loggedStartupState;
    private int _loggedDisabledByConfiguration;
    private int _loggedInvalidProtection;
    private int _loggedCustomDistributed;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="SharedChecklistMultiTierCacheConfigurationResolver"/>.
    /// </summary>
    public SharedChecklistMultiTierCacheConfigurationResolver(
        IOptionsMonitor<ChecklistSharingMultiTierCacheOptions> multiTierOptions,
        IConfiguration? configuration = null,
        IOptions<ChecklistSharingCacheOptions>? legacyOptions = null,
        IOptions<CacheConfigurationDto>? cacheConfiguration = null,
        IAppLogger? logger = null)
    {
        _multiTierOptions = multiTierOptions ?? throw new ArgumentNullException(nameof(multiTierOptions));
        _configuration = configuration;
        _legacyOptions = legacyOptions;
        _cacheConfiguration = cacheConfiguration;
        _logger = logger;
    }

    private SharedChecklistMultiTierCacheConfigurationResolver(
        ChecklistSharingCacheOptions? legacyOptions,
        ChecklistSharingMultiTierCacheOptions? multiTierOptions,
        IOptions<CacheConfigurationDto>? cacheConfiguration,
        IAppLogger? logger,
        bool forceLegacy)
    {
        _staticLegacyOptions = legacyOptions;
        _staticMultiTierOptions = multiTierOptions;
        _cacheConfiguration = cacheConfiguration;
        _logger = logger;
        _forceLegacy = forceLegacy;
    }

    /// <summary>
    /// Cria um resolver compatível com a configuração legada (<see cref="ChecklistSharingCacheOptions"/>, L1 puro).
    /// </summary>
    public static ISharedChecklistMultiTierCacheConfigurationResolver CreateLegacy(ChecklistSharingCacheOptions legacyOptions)
    {
        ArgumentNullException.ThrowIfNull(legacyOptions);
        return new SharedChecklistMultiTierCacheConfigurationResolver(legacyOptions, null, null, null, forceLegacy: true);
    }

    /// <summary>
    /// Cria um resolver estático com opções multi-tier diretas (útil para testes unitários).
    /// </summary>
    public static ISharedChecklistMultiTierCacheConfigurationResolver CreateStatic(
        ChecklistSharingMultiTierCacheOptions options,
        CacheConfigurationDto? cacheConfiguration = null,
        IAppLogger? logger = null)
    {
        ArgumentNullException.ThrowIfNull(options);
        return new SharedChecklistMultiTierCacheConfigurationResolver(
            null,
            options,
            cacheConfiguration is null ? null : Options.Create(cacheConfiguration),
            logger,
            forceLegacy: false);
    }

    /// <inheritdoc />
    public ResolvedSharedChecklistMultiTierCacheConfig Resolve()
    {
        if (_cacheConfiguration?.Value is { Enabled: false })
        {
            return DisabledByConfiguration();
        }

        if (ShouldUseLegacyFallback())
        {
            var legacyConfig = ResolveLegacyConfig();
            if (!legacyConfig.Enabled)
            {
                LogDisabledByConfiguration();
            }

            return legacyConfig;
        }

        // D7: ChecklistSharing:Cache:Enabled=false é o interruptor geral (L1 e L2, modo novo e legado).
        if ((_staticLegacyOptions ?? _legacyOptions?.Value) is { Enabled: false })
        {
            return DisabledByConfiguration();
        }

        var multiTier = _multiTierOptions?.CurrentValue
            ?? _staticMultiTierOptions
            ?? new ChecklistSharingMultiTierCacheOptions();

        if (!multiTier.Enabled)
        {
            return DisabledByConfiguration();
        }

        var protection = ResolveProtection(multiTier.Protection);
        if (protection is null)
        {
            // RN-17 / RN-22: sem proteção válida, nenhum nível grava ou lê (fail-closed).
            return CreateDisabledConfig();
        }

        var l1 = new ResolvedSharedChecklistL1Tier(
            Enabled: multiTier.L1Memory.Enabled && multiTier.L1Memory.ExpirationSeconds > 0,
            ExpirationSeconds: Math.Max(0, multiTier.L1Memory.ExpirationSeconds));

        var l2 = ResolveL2Tier(multiTier.L2Distributed, _cacheConfiguration?.Value);

        if (Interlocked.Exchange(ref _loggedStartupState, 1) == 0)
        {
            _logger?.LogInfo(
                "Cache startup (Operation={Operation}, Level={Level}, Result={Result}, L1Enabled={L1Enabled}, L1ExpirationSeconds={L1ExpirationSeconds}, L2Enabled={L2Enabled}, L2ExpirationSeconds={L2ExpirationSeconds}).",
                StartupOperation,
                DescribeEffectiveLevels(l1.IsEffective, l2.IsEffective),
                l1.IsEffective || l2.IsEffective ? "Enabled" : DisabledResult,
                l1.IsEffective,
                l1.ExpirationSeconds,
                l2.IsEffective,
                l2.ExpirationSeconds);
        }

        return new ResolvedSharedChecklistMultiTierCacheConfig(
            Enabled: true,
            IsLegacyMode: false,
            Protection: protection,
            L1: l1,
            L2: l2);
    }

    private static string DescribeEffectiveLevels(bool l1, bool l2) =>
        (l1, l2) switch
        {
            (true, false) => "L1",
            (false, true) => L2Level,
            _ => "L1+L2"
        };

    private ResolvedSharedChecklistMultiTierCacheConfig DisabledByConfiguration()
    {
        LogDisabledByConfiguration();
        return CreateDisabledConfig();
    }

    private void LogDisabledByConfiguration()
    {
        if (Interlocked.Exchange(ref _loggedDisabledByConfiguration, 1) == 0)
        {
            _logger?.LogInfo(
                "Cache startup (Operation={Operation}, Level={Level}, Result={Result}). Disabled by configuration.",
                StartupOperation,
                "L1+L2",
                DisabledResult);
        }
    }

    private bool ShouldUseLegacyFallback()
    {
        if (_forceLegacy)
        {
            return true;
        }

        if (_configuration is null)
        {
            return false;
        }

        var sectionExists = _configuration.GetSection(ChecklistSharingMultiTierCacheOptions.SectionName).Exists();
        return !sectionExists && _legacyOptions?.Value is not null;
    }

    private ResolvedSharedChecklistMultiTierCacheConfig ResolveLegacyConfig()
    {
        var legacy = _staticLegacyOptions ?? _legacyOptions?.Value ?? new ChecklistSharingCacheOptions();
        var expirationSeconds = legacy.ExpirationMinutes > 0 ? legacy.ExpirationMinutes * 60 : 0;

        return new ResolvedSharedChecklistMultiTierCacheConfig(
            Enabled: legacy.Enabled,
            IsLegacyMode: true,
            Protection: new ResolvedSharedChecklistCacheProtection(
                Enabled: false,
                Compression: ECompressionType.None,
                MinBytesToCompress: 1024,
                CryptographyType: ECryptoServiceType.None,
                CryptographyKey: null),
            L1: new ResolvedSharedChecklistL1Tier(legacy.Enabled, expirationSeconds),
            L2: CreateDisabledL2Tier());
    }

    private ResolvedSharedChecklistCacheProtection? ResolveProtection(SharedChecklistCacheProtectionOptions options)
    {
        if (options.CryptographyType != ECryptoServiceType.AesGcm
            || options.Compression is not (ECompressionType.Zstd or ECompressionType.None))
        {
            LogInvalidProtection(
                ref _loggedInvalidProtection,
                "Cache startup error (Operation={Operation}, Level={Level}, Result={Result}). Protection accepts only CryptographyType AesGcm and Compression Zstd or None; L1 and L2 are disabled.");
            return null;
        }

        if (!IsValidBase64Key(options.CryptographyKey))
        {
            LogInvalidProtection(
                ref _loggedInvalidKey,
                "Cache startup error (Operation={Operation}, Level={Level}, Result={Result}). Protection CryptographyKey must be a valid Base64 string encoding 32 bytes; L1 and L2 are disabled.");
            return null;
        }

        return new ResolvedSharedChecklistCacheProtection(
            Enabled: true,
            Compression: options.Compression,
            MinBytesToCompress: Math.Max(1, options.MinBytesToCompress),
            CryptographyType: options.CryptographyType,
            CryptographyKey: options.CryptographyKey!.Trim());
    }

    private void LogInvalidProtection(ref int alreadyLogged, string message)
    {
        if (Interlocked.Exchange(ref alreadyLogged, 1) == 0)
        {
            _logger?.LogError(message, StartupOperation, "Protect", "Error");
        }
    }

    private ResolvedSharedChecklistL2Tier ResolveL2Tier(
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
            if (Interlocked.Exchange(ref _loggedInvalidL2Provider, 1) == 0)
            {
                _logger?.LogError(
                    "Cache startup error (Operation={Operation}, Level={Level}, Result={Result}). Unsupported L2 provider '{Provider}'; only Redis (TCP/TLS) is allowed.",
                    StartupOperation,
                    L2Level,
                    DisabledResult,
                    options.Provider);
            }

            return CreateDisabledL2Tier();
        }

        if (cacheConfig is not null)
        {
            if (HasCustomDistributedOverride(cacheConfig.ProviderOptions?.CustomDistributed))
            {
                if (Interlocked.Exchange(ref _loggedCustomDistributed, 1) == 0)
                {
                    _logger?.LogError(
                        "Cache startup error (Operation={Operation}, Level={Level}, Result={Result}). CacheConfig CustomDistributed ConnectionString must be empty, the effective SSL scheme (SslScheme, else Scheme) must be rediss and SupportedSchemes, when set, must contain rediss; L2 disabled.",
                        StartupOperation,
                        L2Level,
                        DisabledResult);
                }

                return CreateDisabledL2Tier();
            }

            var connectionString = cacheConfig.ProviderOptions?.Redis?.ConnectionString;
            if (string.IsNullOrWhiteSpace(connectionString))
            {
                if (Interlocked.Exchange(ref _loggedMissingRedisConnection, 1) == 0)
                {
                    _logger?.LogWarning(
                        "Cache startup warning (Operation={Operation}, Level={Level}, Result={Result}). Redis connection string is empty; running with L1 + database.",
                        StartupOperation,
                        L2Level,
                        DisabledResult);
                }

                return CreateDisabledL2Tier();
            }

            if (!HasTlsEnabled(connectionString))
            {
                if (Interlocked.Exchange(ref _loggedInsecureRedisConnection, 1) == 0)
                {
                    _logger?.LogError(
                        "Cache startup error (Operation={Operation}, Level={Level}, Result={Result}). Redis connection string must enforce TLS (rediss:// URI, or ssl=True in the classic format); L2 disabled.",
                        StartupOperation,
                        L2Level,
                        DisabledResult);
                }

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

    // O SDK prioriza a ConnectionString de CustomDistributed sobre a do Redis e usa o esquema efetivo dele para ligar o TLS.
    private static bool HasCustomDistributedOverride(CustomDistributedOptions? options) =>
        options is not null
        && (!string.IsNullOrWhiteSpace(options.ConnectionString)
            || !IsTlsScheme(ResolveEffectiveSslScheme(options))
            || (options.SupportedSchemes is { Length: > 0 } supported && !supported.Any(IsTlsScheme)));

    // Mesma precedência do SDK (SslScheme, Scheme, rediss): valor em branco é ignorado e não há Trim.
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

        // Em URI o SDK liga o TLS apenas pelo esquema; "?ssl=true" é ignorado.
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
            // Erro de leitura torna a conexão inválida; a string nunca é registrada.
            return false;
        }
    }

    private static ResolvedSharedChecklistMultiTierCacheConfig CreateDisabledConfig() =>
        new(
            Enabled: false,
            IsLegacyMode: false,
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
