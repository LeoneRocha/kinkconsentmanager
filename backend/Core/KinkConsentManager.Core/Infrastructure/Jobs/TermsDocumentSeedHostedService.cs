using KinkConsentManager.Core.Domain.Models;
using KinkConsentManager.Core.Infrastructure.DataSeed;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;

namespace KinkConsentManager.Core.Infrastructure.Jobs;

/// <summary>
/// Executa a carga inicial do texto dos Termos após o start. Se o banco ainda não está pronto (ex.: migration pendente),
/// tenta de novo algumas vezes e desiste com aviso, sem derrubar a API. Hash divergente é erro e não é repetido.
/// </summary>
public sealed class TermsDocumentSeedHostedService : BackgroundService
{
    /// <summary>Número máximo de tentativas.</summary>
    public const int MaxAttempts = 5;

    private static readonly TimeSpan RetryDelay = TimeSpan.FromSeconds(20);

    private readonly IServiceProvider _services;
    private readonly IAppLogger _logger;

    /// <summary>Inicializa uma nova instância de <see cref="TermsDocumentSeedHostedService"/>.</summary>
    /// <param name="services">Provedor raiz (cria um escopo por tentativa).</param>
    /// <param name="logger">Logger transversal da aplicação.</param>
    public TermsDocumentSeedHostedService(IServiceProvider services, IAppLogger logger)
    {
        _services = services ?? throw new ArgumentNullException(nameof(services));
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    /// <inheritdoc />
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var terms = _services.GetRequiredService<Microsoft.Extensions.Options.IOptions<KinkConsentManager.Core.Domain.Options.TermsOfUseOptions>>().Value;
        _logger.LogInfo(
            "Terms of Use effective versions: Current={CurrentVersion}, MinimumRequired={MinimumRequiredVersion}.",
            terms.ResolveCurrentVersion(),
            terms.ResolveMinimumRequiredVersion());

        for (var attempt = 1; attempt <= MaxAttempts; attempt++)
        {
            try
            {
                using var scope = _services.CreateScope();
                var seeder = scope.ServiceProvider.GetRequiredService<TermsDocumentSeeder>();
                await seeder.SeedAsync(stoppingToken).ConfigureAwait(false);
                return;
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                return;
            }
            catch (TermsDocumentConflictException ex)
            {
                _logger.LogError(ex, "Terms documents seed aborted: stored text differs from the embedded copy.");
                return;
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Terms documents seed attempt {Attempt} of {Max} failed (database not ready or migration pending?).", attempt, MaxAttempts);
                if (attempt == MaxAttempts)
                {
                    _logger.LogError(ex, "Terms documents seed gave up. Apply the migrations and restart the API.");
                    return;
                }

                try
                {
                    await Task.Delay(RetryDelay, stoppingToken).ConfigureAwait(false);
                }
                catch (OperationCanceledException)
                {
                    return;
                }
            }
        }
    }
}
