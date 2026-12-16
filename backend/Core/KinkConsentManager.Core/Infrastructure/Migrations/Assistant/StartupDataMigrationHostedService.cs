using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Options;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;

namespace KinkConsentManager.Core.Infrastructure.Migrations.Assistant;

/// <summary>
/// Executa <see cref="IDataMigrationAssistant"/> na inicialização quando
/// <c>DataMigration:Enabled</c> e <c>DataMigration:RunOnStartup</c> estiverem ativos.
/// </summary>
[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (C.4 assistente de migração de dados; destino sugerido: SmartCoreHub.Core.SDK.Infrastructure.Data.Migrations.Assistant). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
public sealed class StartupDataMigrationHostedService : IHostedService
{
    private readonly IDataMigrationAssistant _assistant;
    private readonly DataMigrationOptions _options;
    private readonly IAppLogger _logger;
    private Task? _backgroundRun;
    private CancellationTokenSource? _backgroundCts;

    /// <summary>Inicializa o hosted service de migração de startup.</summary>
    public StartupDataMigrationHostedService(
        IDataMigrationAssistant assistant,
        IOptions<DataMigrationOptions> options,
        IAppLogger logger)
    {
        _assistant = assistant ?? throw new ArgumentNullException(nameof(assistant));
        ArgumentNullException.ThrowIfNull(options);
        _options = options.Value ?? new DataMigrationOptions();
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    /// <inheritdoc />
    public async Task StartAsync(CancellationToken cancellationToken)
    {
        if (!_options.Enabled || !_options.RunOnStartup)
        {
            return;
        }

        if (_options.BlockStartupUntilComplete)
        {
            await _assistant.RunAsync(_options.Mode, cancellationToken);
            return;
        }

        _backgroundCts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        _backgroundRun = RunSafeInBackgroundAsync(_backgroundCts.Token);
    }

    /// <inheritdoc />
    public async Task StopAsync(CancellationToken cancellationToken)
    {
        if (_backgroundCts is not null)
        {
            await _backgroundCts.CancelAsync();
        }

        if (_backgroundRun is not null)
        {
            await Task.WhenAny(_backgroundRun, Task.Delay(Timeout.Infinite, cancellationToken));
        }

        _backgroundCts?.Dispose();
    }

    private async Task RunSafeInBackgroundAsync(CancellationToken cancellationToken)
    {
        try
        {
            await _assistant.RunAsync(_options.Mode, cancellationToken);
        }
        catch (OperationCanceledException)
        {
            // Encerramento normal da aplicação.
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "StartupDataMigrationHostedService background run failed.");
        }
    }
}
