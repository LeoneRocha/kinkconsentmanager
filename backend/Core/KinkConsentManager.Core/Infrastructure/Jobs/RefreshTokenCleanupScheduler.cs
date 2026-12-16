using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;

namespace KinkConsentManager.Core.Infrastructure.Jobs;

/// <summary>
/// Scheduler singleton que dispara a limpeza de refresh tokens em fire-and-forget,
/// com escopo DI isolado, anti-stampede e exclusão mútua de execução.
/// </summary>
[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (D.2 gatilho anti-stampede; destino sugerido: SmartCoreHub.Core.SDK.Infrastructure.Jobs.ThrottledBackgroundJobTrigger<TJob>). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
public sealed class RefreshTokenCleanupScheduler : IRefreshTokenCleanupScheduler
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly IOptionsMonitor<RefreshTokenCleanupOptions> _options;
    private readonly IAppLogger _logger;
    private readonly Lock _gate = new();
    private DateTime _lastStartedUtc = DateTime.MinValue;
    private int _isRunning;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="RefreshTokenCleanupScheduler"/>.
    /// </summary>
    public RefreshTokenCleanupScheduler(
        IServiceScopeFactory scopeFactory,
        IOptionsMonitor<RefreshTokenCleanupOptions> options,
        IAppLogger logger)
    {
        _scopeFactory = scopeFactory ?? throw new ArgumentNullException(nameof(scopeFactory));
        _options = options ?? throw new ArgumentNullException(nameof(options));
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    /// <inheritdoc />
    public void TrySchedule()
    {
        try
        {
            var options = _options.CurrentValue ?? new RefreshTokenCleanupOptions();
            if (!options.Enabled)
            {
                return;
            }

            var minInterval = TimeSpan.FromMinutes(options.EffectiveMinIntervalMinutes);
            lock (_gate)
            {
                if (minInterval > TimeSpan.Zero &&
                    DateTime.UtcNow - _lastStartedUtc < minInterval)
                {
                    return;
                }

                if (Interlocked.CompareExchange(ref _isRunning, 1, 0) != 0)
                {
                    return;
                }

                _lastStartedUtc = DateTime.UtcNow;
            }

            // Fire-and-forget em ThreadPool: retorna imediatamente sem executar trabalho síncrono na thread da requisição.
            _ = Task.Run(ExecuteSafeAsync);
        }
        catch (Exception ex)
        {
            // TrySchedule nunca deve impactar o fluxo de autenticação.
            _logger.LogError(ex, "Refresh token cleanup scheduling failed (fire-and-forget).");
        }
    }

    /// <inheritdoc />
    public void ScheduleTrimUserActiveTokens(long userKinkId)
    {
        try
        {
            if (userKinkId <= 0)
            {
                return;
            }

            var options = _options.CurrentValue ?? new RefreshTokenCleanupOptions();
            if (!options.Enabled)
            {
                return;
            }

            var maxActiveTokens = options.EffectiveMaxActiveTokensPerUser;
            if (maxActiveTokens <= 0)
            {
                return;
            }

            _ = Task.Run(() => ExecuteTrimUserActiveSafeAsync(userKinkId, maxActiveTokens));
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Active refresh token trim scheduling failed for UserKinkId {UserKinkId}.", userKinkId);
        }
    }

    private async Task ExecuteSafeAsync()
    {
        try
        {
            using var scope = _scopeFactory.CreateScope();
            var cleanup = scope.ServiceProvider.GetRequiredService<IRefreshTokenCleanupService>();
            await cleanup.ExecuteAsync(CancellationToken.None).ConfigureAwait(false);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Refresh token cleanup failed (fire-and-forget).");
        }
        finally
        {
            Interlocked.Exchange(ref _isRunning, 0);
        }
    }

    private async Task ExecuteTrimUserActiveSafeAsync(long userKinkId, int maxActiveTokens)
    {
        try
        {
            using var scope = _scopeFactory.CreateScope();
            var repository = scope.ServiceProvider.GetRequiredService<IUserKinkRefreshTokenRepository>();
            await repository.TrimExcessActiveByUserAsync(
                    userKinkId,
                    maxActiveTokens,
                    DateTime.UtcNow,
                    CancellationToken.None)
                .ConfigureAwait(false);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Active refresh token trim failed for UserKinkId {UserKinkId}.", userKinkId);
        }
    }
}
