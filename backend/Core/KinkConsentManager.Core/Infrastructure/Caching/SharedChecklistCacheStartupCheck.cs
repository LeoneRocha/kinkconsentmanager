using KinkConsentManager.Core.Infrastructure.Caching.MultiTier;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using SmartCoreHub.Core.SDK.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;

namespace KinkConsentManager.Core.Infrastructure.Caching;

/// <summary>
/// Verificação da subida dos caches de compartilhamento e de identidade: resolve as configurações para que os logs
/// saiam no startup e, com o L2 de compartilhamento efetivo, abre a conexão Redis em segundo plano.
/// Nunca atrasa nem derruba a subida.
/// </summary>
public sealed class SharedChecklistCacheStartupCheck : IHostedService
{
    private const string WarmupKey = "share:warmup";

    private readonly ISharedChecklistMultiTierCacheConfigurationResolver _configResolver;
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly IAppLogger _logger;
    private readonly IMultiTierCacheProfileResolver _profileResolver;

    /// <summary>Inicializa uma nova instância de <see cref="SharedChecklistCacheStartupCheck"/>.</summary>
    /// <param name="configResolver">Resolver da configuração efetiva do cache.</param>
    /// <param name="scopeFactory">Fábrica de escopo; o serviço de cache do SDK só é resolvido no aquecimento.</param>
    /// <param name="logger">Logger transversal (recebe apenas o tipo da exceção).</param>
    /// <param name="profileResolver">Resolver dos perfis; valida o perfil de identidade na subida.</param>
    public SharedChecklistCacheStartupCheck(
        ISharedChecklistMultiTierCacheConfigurationResolver configResolver,
        IServiceScopeFactory scopeFactory,
        IAppLogger logger,
        IMultiTierCacheProfileResolver profileResolver)
    {
        _configResolver = configResolver ?? throw new ArgumentNullException(nameof(configResolver));
        _scopeFactory = scopeFactory ?? throw new ArgumentNullException(nameof(scopeFactory));
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
        _profileResolver = profileResolver ?? throw new ArgumentNullException(nameof(profileResolver));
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

        ValidateAuthIdentityProfile();
        return Task.CompletedTask;
    }

    /// <inheritdoc />
    public Task StopAsync(CancellationToken cancellationToken) => Task.CompletedTask;

    // O resolver registra o erro de configuração (ex.: chave ausente) somente com o perfil ligado.
    private void ValidateAuthIdentityProfile()
    {
        try
        {
            _profileResolver.Resolve(MultiTierCacheProfileNames.AuthIdentityLookup);
        }
        catch (Exception ex)
        {
            LogFailure("L1+L2", ex);
        }
    }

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
