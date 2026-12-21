using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;

namespace KinkConsentManager.Core.Tests.Infrastructure;

/// <summary>
/// Implementação em memória mínima de <see cref="ICacheService"/> para testes do serviço de cache.
/// </summary>
internal sealed class TestCacheService : ICacheService
{
    private sealed record RawJsonEntry(string Json);

    private readonly Dictionary<string, object> _store = new(StringComparer.Ordinal);

    public void SetProvider(ECacheProvider provider)
    {
    }

    public ECacheProvider GetCurrentProvider() => ECacheProvider.Memory;

    public Task<T?> GetAsync<T>(string key) =>
        Task.FromResult(TryGetLocal<T>(key).Value);

    public Task<(bool Found, T? Value)> TryGetAsync<T>(string key) =>
        Task.FromResult(TryGetLocal<T>(key));

    public Task SetAsync<T>(string key, T value, CacheEntryOptions? options = null)
    {
        _store[key] = value!;
        return Task.CompletedTask;
    }

    public Task<bool> RemoveAsync(string key)
    {
        var removed = _store.Remove(key);
        return Task.FromResult(removed);
    }

    public Task<(bool Found, T? Value)> TryGetAsync<T>(string key, ECacheProvider provider) =>
        TryGetAsync<T>(key);

    public Task<T?> GetAsync<T>(string key, ECacheProvider provider) =>
        GetAsync<T>(key);

    public Task SetAsync<T>(string key, T value, CacheEntryOptions? options, ECacheProvider provider) =>
        SetAsync(key, value, options);

    public Task SetAsync<T>(string key, T value, ECacheProvider provider) =>
        SetAsync(key, value, null, provider);

    public Task<bool> RemoveAsync(string key, ECacheProvider provider) =>
        RemoveAsync(key);

    public Task<bool> ExistsAsync(string key) =>
        Task.FromResult(_store.ContainsKey(key));

    public Task<bool> ExistsAsync(string key, ECacheProvider provider) =>
        ExistsAsync(key);

    public async Task<T> GetOrSetAsync<T>(string key, Func<Task<T>> factory, CacheEntryOptions? options = null)
    {
        var cached = TryGetLocal<T>(key);
        if (cached.Found)
        {
            return cached.Value!;
        }

        var value = await factory();
        await SetAsync(key, value, options);
        return value;
    }

    public Task<T> GetOrSetAsync<T>(
        string key,
        Func<Task<T>> factory,
        CacheEntryOptions? options,
        ECacheProvider provider) =>
        GetOrSetAsync(key, factory, options);

    public Task<T> GetOrSetAsync<T>(string key, Func<Task<T>> factory, ECacheProvider provider) =>
        GetOrSetAsync(key, factory, null, provider);

    /// <summary>Grava JSON bruto na chave, simulando uma entrada gravada por uma versão antiga do serializer.</summary>
    public void SeedRawJson(string key, string json) => _store[key] = new RawJsonEntry(json);

    private (bool Found, T? Value) TryGetLocal<T>(string key)
    {
        if (_store.TryGetValue(key, out var value) && value is RawJsonEntry raw)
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
