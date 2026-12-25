using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Infrastructure.Caching;
using KinkConsentManager.Core.Infrastructure.Caching.MultiTier;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Service.API.DI.Observability.Extensions;

namespace KinkConsentManager.Core.Service.API.DI;

/// <summary>
/// Categoria 2 — Cache resiliente em dois níveis (L1 Memory + L2 Redis TCP/TLS via SmartCoreHub.Core.SDK).
/// </summary>
public static class MultiTierCachingExtensions
{
    /// <summary>
    /// Registra o provedor de cache do SDK, as opções centralizadas e legadas, o motor genérico
    /// <see cref="IResilientMultiTierCacheService"/>, os wrappers de domínio (compartilhamento e autenticação)
    /// e a verificação de inicialização do cache.
    /// </summary>
    /// <param name="services">Coleção de serviços.</param>
    /// <param name="configuration">Configuração da aplicação.</param>
    /// <returns>A própria coleção <paramref name="services"/>.</returns>
    public static IServiceCollection AddKcmMultiTierCaching(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(services);
        ArgumentNullException.ThrowIfNull(configuration);

        // Provedores de cache do SDK (Memory, Redis TCP/TLS e ICachePayloadTransformService)
        services.AddSdkCachingFromConfiguration(configuration);

        // Opções de configuração (builder.Services.Configure)
        // - MultiTierCache: motor centralizado por perfis nomeados (Defaults + Profiles)
        services.Configure<MultiTierCacheOptions>(
            configuration.GetSection(MultiTierCacheOptions.SectionName));
        // - ChecklistSharing:Cache: interruptor geral e TTL legado em memória (D7)
        services.Configure<ChecklistSharingCacheOptions>(
            configuration.GetSection(ChecklistSharingCacheOptions.SectionName));
        // - ChecklistSharing:MultiTierCache: retrocompatibilidade do perfil ChecklistSharing (D1)
        services.Configure<ChecklistSharingMultiTierCacheOptions>(
            configuration.GetSection(ChecklistSharingMultiTierCacheOptions.SectionName));

        // Resolvers e registro compartilhado de políticas Polly (circuit breaker isolado por perfil/provedor)
        services.AddSingleton<ISharedChecklistMultiTierCacheConfigurationResolver, SharedChecklistMultiTierCacheConfigurationResolver>();
        services.AddSingleton<IMultiTierCacheResiliencePolicyRegistry, MultiTierCacheResiliencePolicyRegistry>();
        services.AddSingleton<IMultiTierCacheProfileResolver, MultiTierCacheProfileResolver>();
        services.AddSingleton<ISharedChecklistCacheResiliencePolicyRegistry>(sp =>
            new SharedChecklistCacheResiliencePolicyRegistry(
                sp.GetRequiredService<IMultiTierCacheResiliencePolicyRegistry>()));

        // Motor centralizado reutilizável (L1 -> L2, proteção única Zstd + AES-GCM, autocura e logs RN-27)
        services.AddScoped<IResilientMultiTierCacheService>(sp => new ResilientMultiTierCacheService(
            sp.GetRequiredService<ICacheService>(),
            sp.GetRequiredService<IMultiTierCacheProfileResolver>(),
            sp.GetRequiredService<IMultiTierCacheResiliencePolicyRegistry>(),
            sp.GetService<IAppLogger>(),
            sp.GetRequiredService<ICachePayloadTransformService>()));

        // Wrappers finos de domínio sobre o motor centralizado
        services.AddScoped<ISharedChecklistCacheService>(sp => new SharedChecklistCacheService(
            sp.GetRequiredService<ICacheService>(),
            sp.GetRequiredService<ISharedChecklistMultiTierCacheConfigurationResolver>(),
            sp.GetRequiredService<ISharedChecklistCacheResiliencePolicyRegistry>(),
            sp.GetService<IAppLogger>(),
            sp.GetRequiredService<ICachePayloadTransformService>()));
        services.AddScoped<IAuthIdentityCacheService, AuthIdentityCacheService>();

        // Emite os logs de configuração do cache na subida (RN-17 / RN-27) e aquece a conexão do L2 em segundo plano.
        services.AddHostedService<SharedChecklistCacheStartupCheck>();

        return services;
    }
}
