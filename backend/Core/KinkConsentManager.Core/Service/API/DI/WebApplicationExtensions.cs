using System.Diagnostics.CodeAnalysis;
using KinkConsentManager.Core.Infrastructure.Data;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using SmartCoreHub.Core.SDK.Infrastructure.Middleware;
using SmartCoreHub.Core.SDK.Infrastructure.Data.Configurations;
using SmartCoreHub.Core.SDK.Service.API.DI.Documentation.Extensions;
using SmartCoreHub.Core.SDK.Service.API.DI.Documentation.Options;
using SmartCoreHub.Core.SDK.Service.API.DI.Health.Extensions;
using SmartCoreHub.Core.SDK.Service.API.DI.Hosting.Extensions;
using SmartCoreHub.Core.SDK.Service.API.Middleware;

namespace KinkConsentManager.Core.Service.API.DI;

/// <summary>
/// Configura o pipeline HTTP, os endpoints, a documentação OpenAPI e a inicialização do banco de dados da aplicação.
/// </summary>
[ExcludeFromCodeCoverage]
public static class WebApplicationExtensions
{
    /// <summary>
    /// Monta o pipeline HTTP padrão do <c>SmartCoreHub.Core.SDK</c> com branding do <c>KinkConsentManager</c>,
    /// autenticação/autorização, liveness/readiness e inicialização resiliente de migrations no startup
    /// (retentativas com backoff e modo degradado com <c>/ready</c> 503 até a auto-recuperação em segundo plano).
    /// </summary>
    /// <param name="app">Aplicação web cujo pipeline será configurado.</param>
    public static void ConfigurePipeline(this WebApplication app)
    {
        ArgumentNullException.ThrowIfNull(app);

        app.UseApiSecurityHeaders();

        // CORS antes do limitador e do limite de tamanho: sem os cabeçalhos, o navegador esconde o 429/413 do frontend,
        // e o preflight passaria a consumir cota. A política é nomeada, por isso não depende do routing.
        // AllowCredentials permanece em todos os ambientes.
        app.UseCors(KinkConsentManagerDocumentationOptions.Branding.CorsPrivatePolicyName!);

        // Inclui ForwardedHeaders, HttpsRedirection, Routing, LocalizationHeaderCulture,
        // CorrelationId, GlobalException, SecurityHeadersMiddleware (SecurityMiddlewareExtensions) e ApiPerformance.
        app.UseSdkNetworkAndCrossCutting();
        app.UseMiddleware<RequestSizeLimitMiddleware>(1L * 1024 * 1024);

        var docs = app.Services.GetService<OpenApiDocumentationOptions>()
            ?? KinkConsentManagerDocumentationOptions.Branding.CreateDocumentation(app.Configuration);

        // Swagger, OpenAPI e as UIs só entram fora de Production, para a superfície de rotas não ficar exposta a varredura de bot.
        app.UseApiDocumentationBlockInProduction(app.Environment);
        if (!app.Environment.IsProduction())
        {
            app.UseAndMapApiDocumentation(docs);
        }

        app.UseAuthentication();
        app.UseMiddleware<MfaValidationMiddleware>();
        app.UseAuthorization();
        app.MapControllers();
        app.MapBasicLiveness();
        app.MapDatabaseReadiness<KinkConsentManagerDbContext>();

        var routines = app.Services.GetServices<IDatabaseRoutineDefinition>();
        app.InitializeDatabaseAtStartup<KinkConsentManagerDbContext>(routines);
        app.UseSdkRequestLogging();
    }
}
