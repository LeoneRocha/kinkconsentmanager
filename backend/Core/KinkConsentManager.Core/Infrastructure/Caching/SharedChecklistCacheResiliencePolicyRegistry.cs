using System.Collections.Concurrent;
using System.Text.Json;
using Polly;
using Polly.CircuitBreaker;
using Polly.Timeout;
using SmartCoreHub.Core.SDK.Domain.Enums;

namespace KinkConsentManager.Core.Infrastructure.Caching;

/// <summary>
/// Registro Singleton de políticas Polly para chamadas ao cache L2 (Redis).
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
/// Implementação thread-safe em memória de <see cref="ISharedChecklistCacheResiliencePolicyRegistry"/>.
/// Usa <see cref="TimeoutStrategy.Pessimistic"/> porque o <c>ICacheService</c> do SDK não recebe <see cref="CancellationToken"/>.
/// </summary>
public sealed class SharedChecklistCacheResiliencePolicyRegistry : ISharedChecklistCacheResiliencePolicyRegistry
{
    private readonly ConcurrentDictionary<string, AsyncCircuitBreakerPolicy> _circuitBreakers = new(StringComparer.Ordinal);
    private readonly ConcurrentDictionary<string, IAsyncPolicy> _policies = new(StringComparer.Ordinal);

    /// <inheritdoc />
    public IAsyncPolicy GetOrCreateReadPolicy(
        string tierName,
        ECacheProvider provider,
        int readTimeoutMilliseconds,
        int failureThreshold,
        int breakDurationSeconds,
        Action? onBreak = null,
        Action? onReset = null) =>
        GetOrCreateCircuitWrappedPolicy(
            "read",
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
        GetOrCreateCircuitWrappedPolicy(
            "write",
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
        int writeTimeoutMilliseconds)
    {
        var safeTimeoutMs = Math.Max(10, writeTimeoutMilliseconds);
        var key = $"remove:{tierName}:{provider}:{safeTimeoutMs}";
        return _policies.GetOrAdd(key, _ =>
        {
            var timeoutPolicy = CreateTimeoutPolicy(safeTimeoutMs);

            // RN-20: remoção sempre tenta o L2, com 1 nova tentativa e sem circuit breaker.
            var retryPolicy = Policy
                .Handle<Exception>(ex => ex is not OperationCanceledException)
                .RetryAsync(retryCount: 1);

            return Policy.WrapAsync(retryPolicy, timeoutPolicy);
        });
    }

    private IAsyncPolicy GetOrCreateCircuitWrappedPolicy(
        string operation,
        string tierName,
        ECacheProvider provider,
        int timeoutMilliseconds,
        int failureThreshold,
        int breakDurationSeconds,
        Action? onBreak,
        Action? onReset)
    {
        var safeTimeoutMs = Math.Max(10, timeoutMilliseconds);
        var safeThreshold = Math.Max(1, failureThreshold);
        var safeBreakSeconds = Math.Max(1, breakDurationSeconds);

        var breakerKey = $"cb:{tierName}:{provider}:{safeThreshold}:{safeBreakSeconds}";
        var policyKey = $"{operation}:{breakerKey}:{safeTimeoutMs}";

        return _policies.GetOrAdd(policyKey, _ =>
        {
            var circuitBreaker = _circuitBreakers.GetOrAdd(
                breakerKey,
                _ => Policy
                    .Handle<Exception>(ex => ex is not OperationCanceledException && ex is not JsonException)
                    .CircuitBreakerAsync(
                        exceptionsAllowedBeforeBreaking: safeThreshold,
                        durationOfBreak: TimeSpan.FromSeconds(safeBreakSeconds),
                        onBreak: (_, _) => onBreak?.Invoke(),
                        onReset: () => onReset?.Invoke()));

            var timeoutPolicy = CreateTimeoutPolicy(safeTimeoutMs);

            // Circuito por fora, timeout por dentro: TimeoutRejectedException conta como falha seguida.
            return Policy.WrapAsync(circuitBreaker, timeoutPolicy);
        });
    }

    // O timeout pessimista abandona a tarefa do SDK. Sem observar a falha tardia dela, o tratador global de exceções
    // não observadas registraria mensagem, host e porta do Redis (RN-23 / RN-27).
    private static IAsyncPolicy CreateTimeoutPolicy(int timeoutMilliseconds) =>
        Policy.TimeoutAsync(
            TimeSpan.FromMilliseconds(timeoutMilliseconds),
            TimeoutStrategy.Pessimistic,
            (_, _, abandonedTask) =>
            {
                _ = abandonedTask.ContinueWith(
                    static task => _ = task.Exception,
                    CancellationToken.None,
                    TaskContinuationOptions.OnlyOnFaulted | TaskContinuationOptions.ExecuteSynchronously,
                    TaskScheduler.Default);
                return Task.CompletedTask;
            });
}
