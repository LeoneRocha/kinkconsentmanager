using System.Collections.Concurrent;
using System.Security.Cryptography;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using Microsoft.AspNetCore.WebUtilities;

namespace KinkConsentManager.Core.Service.Security;

/// <summary>
/// Implementação em memória, thread-safe e de uso único de <see cref="IExternalRedirectCodeStore"/>
/// com TTL curto (60 segundos) e limite máximo de entradas ativas.
/// </summary>
[Obsolete(
    "Migrar para SmartCoreHub.Core.SDK.Infrastructure.Security.ExternalIdentity.InMemoryExternalRedirectCodeStore<TSession> ao publicar a próxima versão do SDK.",
    DiagnosticId = "KCMEXT003")]
public sealed class InMemoryExternalRedirectCodeStore : IExternalRedirectCodeStore
{
    private static readonly TimeSpan EntryTtl = TimeSpan.FromSeconds(60);
    private const int CodeByteLength = 32;
    private const int MaxActiveEntries = 10_000;

    private sealed record Entry(ExternalLoginResponseDto Response, DateTimeOffset ExpiresAtUtc);

    private readonly ConcurrentDictionary<string, Entry> _entries = new(StringComparer.Ordinal);
    private readonly TimeProvider _timeProvider;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="InMemoryExternalRedirectCodeStore"/> usando o relógio UTC do sistema.
    /// </summary>
    public InMemoryExternalRedirectCodeStore()
        : this(TimeProvider.System)
    {
    }

    /// <summary>
    /// Inicializa uma nova instância de <see cref="InMemoryExternalRedirectCodeStore"/> com um <see cref="TimeProvider"/> customizado.
    /// </summary>
    /// <param name="timeProvider">Provedor de tempo utilizado para cálculo e expiração do TTL.</param>
    public InMemoryExternalRedirectCodeStore(TimeProvider timeProvider)
    {
        _timeProvider = timeProvider ?? throw new ArgumentNullException(nameof(timeProvider));
    }

    /// <inheritdoc />
    public string Store(ExternalLoginResponseDto response)
    {
        ArgumentNullException.ThrowIfNull(response);

        var now = _timeProvider.GetUtcNow();
        PurgeExpired(now);

        if (_entries.Count >= MaxActiveEntries)
        {
            EvictOldest();
        }

        var code = WebEncoders.Base64UrlEncode(RandomNumberGenerator.GetBytes(CodeByteLength));
        _entries[code] = new Entry(response, now.Add(EntryTtl));
        return code;
    }

    /// <inheritdoc />
    public bool TryConsume(string code, out ExternalLoginResponseDto? response)
    {
        response = null;
        if (string.IsNullOrWhiteSpace(code))
        {
            return false;
        }

        var now = _timeProvider.GetUtcNow();
        PurgeExpired(now);

        if (!_entries.TryRemove(code, out var entry) || entry.ExpiresAtUtc <= now)
        {
            return false;
        }

        response = entry.Response;
        return true;
    }

    private void PurgeExpired(DateTimeOffset now)
    {
        foreach (var pair in _entries)
        {
            if (pair.Value.ExpiresAtUtc <= now)
            {
                _entries.TryRemove(pair.Key, out _);
            }
        }
    }

    private void EvictOldest()
    {
        string? oldestKey = null;
        var oldestExpiry = DateTimeOffset.MaxValue;

        foreach (var pair in _entries)
        {
            if (pair.Value.ExpiresAtUtc < oldestExpiry)
            {
                oldestExpiry = pair.Value.ExpiresAtUtc;
                oldestKey = pair.Key;
            }
        }

        if (oldestKey is not null)
        {
            _entries.TryRemove(oldestKey, out _);
        }
    }
}
