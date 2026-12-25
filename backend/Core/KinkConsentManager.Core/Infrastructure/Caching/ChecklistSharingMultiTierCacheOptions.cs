using SmartCoreHub.Core.SDK.Domain.Enums;

namespace KinkConsentManager.Core.Infrastructure.Caching;

/// <summary>
/// Opções de cache resiliente em dois níveis (L1 em memória + L2 Redis TCP/TLS) para checklists públicos compartilhados.
/// Configurável pela seção <see cref="SectionName"/> ou variáveis de ambiente <c>ChecklistSharing__MultiTierCache__*</c>.
/// </summary>
public sealed class ChecklistSharingMultiTierCacheOptions
{
    /// <summary>Nome da seção de configuração.</summary>
    public const string SectionName = "ChecklistSharing:MultiTierCache";

    /// <summary>Habilita/desabilita o cache em dois níveis para compartilhamentos.</summary>
    public bool Enabled { get; set; } = true;

    /// <summary>Opções de proteção única (compressão + cifra) aplicadas antes de gravar no L1 e no L2.</summary>
    public SharedChecklistCacheProtectionOptions Protection { get; set; } = new();

    /// <summary>Configuração do nível L1 em memória local.</summary>
    public SharedChecklistL1MemoryTierOptions L1Memory { get; set; } = new();

    /// <summary>Configuração do nível L2 distribuído (Redis TCP/TLS).</summary>
    public SharedChecklistL2DistributedTierOptions L2Distributed { get; set; } = new();
}

/// <summary>
/// Opções de proteção única (Compress → Encrypt) do conteúdo salvo em L1 e L2.
/// </summary>
public sealed class SharedChecklistCacheProtectionOptions
{
    /// <summary>Algoritmo de compressão aplicado antes da cifra (padrão: <see cref="ECompressionType.Zstd"/> = 3).</summary>
    public ECompressionType Compression { get; set; } = ECompressionType.Zstd;

    /// <summary>Tamanho mínimo em bytes para acionar compressão.</summary>
    public int MinBytesToCompress { get; set; } = 1024;

    /// <summary>Algoritmo de criptografia aplicado antes de gravar em L1 e L2 (padrão: <see cref="ECryptoServiceType.AesGcm"/> = 2).</summary>
    public ECryptoServiceType CryptographyType { get; set; } = ECryptoServiceType.AesGcm;

    /// <summary>Chave exclusiva do cache (32 bytes em Base64). Nunca reutilizar KEK ou segredo JWT.</summary>
    public string? CryptographyKey { get; set; }
}

/// <summary>
/// Opções do nível L1 (memória local) do cache de compartilhamentos.
/// </summary>
public sealed class SharedChecklistL1MemoryTierOptions
{
    /// <summary>Habilita/desabilita o nível L1.</summary>
    public bool Enabled { get; set; } = true;

    /// <summary>Tempo fixo de expiração em segundos para entradas L1, igual para todos os links (padrão: 300 s).</summary>
    public int ExpirationSeconds { get; set; } = 300;
}

/// <summary>
/// Opções do nível L2 (distribuído via Redis TCP/TLS) do cache de compartilhamentos.
/// </summary>
public sealed class SharedChecklistL2DistributedTierOptions
{
    /// <summary>Habilita/desabilita o nível L2 (no <c>appsettings.json</c> o padrão é <c>true</c>).</summary>
    public bool Enabled { get; set; }

    /// <summary>Provedor do SDK suportado para L2 (padrão e único aceito: <c>Redis</c>).</summary>
    public string Provider { get; set; } = "Redis";

    /// <summary>Tempo fixo de expiração em segundos para entradas L2, igual para todos os links (padrão: 3600 s).</summary>
    public int ExpirationSeconds { get; set; } = 3600;

    /// <summary>Timeout pessimista em milissegundos para leituras em L2.</summary>
    public int ReadTimeoutMilliseconds { get; set; } = 300;

    /// <summary>Timeout pessimista em milissegundos para escritas e remoções em L2.</summary>
    public int WriteTimeoutMilliseconds { get; set; } = 1000;

    /// <summary>Quantidade consecutiva de falhas para abrir o circuit breaker de L2.</summary>
    public int CircuitBreakerFailureThreshold { get; set; } = 3;

    /// <summary>Tempo em segundos que o circuit breaker de L2 permanece aberto antes de tentar fechar novamente.</summary>
    public int CircuitBreakerBreakDurationSeconds { get; set; } = 30;
}
