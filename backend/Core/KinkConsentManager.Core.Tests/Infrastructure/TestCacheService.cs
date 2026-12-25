using System.Collections.Concurrent;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;

namespace KinkConsentManager.Core.Tests.Infrastructure;

/// <summary>
/// Implementação em memória de <see cref="ICacheService"/> segregada por provedor para testes unitários multi-tier.
/// </summary>
internal sealed class TestCacheService : ICacheService
{
    private sealed record RawJsonEntry(string Json);

    private readonly ConcurrentDictionary<(ECacheProvider Provider, string Key), object> _store = new();
    private readonly ConcurrentDictionary<(ECacheProvider Provider, string Key), CacheEntryOptions?> _lastSetOptions = new();
    private readonly ConcurrentQueue<(string Operation, ECacheProvider Provider, string Key)> _operations = new();

    /// <summary>Operações executadas (operação, provedor, chave) em ordem cronológica.</summary>
    public IReadOnlyList<(string Operation, ECacheProvider Provider, string Key)> Operations => _operations.ToArray();

    /// <summary>Últimas opções de entrada gravadas por provedor e chave.</summary>
    public IReadOnlyDictionary<(ECacheProvider Provider, string Key), CacheEntryOptions?> LastSetOptions => _lastSetOptions;

    /// <summary>Interceptor opcional para simular timeout ou falha em um provedor específico.</summary>
    public Func<string, ECacheProvider, string, Task>? Interceptor { get; set; }

    public void SetProvider(ECacheProvider provider)
    {
    }

    public ECacheProvider GetCurrentProvider() => ECacheProvider.Memory;

    public async Task<T?> GetAsync<T>(string key) =>
        (await TryGetAsync<T>(key, ECacheProvider.Memory)).Value;

    public Task<(bool Found, T? Value)> TryGetAsync<T>(string key) =>
        TryGetAsync<T>(key, ECacheProvider.Memory);

    public Task SetAsync<T>(string key, T value, CacheEntryOptions? options = null) =>
        SetAsync(key, value, options, ECacheProvider.Memory);

    public Task<bool> RemoveAsync(string key) =>
        RemoveAsync(key, ECacheProvider.Memory);

    public async Task<(bool Found, T? Value)> TryGetAsync<T>(string key, ECacheProvider provider)
    {
        _operations.Enqueue(("get", provider, key));
        if (Interceptor is not null)
        {
            await Interceptor("get", provider, key);
        }

        return TryGetLocal<T>(provider, key);
    }

    public async Task<T?> GetAsync<T>(string key, ECacheProvider provider) =>
        (await TryGetAsync<T>(key, provider)).Value;

    public async Task SetAsync<T>(string key, T value, CacheEntryOptions? options, ECacheProvider provider)
    {
        _operations.Enqueue(("set", provider, key));
        if (Interceptor is not null)
        {
            await Interceptor("set", provider, key);
        }

        _store[(provider, key)] = value!;
        _lastSetOptions[(provider, key)] = options;
    }

    public Task SetAsync<T>(string key, T value, ECacheProvider provider) =>
        SetAsync(key, value, null, provider);

    public async Task<bool> RemoveAsync(string key, ECacheProvider provider)
    {
        _operations.Enqueue(("remove", provider, key));
        if (Interceptor is not null)
        {
            await Interceptor("remove", provider, key);
        }

        return _store.TryRemove((provider, key), out _);
    }

    public Task<bool> ExistsAsync(string key) =>
        ExistsAsync(key, ECacheProvider.Memory);

    public Task<bool> ExistsAsync(string key, ECacheProvider provider) =>
        Task.FromResult(_store.ContainsKey((provider, key)));

    public Task<T> GetOrSetAsync<T>(string key, Func<Task<T>> factory, CacheEntryOptions? options = null) =>
        GetOrSetAsync(key, factory, options, ECacheProvider.Memory);

    public async Task<T> GetOrSetAsync<T>(
        string key,
        Func<Task<T>> factory,
        CacheEntryOptions? options,
        ECacheProvider provider)
    {
        var cached = await TryGetAsync<T>(key, provider);
        if (cached.Found)
        {
            return cached.Value!;
        }

        var value = await factory();
        await SetAsync(key, value, options, provider);
        return value;
    }

    public Task<T> GetOrSetAsync<T>(string key, Func<Task<T>> factory, ECacheProvider provider) =>
        GetOrSetAsync(key, factory, null, provider);

    /// <summary>Grava JSON bruto na chave de L1 (Memory), simulando uma entrada gravada por uma versão antiga do serializer.</summary>
    public void SeedRawJson(string key, string json) =>
        _store[(ECacheProvider.Memory, key)] = new RawJsonEntry(json);

    /// <summary>Grava JSON bruto em um provedor específico para testes de leitura/promoção.</summary>
    public void SeedRawJson(ECacheProvider provider, string key, string json) =>
        _store[(provider, key)] = new RawJsonEntry(json);

    /// <summary>Obtém o objeto bruto armazenado para inspeção (ex.: verificar se L1 salvou bytes comprimidos/cifrados).</summary>
    public object? GetRawStored(ECacheProvider provider, string key) =>
        _store.TryGetValue((provider, key), out var value) ? value : null;

    /// <summary>Limpa o histórico de operações registradas.</summary>
    public void ClearOperations()
    {
        while (_operations.TryDequeue(out _))
        {
        }
    }

    private (bool Found, T? Value) TryGetLocal<T>(ECacheProvider provider, string key)
    {
        if (_store.TryGetValue((provider, key), out var value) && value is RawJsonEntry raw)
        {
            return (true, System.Text.Json.JsonSerializer.Deserialize<T>(raw.Json));
        }

        if (value is T typed)
        {
            return (true, typed);
        }

        return (false, default);
    }
}
