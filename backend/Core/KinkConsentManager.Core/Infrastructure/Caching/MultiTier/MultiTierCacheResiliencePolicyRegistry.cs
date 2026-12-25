using System.Collections.Concurrent;
using System.Text.Json;
using Polly;
using Polly.Timeout;
using SmartCoreHub.Core.SDK.Domain.Enums;

namespace KinkConsentManager.Core.Infrastructure.Caching.MultiTier;

/// <summary>
/// Registro Singleton de políticas Polly isoladas por <c>(profileName, provider)</c> (<c>D2</c>).
/// Leitura e escrita do mesmo perfil compartilham um circuit breaker clássico;
/// remoção nunca usa circuit breaker e sempre tenta uma vez adicional.
/// </summary>
public interface IMultiTierCacheResiliencePolicyRegistry
{
    /// <summary>
    /// Obtém ou cria a política composta de leitura (circuit breaker por perfil/provedor + timeout pessimista).
    /// </summary>
    IAsyncPolicy GetOrCreateReadPolicy(
        string profileName,
        ECacheProvider provider,
        int readTimeoutMilliseconds,
        int failureThreshold,
        int breakDurationSeconds,
        Action? onBreak = null,
        Action? onReset = null);

    /// <summary>
    /// Obtém ou cria a política composta de escrita (circuit breaker por perfil/provedor + timeout pessimista).
    /// </summary>
    IAsyncPolicy GetOrCreateWritePolicy(
        string profileName,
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
        string profileName,
        ECacheProvider provider,
        int writeTimeoutMilliseconds);
}

/// <summary>
/// Implementação thread-safe em memória de <see cref="IMultiTierCacheResiliencePolicyRegistry"/>.
/// Exclui <see cref="OperationCanceledException"/> e <see cref="JsonException"/> do circuit breaker (<c>RN-19</c>).
/// </summary>
public sealed class MultiTierCacheResiliencePolicyRegistry : IMultiTierCacheResiliencePolicyRegistry
{
    private readonly ConcurrentDictionary<string, Polly.CircuitBreaker.AsyncCircuitBreakerPolicy> _circuitBreakers =
        new(StringComparer.Ordinal);

    private readonly ConcurrentDictionary<string, IAsyncPolicy> _policies = new(StringComparer.Ordinal);

    private sealed record CircuitPolicySettings(
        int TimeoutMilliseconds,
        int FailureThreshold,
        int BreakDurationSeconds,
        Action? OnBreak,
        Action? OnReset);

    /// <inheritdoc />
    public IAsyncPolicy GetOrCreateReadPolicy(
        string profileName,
        ECacheProvider provider,
        int readTimeoutMilliseconds,
        int failureThreshold,
        int breakDurationSeconds,
        Action? onBreak = null,
        Action? onReset = null) =>
        GetOrCreateCircuitWrappedPolicy(
            "read",
            profileName,
            provider,
            new CircuitPolicySettings(readTimeoutMilliseconds, failureThreshold, breakDurationSeconds, onBreak, onReset));

    /// <inheritdoc />
    public IAsyncPolicy GetOrCreateWritePolicy(
        string profileName,
        ECacheProvider provider,
        int writeTimeoutMilliseconds,
        int failureThreshold,
        int breakDurationSeconds,
        Action? onBreak = null,
        Action? onReset = null) =>
        GetOrCreateCircuitWrappedPolicy(
            "write",
            profileName,
            provider,
            new CircuitPolicySettings(writeTimeoutMilliseconds, failureThreshold, breakDurationSeconds, onBreak, onReset));

    /// <inheritdoc />
    public IAsyncPolicy GetOrCreateRemovePolicy(
        string profileName,
        ECacheProvider provider,
        int writeTimeoutMilliseconds)
    {
        var safeTimeoutMs = Math.Max(10, writeTimeoutMilliseconds);
        var key = $"remove:{profileName}:{provider}:{safeTimeoutMs}";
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
        string profileName,
        ECacheProvider provider,
        CircuitPolicySettings settings)
    {
        var (timeoutMilliseconds, failureThreshold, breakDurationSeconds, onBreak, onReset) = settings;
        var safeTimeoutMs = Math.Max(10, timeoutMilliseconds);
        var safeThreshold = Math.Max(1, failureThreshold);
        var safeBreakSeconds = Math.Max(1, breakDurationSeconds);

        var breakerKey = $"cb:{profileName}:{provider}:{safeThreshold}:{safeBreakSeconds}";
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
    private static AsyncTimeoutPolicy CreateTimeoutPolicy(int timeoutMilliseconds) =>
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
