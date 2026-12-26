using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Options;
using Microsoft.Extensions.Options;

namespace KinkConsentManager.Core.Service.Security;

/// <summary>
/// Guarda singleton em memória para proteção anti-abuso do formulário de contato:
/// consumo único de desafios, janela móvel por origem+conteúdo e tetos por hora por origem e global.
/// </summary>
public sealed class ContactSubmissionGuard : IContactSubmissionGuard
{
    private static readonly TimeSpan HourlyWindow = TimeSpan.FromHours(1);

    private readonly Lock _sync = new();
    private readonly ContactSupportOptions _options;
    private readonly TimeProvider _timeProvider;
    private readonly Dictionary<string, DateTimeOffset> _consumedChallenges = new(StringComparer.Ordinal);
    private readonly Dictionary<string, List<ReservationEntry>> _entries = new(StringComparer.Ordinal);
    private readonly Dictionary<string, List<ReservationEntry>> _originEntries = new(StringComparer.Ordinal);
    private readonly List<ReservationEntry> _globalReservations = [];

    /// <summary>Inicializa uma nova instância de <see cref="ContactSubmissionGuard"/>.</summary>
    /// <param name="options">Opções do formulário de contato.</param>
    /// <param name="timeProvider">Provedor de tempo (opcional; usa <see cref="TimeProvider.System"/> por padrão).</param>
    public ContactSubmissionGuard(
        IOptions<ContactSupportOptions> options,
        TimeProvider? timeProvider = null)
    {
        ArgumentNullException.ThrowIfNull(options);
        _options = options.Value ?? throw new ArgumentNullException(nameof(options));
        _timeProvider = timeProvider ?? TimeProvider.System;
    }

    /// <inheritdoc />
    public bool TryConsumeChallenge(string challenge, DateTimeOffset expiresAtUtc)
    {
        if (string.IsNullOrWhiteSpace(challenge))
        {
            return false;
        }

        var normalizedChallenge = challenge.Trim().ToLowerInvariant();
        var now = _timeProvider.GetUtcNow();

        lock (_sync)
        {
            PruneExpiredChallenges(now);

            if (_consumedChallenges.ContainsKey(normalizedChallenge))
            {
                return false;
            }

            if (_consumedChallenges.Count >= _options.MaxTrackedKeys)
            {
                return false;
            }

            _consumedChallenges[normalizedChallenge] = expiresAtUtc;
            return true;
        }
    }

    /// <inheritdoc />
    public ContactReservation TryReserve(string originHash, string contentHash)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(originHash);
        ArgumentException.ThrowIfNullOrWhiteSpace(contentHash);

        var now = _timeProvider.GetUtcNow();
        var windowSeconds = Math.Max(1, _options.DuplicateWindowSeconds);
        var windowSpan = TimeSpan.FromSeconds(windowSeconds);
        var key = BuildKey(originHash, contentHash);

        lock (_sync)
        {
            PruneExpiredEntries(_entries, now - windowSpan);
            PruneExpiredEntries(_originEntries, now - HourlyWindow);
            PruneExpiredGlobal(now);

            if (!_entries.TryGetValue(key, out var entryList))
            {
                if (_entries.Count >= _options.MaxTrackedKeys)
                {
                    return CreateDenied(originHash, contentHash, windowSeconds, isGlobalLimitExceeded: false);
                }

                entryList = [];
            }

            if (!_originEntries.TryGetValue(originHash, out var originList))
            {
                if (_originEntries.Count >= _options.MaxTrackedKeys)
                {
                    return CreateDenied(originHash, contentHash, windowSeconds, isGlobalLimitExceeded: false);
                }

                originList = [];
            }

            if (originList.Count >= _options.OriginHourlyLimit)
            {
                var originRetryAfter = ComputeRetryAfterSeconds(originList[0].TimestampUtc, HourlyWindow, now, (int)HourlyWindow.TotalSeconds);
                return CreateDenied(originHash, contentHash, originRetryAfter, isGlobalLimitExceeded: false)
                    with { IsOriginLimitExceeded = true };
            }

            if (_globalReservations.Count >= _options.GlobalHourlyLimit)
            {
                var oldestGlobal = _globalReservations[0].TimestampUtc;
                var globalRetryAfter = ComputeRetryAfterSeconds(oldestGlobal, HourlyWindow, now, (int)HourlyWindow.TotalSeconds);
                return CreateDenied(originHash, contentHash, globalRetryAfter, isGlobalLimitExceeded: true);
            }

            if (entryList.Count >= _options.MaxDuplicateSubmissionsPerWindow)
            {
                var oldestEntry = entryList[0].TimestampUtc;
                var retryAfter = ComputeRetryAfterSeconds(oldestEntry, windowSpan, now, windowSeconds);
                return CreateDenied(originHash, contentHash, retryAfter, isGlobalLimitExceeded: false);
            }

            var reservationId = Guid.NewGuid();
            var entry = new ReservationEntry(reservationId, now);
            entryList.Add(entry);
            _entries[key] = entryList;
            originList.Add(entry);
            _originEntries[originHash] = originList;
            _globalReservations.Add(entry);

            return new ContactReservation
            {
                OriginHash = originHash,
                ContentHash = contentHash,
                TimestampUtc = now,
                GlobalTimestampUtc = now,
                IsAllowed = true,
                RetryAfterSeconds = 0,
                IsGlobalLimitExceeded = false,
                ReservationId = reservationId
            };
        }
    }

    /// <inheritdoc />
    public void Release(ContactReservation reservation)
    {
        if (reservation is null || !reservation.IsAllowed || reservation.ReservationId == Guid.Empty)
        {
            return;
        }

        var key = BuildKey(reservation.OriginHash, reservation.ContentHash);

        lock (_sync)
        {
            RemoveReservation(_entries, key, reservation.ReservationId);
            RemoveReservation(_originEntries, reservation.OriginHash, reservation.ReservationId);

            _globalReservations.RemoveAll(e => e.Id == reservation.ReservationId);
        }
    }

    private static void RemoveReservation(
        Dictionary<string, List<ReservationEntry>> entries,
        string key,
        Guid reservationId)
    {
        if (entries.TryGetValue(key, out var list))
        {
            list.RemoveAll(e => e.Id == reservationId);
            if (list.Count == 0)
            {
                entries.Remove(key);
            }
        }
    }

    private void PruneExpiredChallenges(DateTimeOffset now)
    {
        List<string>? toRemove = null;
        foreach (var pair in _consumedChallenges)
        {
            if (now > pair.Value)
            {
                toRemove ??= [];
                toRemove.Add(pair.Key);
            }
        }

        if (toRemove is null)
        {
            return;
        }

        foreach (var key in toRemove)
        {
            _consumedChallenges.Remove(key);
        }
    }

    private static void PruneExpiredEntries(Dictionary<string, List<ReservationEntry>> entries, DateTimeOffset cutoff)
    {
        List<string>? emptyKeys = null;

        foreach (var pair in entries)
        {
            var list = pair.Value;
            list.RemoveAll(e => e.TimestampUtc <= cutoff);
            if (list.Count == 0)
            {
                emptyKeys ??= [];
                emptyKeys.Add(pair.Key);
            }
        }

        if (emptyKeys is null)
        {
            return;
        }

        foreach (var key in emptyKeys)
        {
            entries.Remove(key);
        }
    }

    private void PruneExpiredGlobal(DateTimeOffset now)
    {
        var cutoff = now - HourlyWindow;
        _globalReservations.RemoveAll(e => e.TimestampUtc <= cutoff);
    }

    private static int ComputeRetryAfterSeconds(
        DateTimeOffset oldestTimestamp,
        TimeSpan window,
        DateTimeOffset now,
        int maxSeconds)
    {
        var remaining = (oldestTimestamp + window - now).TotalSeconds;
        var rounded = (int)Math.Ceiling(remaining);
        return Math.Clamp(rounded, 1, Math.Max(1, maxSeconds));
    }

    private static ContactReservation CreateDenied(
        string originHash,
        string contentHash,
        int retryAfterSeconds,
        bool isGlobalLimitExceeded) =>
        new()
        {
            OriginHash = originHash,
            ContentHash = contentHash,
            IsAllowed = false,
            RetryAfterSeconds = Math.Max(1, retryAfterSeconds),
            IsGlobalLimitExceeded = isGlobalLimitExceeded,
            ReservationId = Guid.Empty
        };

    private static string BuildKey(string originHash, string contentHash) => $"{originHash}|{contentHash}";

    private readonly record struct ReservationEntry(Guid Id, DateTimeOffset TimestampUtc);
}
