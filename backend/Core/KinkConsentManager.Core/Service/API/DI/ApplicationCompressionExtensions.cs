using KinkConsentManager.Core.Domain.DTOs.Compression;
using KinkConsentManager.Core.Domain.Models;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using SmartCoreHub.Core.SDK.Service.Compression.DI;

namespace KinkConsentManager.Core.Service.API.DI;

/// <summary>
/// Registro da definição única de compressão da aplicação (seção <c>Compression</c>) e dos serviços
/// de compressão do <c>SmartCoreHub.Core.SDK</c>.
/// </summary>
public static class ApplicationCompressionExtensions
{
    /// <summary>
    /// Vincula a seção <c>Compression</c>, registra <c>AddCompressionServices</c> do SDK e aplica a mesma definição
    /// ao <see cref="ProfileJsonPayloadSerializer"/> (usado pelos value converters do EF Core).
    /// </summary>
    /// <param name="services">Coleção de serviços da aplicação.</param>
    /// <param name="configuration">Configuração da aplicação contendo a seção <c>Compression</c>.</param>
    /// <returns>A mesma coleção de serviços para encadeamento.</returns>
    public static IServiceCollection AddApplicationCompression(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(services);
        ArgumentNullException.ThrowIfNull(configuration);

        var section = configuration.GetSection(ApplicationCompressionOptions.SectionName);
        services.Configure<ApplicationCompressionOptions>(section);

        var options = section.Get<ApplicationCompressionOptions>() ?? new ApplicationCompressionOptions();
        ProfileJsonPayloadSerializer.Configure(options);

        services.AddCompressionServices();

        return services;
    }
}
