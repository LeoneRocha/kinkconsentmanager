using System.Globalization;
using System.Threading.RateLimiting;
using KinkConsentManager.Core.Domain.Options;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace KinkConsentManager.Core.Service.API.DI;

/// <summary>
/// Registro genérico das políticas nomeadas de rate limiting da API (<see cref="ApiRateLimitPolicyType"/>)
/// e emissão padronizada do cabeçalho <c>Retry-After</c> em respostas HTTP 429.
/// </summary>
[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (A.4 rate limiting nomeado por IP; destino sugerido: SmartCoreHub.Core.SDK.Service.API.RateLimiting). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
public static class ApiRateLimitingExtensions
{
    private const int DefaultWindowSeconds = 60;

    private static readonly Dictionary<ApiRateLimitPolicyType, (int PermitLimit, int WindowSeconds)> DefaultLimits =
        new()
        {
            [ApiRateLimitPolicyType.Auth] = (10, DefaultWindowSeconds),
            [ApiRateLimitPolicyType.SharedPublic] = (30, DefaultWindowSeconds)
        };

    /// <summary>
    /// Registra as políticas definidas em <see cref="ApiRateLimitPolicyType"/> particionadas pelo IP remoto do cliente
    /// e garante resposta HTTP 429 com o cabeçalho <c>Retry-After</c>.
    /// </summary>
    /// <param name="services">Coleção de serviços da aplicação.</param>
    /// <param name="configuration">Configuração da aplicação.</param>
    /// <returns>A mesma coleção de serviços para encadeamento.</returns>
    public static IServiceCollection AddKinkConsentManagerRateLimiting(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(services);
        ArgumentNullException.ThrowIfNull(configuration);

        var section = configuration.GetSection(ApiRateLimitingOptions.SectionName);
        services.Configure<ApiRateLimitingOptions>(section);

        var configuredPolicies = section.Get<ApiRateLimitingOptions>()?.Policies ?? [];

        services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

            foreach (var policyType in Enum.GetValues<ApiRateLimitPolicyType>())
            {
                var (defaultPermitLimit, defaultWindowSeconds) = DefaultLimits[policyType];
                var resolvedPolicy = configuredPolicies.LastOrDefault(p => p.Policy == policyType)
                    ?? new EndpointRateLimitPolicyOptions
                    {
                        Policy = policyType,
                        Enabled = true,
                        PermitLimit = defaultPermitLimit,
                        WindowSeconds = defaultWindowSeconds
                    };

                options.AddPolicy(
                    ApiRateLimitPolicies.GetPolicyName(policyType),
                    httpContext => BuildFixedWindowPartition(
                        httpContext,
                        resolvedPolicy,
                        defaultPermitLimit,
                        defaultWindowSeconds));
            }
        });

        services.PostConfigure<RateLimiterOptions>(options =>
        {
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

            var previousOnRejected = options.OnRejected;
            options.OnRejected = async (context, cancellationToken) =>
            {
                context.HttpContext.Response.StatusCode = StatusCodes.Status429TooManyRequests;

                if (context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter))
                {
                    var seconds = Math.Max(1, (int)Math.Ceiling(retryAfter.TotalSeconds));
                    context.HttpContext.Response.Headers.RetryAfter = seconds.ToString(CultureInfo.InvariantCulture);
                }
                else if (!context.HttpContext.Response.Headers.ContainsKey("Retry-After"))
                {
                    context.HttpContext.Response.Headers.RetryAfter = DefaultWindowSeconds.ToString(CultureInfo.InvariantCulture);
                }

                if (previousOnRejected is not null)
                {
                    await previousOnRejected(context, cancellationToken);
                }
            };
        });

        return services;
    }

    private static RateLimitPartition<string> BuildFixedWindowPartition(
        HttpContext httpContext,
        EndpointRateLimitPolicyOptions policy,
        int fallbackPermitLimit,
        int fallbackWindowSeconds)
    {
        if (!policy.Enabled)
        {
            return RateLimitPartition.GetNoLimiter("disabled");
        }

        var clientIp = httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";
        var permitLimit = policy.PermitLimit > 0 ? policy.PermitLimit : fallbackPermitLimit;
        var windowSeconds = policy.WindowSeconds > 0 ? policy.WindowSeconds : fallbackWindowSeconds;

        return RateLimitPartition.GetFixedWindowLimiter(
            clientIp,
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = permitLimit,
                Window = TimeSpan.FromSeconds(windowSeconds),
                QueueProcessingOrder = QueueProcessingOrder.OldestFirst,
                QueueLimit = 0,
                AutoReplenishment = true
            });
    }
}
