using System.Diagnostics.CodeAnalysis;
using KinkConsentManager.Core.Infrastructure.Data;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using SmartCoreHub.Core.SDK.Infrastructure.Middleware;
using SmartCoreHub.Core.SDK.Infrastructure.Data.Configurations;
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
        app.UseSdkNetworkAndCrossCutting();
        app.UseMiddleware<RequestSizeLimitMiddleware>(1L * 1024 * 1024);

        var docs = app.Services.GetService<OpenApiDocumentationOptions>()
            ?? KinkConsentManagerDocumentationOptions.Branding.CreateDocumentation(app.Configuration);
        app.UseSdkCorsAndDocumentation(docs, KinkConsentManagerDocumentationOptions.Branding.CreateCors());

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
    /// Mapeia <c>/ready</c>: 503 em modo degradado (<c>DatabaseStartupRecoveryState</c>) ou sem conexão; 200 quando pronto.
    /// </summary>
    /// <remarks>
    /// Substitui <c>UseSdkSecurityAndEndpoints</c>/<c>MapDatabaseReadiness</c> do SDK (<c>20261206.2346.0</c>), cuja lambda
    /// é resolvida como <see cref="RequestDelegate"/> e descarta o <see cref="IResult"/>, respondendo sempre 200 sem corpo.
    /// </remarks>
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
