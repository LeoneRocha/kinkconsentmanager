using System.Diagnostics;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Infrastructure.Jobs;
using Microsoft.Extensions.Options;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;

namespace KinkConsentManager.Core.Service.Services;

/// <summary>
/// Núcleo de limpeza (purge) de refresh tokens com <c>ExpiresAtUtc</c> anterior à janela de retenção.
/// </summary>
public sealed class RefreshTokenCleanupService : IRefreshTokenCleanupService
{
    /// <summary>Teto de segurança de lotes por ciclo para evitar execuções excessivamente longas.</summary>
    public const int MaxBatchesPerCycle = 20;

    private readonly IUserKinkRefreshTokenRepository _refreshTokenRepository;
    private readonly IOptionsMonitor<RefreshTokenCleanupOptions> _options;
    private readonly IAppLogger _logger;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="RefreshTokenCleanupService"/>.
    /// </summary>
    public RefreshTokenCleanupService(
        IUserKinkRefreshTokenRepository refreshTokenRepository,
        IOptionsMonitor<RefreshTokenCleanupOptions> options,
        IAppLogger logger)
    {
        _refreshTokenRepository = refreshTokenRepository
            ?? throw new ArgumentNullException(nameof(refreshTokenRepository));
        _options = options ?? throw new ArgumentNullException(nameof(options));
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    /// <inheritdoc />
    public async Task<RefreshTokenCleanupResult> ExecuteAsync(CancellationToken cancellationToken = default)
    {
        var stopwatch = Stopwatch.StartNew();
        var options = _options.CurrentValue ?? new RefreshTokenCleanupOptions();
        var retentionDays = options.EffectiveRetentionDays;
        var cutoffUtc = DateTime.UtcNow.AddDays(-retentionDays);

        if (!options.Enabled)
        {
            stopwatch.Stop();
            _logger.LogInfo(
                "Refresh token cleanup skipped because RefreshTokenCleanup:Enabled is false. RetentionDays={RetentionDays}.",
                retentionDays);

            return new RefreshTokenCleanupResult(
                CutoffUtc: cutoffUtc,
                RetentionDays: retentionDays,
                DeletedCount: 0,
                Duration: stopwatch.Elapsed,
                SkippedBecauseDisabled: true);
        }

        var batchSize = options.EffectiveBatchSize;
        var deletedTotal = 0;

        for (var batchIndex = 0; batchIndex < MaxBatchesPerCycle; batchIndex++)
        {
            cancellationToken.ThrowIfCancellationRequested();

            var deletedInBatch = await _refreshTokenRepository.DeleteExpiredBeforeAsync(
                cutoffUtc,
                batchSize,
                cancellationToken);

            deletedTotal += deletedInBatch;

            if (deletedInBatch < batchSize)
            {
                break;
            }
        }

        stopwatch.Stop();

        _logger.LogInfo(
            "Refresh token cleanup finished. DeletedCount={DeletedCount}, CutoffUtc={CutoffUtc:o}, RetentionDays={RetentionDays}, DurationMs={DurationMs}.",
            deletedTotal,
            cutoffUtc,
            retentionDays,
            stopwatch.ElapsedMilliseconds);

        return new RefreshTokenCleanupResult(
            CutoffUtc: cutoffUtc,
            RetentionDays: retentionDays,
            DeletedCount: deletedTotal,
            Duration: stopwatch.Elapsed,
            SkippedBecauseDisabled: false);
    }
}
