using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace KinkConsentManager.Core.Service.API.DI;

/// <summary>
/// Configura a política CORS da API com suporte a credenciais (<c>AllowCredentials</c>) para
/// envio do cookie <c>HttpOnly</c> de refresh token apenas às origens explicitamente autorizadas.
/// </summary>
public static class KcmCorsExtensions
{
    /// <summary>
    /// Registra a política CORS nomeada em <see cref="KinkConsentManagerDocumentationOptions.Branding"/>
    /// utilizando as origens configuradas em <c>Cors:AllowedOrigins</c>.
    /// </summary>
    public static IServiceCollection AddKinkConsentManagerCors(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(services);
        ArgumentNullException.ThrowIfNull(configuration);

        var allowedOrigins = (configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [])
            .Where(origin => !string.IsNullOrWhiteSpace(origin))
            .Select(origin => origin.Trim().TrimEnd('/'))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToArray();

        var policyName = KinkConsentManagerDocumentationOptions.Branding.CorsPrivatePolicyName
            ?? "AllowFrontendApp";

        services.AddCors(options =>
        {
            options.AddPolicy(policyName, policy =>
            {
                if (allowedOrigins.Length > 0)
                {
                    policy
                        .WithOrigins(allowedOrigins)
                        .AllowAnyHeader()
                        .AllowAnyMethod()
                        .AllowCredentials()
                        .WithExposedHeaders("Content-Disposition", "X-Correlation-Id", "Retry-After");
                }
                else
                {
                    // Fail-closed: nunca combinar AllowAnyOrigin() com AllowCredentials().
                    policy
                        .SetIsOriginAllowed(_ => false)
                        .AllowAnyHeader()
                        .AllowAnyMethod();
                }
            });
        });

        return services;
    }
}
