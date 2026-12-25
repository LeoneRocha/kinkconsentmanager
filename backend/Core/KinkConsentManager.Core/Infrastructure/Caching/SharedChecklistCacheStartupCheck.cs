using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using SmartCoreHub.Core.SDK.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;

namespace KinkConsentManager.Core.Infrastructure.Caching;

/// <summary>
/// Verificação da subida do cache de compartilhamento: resolve a configuração para que os logs saiam no startup
/// e, com o L2 efetivo, abre a conexão Redis em segundo plano. Nunca atrasa nem derruba a subida.
/// </summary>
public sealed class SharedChecklistCacheStartupCheck : IHostedService
{
    private const string WarmupKey = "share:warmup";

    private readonly ISharedChecklistMultiTierCacheConfigurationResolver _configResolver;
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly IAppLogger _logger;

    /// <summary>Inicializa uma nova instância de <see cref="SharedChecklistCacheStartupCheck"/>.</summary>
    /// <param name="configResolver">Resolver da configuração efetiva do cache.</param>
    /// <param name="scopeFactory">Fábrica de escopo; o serviço de cache do SDK só é resolvido no aquecimento.</param>
    /// <param name="logger">Logger transversal (recebe apenas o tipo da exceção).</param>
    public SharedChecklistCacheStartupCheck(
        ISharedChecklistMultiTierCacheConfigurationResolver configResolver,
        IServiceScopeFactory scopeFactory,
        IAppLogger logger)
    {
        _configResolver = configResolver ?? throw new ArgumentNullException(nameof(configResolver));
        _scopeFactory = scopeFactory ?? throw new ArgumentNullException(nameof(scopeFactory));
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    /// <inheritdoc />
    public Task StartAsync(CancellationToken cancellationToken)
    {
        try
        {
            var config = _configResolver.Resolve();
            if (config.Enabled && config.L2.IsEffective)
            {
                // A primeira conexão do SDK é síncrona: roda fora do caminho da subida.
                _ = Task.Run(() => WarmUpAsync(config.L2.Provider), CancellationToken.None);
            }
        }
        catch (Exception ex)
        {
            LogFailure("L1+L2", ex);
        }

        return Task.CompletedTask;
    }

    /// <inheritdoc />
    public Task StopAsync(CancellationToken cancellationToken) => Task.CompletedTask;

    private async Task WarmUpAsync(ECacheProvider provider)
    {
        try
        {
            // Resolver o serviço pode abrir a conexão: fica aqui, fora do caminho da subida e dentro do try.
            await using var scope = _scopeFactory.CreateAsyncScope();
            await scope.ServiceProvider.GetRequiredService<ICacheService>().ExistsAsync(WarmupKey, provider);
        }
        catch (Exception ex)
        {
            LogFailure("L2", ex);
        }
    }

    private void LogFailure(string level, Exception ex) =>
        _logger.LogError(
            "Cache startup error (Operation={Operation}, Level={Level}, ExceptionType={ExceptionType}).",
            "Startup",
            level,
            ex.GetType().Name);
}
