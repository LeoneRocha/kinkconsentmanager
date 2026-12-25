using KinkConsentManager.Core.Infrastructure.Data;
using Microsoft.AspNetCore.Builder;
using Microsoft.Extensions.Configuration;
using SmartCoreHub.Core.SDK.Infrastructure.Data.DependencyInjection;
using SmartCoreHub.Core.SDK.Service.API.DI.Hosting.Extensions;
using SmartCoreHub.Core.SDK.Service.API.DI.Observability.Extensions;
using SmartCoreHub.Core.SDK.Service.API.DI.Performance.Extensions;
using SmartCoreHub.Core.SDK.Service.API.DI.Performance.Options;
using SmartCoreHub.Core.SDK.Service.API.DI.Primitives.Extensions;

namespace KinkConsentManager.Core.Service.API.DI;

/// <summary>
/// Categoria 1 — Hosting, performance, telemetria, cabeçalhos de proxy, Data Protection e resiliência de startup.
/// </summary>
public static class HostingAndObservabilityExtensions
{
    /// <summary>
    /// Registra os serviços base de hosting ASP.NET Core, primitivas do SDK, Application Insights (quando configurado),
    /// performance/rate limiting global, forwarded headers, Data Protection em disco e resiliência de startup do banco.
    /// </summary>
    /// <param name="builder">Builder da aplicação web.</param>
    /// <returns>O próprio <paramref name="builder"/> para encadeamento.</returns>
    public static WebApplicationBuilder AddKcmHostingAndObservability(this WebApplicationBuilder builder)
    {
        ArgumentNullException.ThrowIfNull(builder);

        // Serviços base de hosting e primitivas essenciais do SmartCoreHub.Core.SDK
        builder.Services.AddAspNetCoreApiBasics();
        builder.Services.AddSdkCorePrimitives(includeNullAppLogger: false);

        // Telemetria Azure Application Insights (ativada apenas se a connection string estiver configurada)
        builder.AddApplicationInsightsIfConfigured();

        // Compressão de resposta, timeouts e rate limiting global da API
        builder.AddApiPerformance(BuildApiPerformanceOptions(builder.Configuration));

        // Suporte a proxy reverso (X-Forwarded-For / X-Forwarded-Proto) e chaves de Data Protection em disco
        builder.Services.AddForwardedHeadersFromConfiguration(builder.Configuration, builder.Environment);
        builder.Services.AddFileSystemDataProtection(builder.Configuration, builder.Environment);

        // Resiliência de startup (Core.SDK): BackgroundServiceExceptionBehavior.Ignore, DatabaseResilienceOptions,
        // estado de recuperação compartilhado com /ready e worker de auto-recuperação do banco em modo degradado.
        builder.AddHostStartupResilience<KinkConsentManagerDbContext>();

        return builder;
    }

    /// <summary>
    /// Lê os limites de rate limiting global de <c>PerformanceTuning:RateLimiting</c>,
    /// com fallback para 100 requisições por 60 segundos quando ausentes ou inválidos.
    /// </summary>
    private static ApiPerformanceOptions BuildApiPerformanceOptions(ConfigurationManager configuration)
    {
        var rateLimitSection = configuration.GetSection("PerformanceTuning:RateLimiting");
        var permitLimit = rateLimitSection.GetValue("PermitLimit", 100);
        var windowSeconds = rateLimitSection.GetValue("WindowSeconds", 60);

        return new ApiPerformanceOptions
        {
            PermitLimit = permitLimit > 0 ? permitLimit : 100,
            Window = TimeSpan.FromSeconds(windowSeconds > 0 ? windowSeconds : 60)
        };
    }
}
