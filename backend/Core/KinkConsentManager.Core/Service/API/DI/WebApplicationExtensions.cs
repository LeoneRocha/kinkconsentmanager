using System.Diagnostics.CodeAnalysis;
using KinkConsentManager.Core.Infrastructure.Data;
using KinkConsentManager.Core.Service.API.Middleware;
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

        // Inclui ForwardedHeaders, HttpsRedirection, Routing, LocalizationHeaderCulture,
        // CorrelationId, GlobalException, SecurityHeadersMiddleware (SecurityMiddlewareExtensions) e ApiPerformance.
        app.UseMiddleware<ApiSecurityHeadersMiddleware>();
        app.UseSdkNetworkAndCrossCutting();
        app.UseMiddleware<RequestSizeLimitMiddleware>(1L * 1024 * 1024);

        var docs = app.Services.GetService<OpenApiDocumentationOptions>()
            ?? KinkConsentManagerDocumentationOptions.Branding.CreateDocumentation(app.Configuration);

        // CORS com AllowCredentials permanece em todos os ambientes. Swagger, OpenAPI e as UIs só entram fora de Production,
        // para a superfície de rotas não ficar exposta a varredura de bot.
        app.UseCors(KinkConsentManagerDocumentationOptions.Branding.CorsPrivatePolicyName!);
        if (app.Environment.IsProduction())
        {
            app.Use(BlockApiDocumentationInProduction);
        }
        else
        {
            app.UseAndMapApiDocumentation(docs);
        }

        app.UseAuthentication();
        app.UseMiddleware<MfaValidationMiddleware>();
        app.UseAuthorization();
        app.MapControllers();
        app.MapBasicLiveness();
        app.MapDatabaseReadinessProbe();

        var routines = app.Services.GetServices<IDatabaseRoutineDefinition>();
        app.InitializeDatabaseAtStartup<KinkConsentManagerDbContext>(routines);
        app.UseSdkRequestLogging();
    }

    /// <summary>
    /// Em <c>Production</c>, responde 404 para Swagger, OpenAPI e as UIs de documentação.
    /// </summary>
    [Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (A.3 bloqueio de documentação em Production; destino sugerido: SmartCoreHub.Core.SDK.Service.API.Middleware). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
    private static Task BlockApiDocumentationInProduction(HttpContext context, RequestDelegate next)
    {
        if (IsApiDocumentationPath(context.Request.Path))
        {
            context.Response.StatusCode = StatusCodes.Status404NotFound;
            return Task.CompletedTask;
        }

        return next(context);
    }

    /// <summary>
    /// Rotas publicadas pelo SDK para Swagger UI, documento OpenAPI, Scalar, ReDoc e RapiDoc.
    /// </summary>
    [Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (A.3 bloqueio de documentação em Production; destino sugerido: SmartCoreHub.Core.SDK.Service.API.Middleware). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
    private static bool IsApiDocumentationPath(PathString path) =>
        path.StartsWithSegments("/swagger")
        || path.StartsWithSegments("/openapi")
        || path.StartsWithSegments("/scalar")
        || path.StartsWithSegments("/redoc")
        || path.StartsWithSegments("/rapidoc");

    /// <summary>
    /// Mapeia <c>/ready</c>: 503 em modo degradado (<c>DatabaseStartupRecoveryState</c>) ou sem conexão; 200 quando pronto.
    /// </summary>
    /// <remarks>
    /// Substitui <c>UseSdkSecurityAndEndpoints</c>/<c>MapDatabaseReadiness</c> do SDK (<c>20261206.2346.0</c>), cuja lambda
    /// é resolvida como <see cref="RequestDelegate"/> e descarta o <see cref="IResult"/>, respondendo sempre 200 sem corpo.
    /// </remarks>
    [Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (C.1 correção do MapDatabaseReadiness do SDK; destino sugerido: DatabaseReadinessExtensions.MapDatabaseReadiness). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
    private static void MapDatabaseReadinessProbe(this WebApplication app)
    {
        app.MapGet("/ready", async httpContext =>
            {
                var result = await DatabaseReadinessExtensions.ResolveReadinessAsync<KinkConsentManagerDbContext>(
                    httpContext.RequestServices,
                    httpContext.RequestAborted);
                await result.ExecuteAsync(httpContext);
            })
            .WithName("Readiness")
            .WithTags("Health")
            .AllowAnonymous();
    }
}
