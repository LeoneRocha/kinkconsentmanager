using System.Threading.RateLimiting;
using KinkConsentManager.Core.Domain.Options;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Options;

namespace KinkConsentManager.Core.Service.API.DI;

/// <summary>
/// Policies nomeadas de rate limiting do KinkConsentManager (complementam o limiter global do SDK).
/// </summary>
/// <remarks>
/// O middleware já é aplicado por <c>UseSdkNetworkAndCrossCutting</c> (após <c>UseForwardedHeaders</c> e <c>UseRouting</c>),
/// portanto o IP de partição é o IP real do cliente atrás do proxy.
/// </remarks>
public static class RateLimitingExtensions
{
    /// <summary>
    /// Registra a policy <see cref="ExternalAuthRateLimitOptions.PolicyName"/> (janela fixa por IP).
    /// </summary>
    /// <param name="services">Coleção de serviços.</param>
    /// <param name="configuration">Configuração da aplicação.</param>
    [Obsolete(
        "Migrar para SmartCoreHub.Core.SDK.Service.API.DI.Security.Extensions.ExternalAuthRateLimitingExtensions.AddSmartCoreHubExternalAuthRateLimiting ao publicar a próxima versão do SDK.",
        DiagnosticId = "KCMEXT003")]
    public static IServiceCollection AddKcmRateLimiting(this IServiceCollection services, IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(services);
        ArgumentNullException.ThrowIfNull(configuration);

        services.Configure<ExternalAuthRateLimitOptions>(configuration.GetSection(ExternalAuthRateLimitOptions.SectionName));
        services.AddRateLimiter(_ => { });
        services.TryAddEnumerable(
            ServiceDescriptor.Singleton<IConfigureOptions<RateLimiterOptions>, ExternalAuthRateLimiterConfigureOptions>());

        return services;
    }

    private sealed class ExternalAuthRateLimiterConfigureOptions : IConfigureOptions<RateLimiterOptions>
    {
        private readonly IOptions<ExternalAuthRateLimitOptions> _options;

        public ExternalAuthRateLimiterConfigureOptions(IOptions<ExternalAuthRateLimitOptions> options)
        {
            _options = options;
        }

        public void Configure(RateLimiterOptions options)
        {
            var settings = _options.Value ?? new ExternalAuthRateLimitOptions();
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            options.AddPolicy(ExternalAuthRateLimitOptions.PolicyName, httpContext => CreatePartition(httpContext, settings));
        }

        private static RateLimitPartition<string> CreatePartition(HttpContext httpContext, ExternalAuthRateLimitOptions settings)
        {
            if (!settings.Enabled)
            {
                return RateLimitPartition.GetNoLimiter("external-auth-disabled");
            }

            var remoteIp = httpContext.Connection.RemoteIpAddress;
            var ip = (remoteIp is { IsIPv4MappedToIPv6: true } ? remoteIp.MapToIPv4() : remoteIp)?.ToString() ?? "unknown";
            return RateLimitPartition.GetFixedWindowLimiter(
                partitionKey: $"external-auth:{ip}",
                factory: _ => new FixedWindowRateLimiterOptions
                {
                    PermitLimit = settings.PermitLimit > 0 ? settings.PermitLimit : 10,
                    Window = TimeSpan.FromSeconds(settings.WindowSeconds > 0 ? settings.WindowSeconds : 60),
                    QueueLimit = 0,
                    QueueProcessingOrder = QueueProcessingOrder.OldestFirst
                });
        }
    }
}
