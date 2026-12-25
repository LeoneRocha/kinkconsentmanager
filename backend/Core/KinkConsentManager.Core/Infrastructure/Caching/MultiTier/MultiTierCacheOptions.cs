using SmartCoreHub.Core.SDK.Domain.Enums;

namespace KinkConsentManager.Core.Infrastructure.Caching.MultiTier;

/// <summary>
/// Nomes canônicos dos perfis conhecidos de cache multi-tier.
/// </summary>
public static class MultiTierCacheProfileNames
{
    /// <summary>Perfil de cache para checklists públicos compartilhados.</summary>
    public const string ChecklistSharing = "ChecklistSharing";

    /// <summary>Perfil futuro de cache para lookup de identidade na autenticação.</summary>
    public const string AuthIdentityLookup = "AuthIdentityLookup";
}

/// <summary>
/// Opções centralizadas de cache resiliente em dois níveis (<c>Defaults</c> + <c>Profiles</c>).
/// Configurável pela seção <see cref="SectionName"/> ou variáveis <c>MultiTierCache__*</c>.
/// </summary>
public sealed class MultiTierCacheOptions
{
    /// <summary>Nome da seção de configuração.</summary>
    public const string SectionName = "MultiTierCache";

    /// <summary>Configuração padrão herdada por todos os perfis.</summary>
    public MultiTierCacheProfileOptions Defaults { get; set; } = new();

    /// <summary>Sobrescritas nomeadas por perfil de domínio (ex.: <c>ChecklistSharing</c>, <c>AuthIdentityLookup</c>).</summary>
    public Dictionary<string, MultiTierCacheProfileOverrideOptions> Profiles { get; set; } =
        new(StringComparer.OrdinalIgnoreCase);
}

/// <summary>
/// Configuração completa de um perfil de cache multi-tier (ou dos padrões globais).
/// </summary>
public sealed class MultiTierCacheProfileOptions
{
    /// <summary>Habilita/desabilita o perfil.</summary>
    public bool Enabled { get; set; } = true;

    /// <summary>Namespace de chave adicionado após o prefixo global do Redis (ex.: <c>share</c>, <c>auth</c>).</summary>
    public string KeyNamespace { get; set; } = "default";

    /// <summary>Versão lógica do formato de chave para invalidação em lote (ex.: <c>v1</c>, <c>v3</c>).</summary>
    public string KeyVersion { get; set; } = "v1";

    /// <summary>Opções de proteção única (Compress → Encrypt).</summary>
    public SharedChecklistCacheProtectionOptions Protection { get; set; } = new();

    /// <summary>Opções do nível L1 em memória local.</summary>
    public SharedChecklistL1MemoryTierOptions L1Memory { get; set; } = new();

    /// <summary>Opções do nível L2 distribuído (Redis TCP/TLS).</summary>
    public SharedChecklistL2DistributedTierOptions L2Distributed { get; set; } = new() { Enabled = true };
}

/// <summary>
/// Sobrescritas opcionais de um perfil nomeado sobre <see cref="MultiTierCacheOptions.Defaults"/>.
/// Apenas propriedades explicitamente definidas substituem os valores padrão.
/// </summary>
public sealed class MultiTierCacheProfileOverrideOptions
{
    /// <summary>Habilita/desabilita o perfil.</summary>
    public bool? Enabled { get; set; }

    /// <summary>Namespace de chave específico do perfil.</summary>
    public string? KeyNamespace { get; set; }

    /// <summary>Versão de chave específica do perfil.</summary>
    public string? KeyVersion { get; set; }

    /// <summary>Sobrescritas opcionais de proteção (compressão e cifra).</summary>
    public MultiTierCacheProtectionOverrideOptions? Protection { get; set; }

    /// <summary>Sobrescritas opcionais de L1 (memória local).</summary>
    public MultiTierCacheL1OverrideOptions? L1Memory { get; set; }

    /// <summary>Sobrescritas opcionais de L2 (Redis TCP/TLS).</summary>
    public MultiTierCacheL2OverrideOptions? L2Distributed { get; set; }
}

/// <summary>
/// Sobrescritas opcionais de proteção para um perfil.
/// </summary>
public sealed class MultiTierCacheProtectionOverrideOptions
{
    /// <summary>Algoritmo de compressão.</summary>
    public ECompressionType? Compression { get; set; }

    /// <summary>Limiar mínimo em bytes para compressão.</summary>
    public int? MinBytesToCompress { get; set; }

    /// <summary>Algoritmo de criptografia.</summary>
    public ECryptoServiceType? CryptographyType { get; set; }

    /// <summary>Chave exclusiva em Base64 (32 bytes).</summary>
    public string? CryptographyKey { get; set; }
}

/// <summary>
/// Sobrescritas opcionais do nível L1 para um perfil.
/// </summary>
public sealed class MultiTierCacheL1OverrideOptions
{
    /// <summary>Habilita/desabilita o L1 do perfil.</summary>
    public bool? Enabled { get; set; }

    /// <summary>Tempo fixo de expiração do L1 em segundos.</summary>
    public int? ExpirationSeconds { get; set; }
}

/// <summary>
/// Sobrescritas opcionais do nível L2 para um perfil.
/// </summary>
public sealed class MultiTierCacheL2OverrideOptions
{
    /// <summary>Habilita/desabilita o L2 do perfil.</summary>
    public bool? Enabled { get; set; }

    /// <summary>Provedor distribuído (único aceito: <c>Redis</c>).</summary>
    public string? Provider { get; set; }

    /// <summary>Tempo fixo de expiração do L2 em segundos.</summary>
    public int? ExpirationSeconds { get; set; }

    /// <summary>Timeout pessimista de leitura em milissegundos.</summary>
    public int? ReadTimeoutMilliseconds { get; set; }

    /// <summary>Timeout pessimista de escrita/remoção em milissegundos.</summary>
    public int? WriteTimeoutMilliseconds { get; set; }

    /// <summary>Quantidade consecutiva de falhas para abrir o circuit breaker.</summary>
    public int? CircuitBreakerFailureThreshold { get; set; }

    /// <summary>Tempo de abertura do circuit breaker em segundos.</summary>
    public int? CircuitBreakerBreakDurationSeconds { get; set; }
}

/// <summary>
/// Configuração efetiva resolvida de um perfil de cache multi-tier pronto para execução.
/// </summary>
public sealed record ResolvedMultiTierCacheProfile(
    string ProfileName,
    bool Enabled,
    bool IsLegacyMode,
    string KeyNamespace,
    string KeyVersion,
    ResolvedSharedChecklistCacheProtection Protection,
    ResolvedSharedChecklistL1Tier L1,
    ResolvedSharedChecklistL2Tier L2)
{
    /// <summary>Indica se ao menos um nível (L1 ou L2) está efetivamente ativo.</summary>
    public bool IsAnyTierEffective => Enabled && (L1.IsEffective || L2.IsEffective);
}
