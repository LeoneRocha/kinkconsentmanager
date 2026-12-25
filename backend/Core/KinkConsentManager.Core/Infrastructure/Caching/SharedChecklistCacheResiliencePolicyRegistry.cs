using KinkConsentManager.Core.Infrastructure.Caching.MultiTier;
using Polly;
using SmartCoreHub.Core.SDK.Domain.Enums;

namespace KinkConsentManager.Core.Infrastructure.Caching;

/// <summary>
/// Registro Singleton de políticas Polly para chamadas ao cache L2 (Redis) do compartilhamento.
/// Leitura e escrita compartilham o mesmo circuit breaker clássico; remoção nunca usa circuit breaker.
/// </summary>
public interface ISharedChecklistCacheResiliencePolicyRegistry
{
    /// <summary>
    /// Obtém ou cria a política composta de leitura (circuit breaker compartilhado + timeout pessimista de leitura).
    /// </summary>
    IAsyncPolicy GetOrCreateReadPolicy(
        string tierName,
        ECacheProvider provider,
        int readTimeoutMilliseconds,
        int failureThreshold,
        int breakDurationSeconds,
        Action? onBreak = null,
        Action? onReset = null);

    /// <summary>
    /// Obtém ou cria a política composta de escrita (circuit breaker compartilhado + timeout pessimista de escrita).
    /// </summary>
    IAsyncPolicy GetOrCreateWritePolicy(
        string tierName,
        ECacheProvider provider,
        int writeTimeoutMilliseconds,
        int failureThreshold,
        int breakDurationSeconds,
        Action? onBreak = null,
        Action? onReset = null);

    /// <summary>
    /// Obtém ou cria a política de remoção (1 nova tentativa + timeout pessimista, sem circuit breaker).
    /// </summary>
    IAsyncPolicy GetOrCreateRemovePolicy(
        string tierName,
        ECacheProvider provider,
        int writeTimeoutMilliseconds);
}

/// <summary>
/// Wrapper fino compatível sobre <see cref="MultiTierCacheResiliencePolicyRegistry"/>.
/// Mantém o contrato específico de compartilhamento enquanto delega toda a construção de políticas Polly ao motor centralizado.
/// </summary>
public sealed class SharedChecklistCacheResiliencePolicyRegistry
    : ISharedChecklistCacheResiliencePolicyRegistry, IMultiTierCacheResiliencePolicyRegistry
{
    private readonly IMultiTierCacheResiliencePolicyRegistry _inner;

    /// <summary>
    /// Inicializa uma nova instância isolada de <see cref="SharedChecklistCacheResiliencePolicyRegistry"/>.
    /// </summary>
    public SharedChecklistCacheResiliencePolicyRegistry()
        : this(new MultiTierCacheResiliencePolicyRegistry())
    {
    }

    /// <summary>
    /// Inicializa uma nova instância delegando para um <see cref="IMultiTierCacheResiliencePolicyRegistry"/> compartilhado.
    /// </summary>
    public SharedChecklistCacheResiliencePolicyRegistry(IMultiTierCacheResiliencePolicyRegistry inner)
    {
        _inner = inner ?? throw new ArgumentNullException(nameof(inner));
    }

    /// <inheritdoc />
    public IAsyncPolicy GetOrCreateReadPolicy(
        string tierName,
        ECacheProvider provider,
        int readTimeoutMilliseconds,
        int failureThreshold,
        int breakDurationSeconds,
        Action? onBreak = null,
        Action? onReset = null) =>
        _inner.GetOrCreateReadPolicy(
            tierName,
            provider,
            readTimeoutMilliseconds,
            failureThreshold,
            breakDurationSeconds,
            onBreak,
            onReset);

    /// <inheritdoc />
    public IAsyncPolicy GetOrCreateWritePolicy(
        string tierName,
        ECacheProvider provider,
        int writeTimeoutMilliseconds,
        int failureThreshold,
        int breakDurationSeconds,
        Action? onBreak = null,
        Action? onReset = null) =>
        _inner.GetOrCreateWritePolicy(
            tierName,
            provider,
            writeTimeoutMilliseconds,
            failureThreshold,
            breakDurationSeconds,
            onBreak,
            onReset);

    /// <inheritdoc />
    public IAsyncPolicy GetOrCreateRemovePolicy(
        string tierName,
        ECacheProvider provider,
        int writeTimeoutMilliseconds) =>
        _inner.GetOrCreateRemovePolicy(tierName, provider, writeTimeoutMilliseconds);
}
