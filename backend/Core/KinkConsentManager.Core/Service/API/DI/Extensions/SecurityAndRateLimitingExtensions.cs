using KinkConsentManager.Core.Domain.Options;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using SmartCoreHub.Core.SDK.Service.API.DI.Security.Extensions;

namespace KinkConsentManager.Core.Service.API.DI;

/// <summary>
/// Categoria 5 — Compressão de aplicação, criptografia de envelopes (KCM1/pepper/KEK) e rate limiting dedicado.
/// </summary>
public static class SecurityAndRateLimitingExtensions
{
    /// <summary>
    /// Registra compressão configurável da aplicação, protetores criptográficos de dados (KCM1/HMAC)
    /// e políticas nomeadas de rate limiting (<c>Auth</c>, <c>SharedPublic</c> e <c>ExternalAuth</c>).
    /// </summary>
    /// <param name="services">Coleção de serviços.</param>
    /// <param name="configuration">Configuração da aplicação.</param>
    /// <returns>A própria coleção <paramref name="services"/>.</returns>
    public static IServiceCollection AddKcmSecurityAndRateLimiting(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(services);
        ArgumentNullException.ThrowIfNull(configuration);

        // Compressão de payloads (ex.: Zstd) e criptografia de domínio (pepper + KEK versionados)
        services.AddApplicationCompression(configuration);
        services.AddKcmCrypto(configuration);

        // Rate limiting dedicado para rotas sensíveis (autenticação externa, auth padrão e compartilhamento público)
        services.AddSmartCoreHubExternalAuthRateLimiting(configuration);
        services.AddSmartCoreHubNamedRateLimiting<KcmRateLimitPolicyOptions>(
            configuration,
            ApiRateLimitPolicies.Defaults);

        return services;
    }
}
