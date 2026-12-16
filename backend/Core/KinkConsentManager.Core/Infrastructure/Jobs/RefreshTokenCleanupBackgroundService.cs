using KinkConsentManager.Core.Domain.Interfaces.Services;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Options;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;

namespace KinkConsentManager.Core.Infrastructure.Jobs;

/// <summary>
/// HostedService opcional de limpeza periódica de refresh tokens.
/// Com <c>HostedService:Enabled = false</c> (padrão App Service) permanece em idle sem executar purge.
/// Quando habilitado, reutiliza o mesmo <see cref="IRefreshTokenCleanupService"/>.
/// </summary>
[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (D.2 job periódico configurável; destino sugerido: SmartCoreHub.Core.SDK.Infrastructure.Jobs.ConfigurablePeriodicBackgroundService<TJob>). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
public sealed class RefreshTokenCleanupBackgroundService : BackgroundService
{
    private static readonly TimeSpan DisabledPollInterval = TimeSpan.FromMinutes(1);

    private readonly IServiceScopeFactory _scopeFactory;
    private readonly IOptionsMonitor<RefreshTokenCleanupOptions> _options;
    private readonly IAppLogger _logger;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="RefreshTokenCleanupBackgroundService"/>.
    /// </summary>
    public RefreshTokenCleanupBackgroundService(
        IServiceScopeFactory scopeFactory,
        IOptionsMonitor<RefreshTokenCleanupOptions> options,
        IAppLogger logger)
    {
        _scopeFactory = scopeFactory ?? throw new ArgumentNullException(nameof(scopeFactory));
        _options = options ?? throw new ArgumentNullException(nameof(options));
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    /// <inheritdoc />
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var initialDelayApplied = false;

        while (!stoppingToken.IsCancellationRequested)
        {
            var options = _options.CurrentValue ?? new RefreshTokenCleanupOptions();
            if (!options.HostedService.Enabled)
            {
                // Idle barato: App Service não consome ciclo de purge continuamente.
                await Task.Delay(DisabledPollInterval, stoppingToken).ConfigureAwait(false);
                continue;
            }

            if (!initialDelayApplied)
            {
                var delaySeconds = options.HostedService.EffectiveInitialDelaySeconds;
                if (delaySeconds > 0)
                {
                    await Task.Delay(TimeSpan.FromSeconds(delaySeconds), stoppingToken).ConfigureAwait(false);
                }

                initialDelayApplied = true;
            }

            try
            {
                using var scope = _scopeFactory.CreateScope();
                var cleanup = scope.ServiceProvider.GetRequiredService<IRefreshTokenCleanupService>();
                await cleanup.ExecuteAsync(stoppingToken).ConfigureAwait(false);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                throw;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Refresh token cleanup hosted cycle failed.");
            }

            await Task.Delay(
                    TimeSpan.FromHours(options.HostedService.EffectiveIntervalHours),
                    stoppingToken)
                .ConfigureAwait(false);
        }
    }
}
