using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Options;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;

namespace KinkConsentManager.Core.Infrastructure.Jobs;

/// <summary>
/// HostedService opt-in que executa uma única vez o <see cref="ChecklistAnswersFormatBackfillJob"/> após o start.
/// Com <c>ChecklistAnswersBackfill:Enabled = false</c> (padrão) não faz nada.
/// </summary>
public sealed class ChecklistAnswersFormatBackfillHostedService : BackgroundService
{
    private readonly IServiceProvider _services;
    private readonly IOptionsMonitor<ChecklistAnswersBackfillOptions> _options;
    private readonly IAppLogger _logger;

    /// <summary>Inicializa uma nova instância de <see cref="ChecklistAnswersFormatBackfillHostedService"/>.</summary>
    public ChecklistAnswersFormatBackfillHostedService(
        IServiceProvider services,
        IOptionsMonitor<ChecklistAnswersBackfillOptions> options,
        IAppLogger logger)
    {
        _services = services ?? throw new ArgumentNullException(nameof(services));
        _options = options ?? throw new ArgumentNullException(nameof(options));
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    /// <inheritdoc />
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var options = _options.CurrentValue ?? new ChecklistAnswersBackfillOptions();
        if (!options.Enabled)
        {
            return;
        }

        try
        {
            if (options.EffectiveInitialDelaySeconds > 0)
            {
                await Task.Delay(TimeSpan.FromSeconds(options.EffectiveInitialDelaySeconds), stoppingToken)
                    .ConfigureAwait(false);
            }

            var job = _services.GetRequiredService<ChecklistAnswersFormatBackfillJob>();
            await job.RunAsync(stoppingToken).ConfigureAwait(false);
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // Encerramento do host durante o backfill: o cursor logado permite retomar.
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Checklist answers backfill failed.");
        }
    }
}
