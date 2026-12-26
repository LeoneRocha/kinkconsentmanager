using Microsoft.AspNetCore.Builder;

namespace KinkConsentManager.Core.Service.API.DI;

/// <summary>
/// Centraliza a composição e a ordem de registro dos serviços da aplicação no <see cref="WebApplicationBuilder"/>,
/// delegando cada categoria para uma classe de extensão dedicada em <c>Service/API/DI/Extensions/</c>.
/// </summary>
public static class WebApplicationBuilderServicesConfigure
{
    /// <summary>
    /// Registra todos os grupos de injeção de dependência da API em ordem explícita:
    /// <list type="number">
    ///   <item><description><see cref="HostingAndObservabilityExtensions.AddKcmHostingAndObservability"/> — hosting, performance, telemetria, proxy, Data Protection e resiliência de startup.</description></item>
    ///   <item><description><see cref="MultiTierCachingExtensions.AddKcmMultiTierCaching"/> — cache resiliente em 2 níveis (L1 Memory + L2 Redis TCP/TLS), motor centralizado e wrappers de domínio.</description></item>
    ///   <item><description><see cref="LocalizationAndCqrsExtensions.AddKcmLocalizationValidationAndCqrs"/> — localização (<c>pt-BR</c>/<c>en-US</c>/<c>es-ES</c>), FluentValidation e CQRS.</description></item>
    ///   <item><description><see cref="PersistenceAndRepositoriesExtensions.AddKcmPersistenceAndRepositories"/> — EF Core, proteção de migrations, migração assistida e repositórios.</description></item>
    ///   <item><description><see cref="SecurityAndRateLimitingExtensions.AddKcmSecurityAndRateLimiting"/> — compressão, criptografia (KCM1/pepper/KEK) e rate limiting nomeado.</description></item>
    ///   <item><description><see cref="AuthAndAccountExtensions.AddKcmAuthAndAccount"/> — JWT/cookies, Termos de Uso, limpeza de refresh tokens, conta e login externo (Google/Microsoft).</description></item>
    ///   <item><description><see cref="ChecklistsAndProfileExtensions.AddKcmChecklistsAndProfile"/> — catálogo/schemas de checklist, backfill, limites de plano, checklists e perfil.</description></item>
    ///   <item><description><see cref="ContactSupportExtensions.AddKcmContactSupport"/> — formulário público de contato, anti-bot, sanitização, imagens e despacho dedicado.</description></item>
    ///   <item><description><see cref="HttpSurfaceAndCrossCuttingExtensions.AddKcmHttpSurfaceAndCrossCutting"/> — JSON, filtros MVC, Swagger/OpenAPI, CORS, cabeçalhos de segurança, Serilog, Mapperly e validação anti-ciclo.</description></item>
    /// </list>
    /// </summary>
    /// <param name="builder">Builder da aplicação web.</param>
    public static void Configure(WebApplicationBuilder builder)
    {
        ArgumentNullException.ThrowIfNull(builder);

        // 1. Hosting, performance, telemetria, proxy, Data Protection e resiliência de startup
        builder.AddKcmHostingAndObservability();

        // 2. Cache resiliente em 2 níveis (motor centralizado + compartilhamento + autenticação)
        builder.Services.AddKcmMultiTierCaching(builder.Configuration);

        // 3. Localização, FluentValidation e barramento CQRS
        builder.Services.AddKcmLocalizationValidationAndCqrs(builder.Configuration);

        // 4. Persistência EF Core, proteção de migrations, migração assistida e repositórios
        builder.Services.AddKcmPersistenceAndRepositories(builder.Configuration);

        // 5. Compressão, criptografia e rate limiting dedicado
        builder.Services.AddKcmSecurityAndRateLimiting(builder.Configuration);

        // 6. Autenticação JWT/cookies, Termos de Uso, conta e identidade externa (Google/Microsoft)
        builder.Services.AddKcmAuthAndAccount(builder.Configuration);

        // 7. Catálogo/schemas, backfill, limites de plano, checklists e perfil
        builder.Services.AddKcmChecklistsAndProfile(builder.Configuration);

        // 7.1. Formulário público de contato, anti-bot, sanitização, imagens e despacho dedicado
        builder.Services.AddKcmContactSupport(builder.Configuration);

        // 8. Superfície HTTP (JSON, filtros, Swagger/OpenAPI, CORS, headers) e transversais (Serilog, Mapperly, DI check)
        builder.Services.AddKcmHttpSurfaceAndCrossCutting(builder.Configuration);
    }
}
