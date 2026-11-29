using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Mapping;

namespace KinkConsentManager.Core.Service.Mappings;

/// <summary>
/// Extensões de DI para registrar o adaptador de mapeamento baseado em <c>Riok.Mapperly</c>
/// sem dependência de AutoMapper.
/// </summary>
public static class MapperServiceCollectionExtensions
{
    /// <summary>
    /// Registra <see cref="KinkConsentManagerMapperlyMapper"/> e o adaptador
    /// <see cref="MapperlySmartCoreHubMapperAdapter"/> para <see cref="ISmartCoreHubMapper"/> e <see cref="IAppMapper"/>.
    /// </summary>
    /// <param name="services">Coleção de serviços do container DI.</param>
    /// <returns>A própria coleção de serviços para encadeamento.</returns>
    public static IServiceCollection AddKinkConsentManagerMapper(this IServiceCollection services)
    {
        ArgumentNullException.ThrowIfNull(services);

        services.TryAddSingleton<KinkConsentManagerMapperlyMapper>();
        services.TryAddSingleton<MapperlySmartCoreHubMapperAdapter>();
        services.TryAddSingleton<ISmartCoreHubMapper>(sp =>
            sp.GetRequiredService<MapperlySmartCoreHubMapperAdapter>());
        services.TryAddSingleton<IAppMapper>(sp =>
            sp.GetRequiredService<MapperlySmartCoreHubMapperAdapter>());

        return services;
    }
}
