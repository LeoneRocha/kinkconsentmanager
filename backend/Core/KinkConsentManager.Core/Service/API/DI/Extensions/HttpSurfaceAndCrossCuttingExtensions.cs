using System.Text.Json.Serialization;
using KinkConsentManager.Core.Domain.Options;
using KinkConsentManager.Core.Service.Mappings;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using SmartCoreHub.Core.SDK.Infrastructure.DependencyInjection;
using SmartCoreHub.Core.SDK.Infrastructure.Filters;
using SmartCoreHub.Core.SDK.Service.API.DI.Cors.Extensions;
using SmartCoreHub.Core.SDK.Service.API.DI.Cors.Options;
using SmartCoreHub.Core.SDK.Service.API.DI.Documentation.Extensions;
using SmartCoreHub.Core.SDK.Service.API.DI.Hosting.Extensions;
using SmartCoreHub.Core.SDK.Service.API.DI.Observability.Extensions;
using SmartCoreHub.Core.SDK.Service.API.DI.Security.Extensions;
using SmartCoreHub.Core.SDK.Service.DependenciesCollection.Extensions;
using SmartCoreHub.Core.SDK.Service.Security;

namespace KinkConsentManager.Core.Service.API.DI;

/// <summary>
/// Categoria 8 — Superfície HTTP (JSON, filtros MVC, Swagger/OpenAPI, CORS, cabeçalhos de segurança)
/// e serviços transversais (Serilog, Mapperly e validação anti-ciclo do grafo DI).
/// </summary>
public static class HttpSurfaceAndCrossCuttingExtensions
{
    /// <summary>
    /// Configura serialização JSON de enums, filtro de envelopes localizados, documentação OpenAPI/Swagger,
    /// CORS com credenciais, cabeçalhos HTTP de segurança, logger Serilog, Mapperly e validação do grafo DI.
    /// </summary>
    /// <param name="services">Coleção de serviços.</param>
    /// <param name="configuration">Configuração da aplicação.</param>
    /// <returns>A própria coleção <paramref name="services"/>.</returns>
    public static IServiceCollection AddKcmHttpSurfaceAndCrossCutting(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(services);
        ArgumentNullException.ThrowIfNull(configuration);

        // Serialização de enums tipados no wire JSON (snake_case via JsonStringEnumMemberName; AccountKind/PlanTier = PascalCase)
        services.Configure<JsonOptions>(options =>
        {
            options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
        });

        // Filtro do Core.SDK para traduzir envelopes ServiceResponse/ErrorResponse na resposta HTTP
        services.Configure<MvcOptions>(options =>
        {
            options.Filters.AddService<FunctionalMessageResultFilter>();
        });

        // Documentação Swagger/OpenAPI
        var docs = KinkConsentManagerDocumentationOptions.Branding.CreateDocumentation(configuration);
        services.AddSingleton(docs);
        services.AddCustomSwagger(docs);
        services.AddCustomOpenApi(docs);

        // CORS com credenciais e cabeçalhos HTTP de segurança (no-store na rota pública de compartilhamento)
        services.AddCredentialedCors(
            configuration,
            new CredentialedCorsOptions
            {
                PolicyName = KinkConsentManagerDocumentationOptions.Branding.CorsPrivatePolicyName ?? "AllowFrontendApp",
                ExposedHeaders = ["Retry-After"]
            });
        services.AddApiSecurityHeaders(
            configuration,
            options => options.SensitiveNoStoreRoutePrefixes.Add(KcmApiRoutes.SharedChecklistRoutePrefix));

        // Transversais: Serilog, Mapperly Adapter (Apache-2.0) e validação de dependências circulares no grafo DI
        services.AddSerilogAppLogger();
        services.AddKinkConsentManagerMapper();
        services.ValidateNoCircularDependencies();

        return services;
    }
}
