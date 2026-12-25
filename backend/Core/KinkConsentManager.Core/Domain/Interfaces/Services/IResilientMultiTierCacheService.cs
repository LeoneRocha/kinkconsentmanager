namespace KinkConsentManager.Core.Domain.Interfaces.Services;

/// <summary>
/// Contrato genérico para cache resiliente em dois níveis (L1 em memória + L2 Redis TCP/TLS)
/// orientado a perfis nomeados (ex.: <c>ChecklistSharing</c>, <c>AuthIdentityLookup</c>).
/// Encapsula hash SHA-256 da chave, proteção única (Zstd + AES-GCM), resiliência Polly por perfil,
/// autocura de entradas ilegíveis e logs estruturados (<c>RN-27</c>).
/// </summary>
public interface IResilientMultiTierCacheService
{
    /// <summary>
    /// Tenta obter um valor tipado do perfil informado (L1 → L2 com promoção automática para L1).
    /// </summary>
    /// <typeparam name="T">Tipo de referência serializável armazenado no cache.</typeparam>
    /// <param name="profileName">Nome do perfil configurado em <c>MultiTierCache:Profiles</c>.</param>
    /// <param name="rawKeyPart">Identificador lógico de entrada (sempre convertido em hash SHA-256; nunca gravado em claro).</param>
    /// <param name="cancellationToken">Token de cancelamento da requisição.</param>
    /// <returns>Valor desserializado ou <c>null</c> em miss, perfil desabilitado ou falha isolada.</returns>
    Task<T?> TryGetAsync<T>(
        string profileName,
        string rawKeyPart,
        CancellationToken cancellationToken = default)
        where T : class;

    /// <summary>
    /// Grava um valor protegido uma única vez nos níveis efetivos (L1 e/ou L2) do perfil informado.
    /// </summary>
    /// <typeparam name="T">Tipo de referência serializável.</typeparam>
    /// <param name="profileName">Nome do perfil configurado.</param>
    /// <param name="rawKeyPart">Identificador lógico de entrada (convertido em hash SHA-256).</param>
    /// <param name="value">Valor a proteger e gravar.</param>
    /// <param name="cancellationToken">Token de cancelamento da requisição.</param>
    Task SetAsync<T>(
        string profileName,
        string rawKeyPart,
        T value,
        CancellationToken cancellationToken = default)
        where T : class;

    /// <summary>
    /// Remove a entrada de L1 e L2 no perfil informado, independentemente da flag de leitura,
    /// sem usar circuit breaker e com retry isolado no L2 (<c>RN-03</c>, <c>RN-04</c>, <c>RN-20</c>).
    /// </summary>
    /// <param name="profileName">Nome do perfil configurado.</param>
    /// <param name="rawKeyPart">Identificador lógico de entrada (convertido em hash SHA-256).</param>
    /// <param name="cancellationToken">Ignorado internamente no L2 para garantir invalidação pós-commit.</param>
    Task InvalidateAsync(
        string profileName,
        string rawKeyPart,
        CancellationToken cancellationToken = default);
}
