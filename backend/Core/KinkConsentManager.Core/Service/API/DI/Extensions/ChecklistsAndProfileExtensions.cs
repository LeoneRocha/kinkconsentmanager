using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Options;
using KinkConsentManager.Core.Infrastructure.Jobs;
using KinkConsentManager.Core.Infrastructure.Schemas;
using KinkConsentManager.Core.Infrastructure.Schemas.Providers;
using KinkConsentManager.Core.Service.Services;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace KinkConsentManager.Core.Service.API.DI;

/// <summary>
/// Categoria 7 — Catálogo/schemas de checklist, backfill de formato, limites de plano, checklist e perfil do usuário.
/// </summary>
public static class ChecklistsAndProfileExtensions
{
    /// <summary>
    /// Registra opções de catálogo, formato e backfill de respostas de checklist,
    /// o provedor embutido de schema, o worker de backfill (desligado por padrão)
    /// e os serviços de domínio de checklists, compartilhamentos e perfil.
    /// </summary>
    /// <param name="services">Coleção de serviços.</param>
    /// <param name="configuration">Configuração da aplicação.</param>
    /// <returns>A própria coleção <paramref name="services"/>.</returns>
    public static IServiceCollection AddKcmChecklistsAndProfile(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(services);
        ArgumentNullException.ThrowIfNull(configuration);

        // Opções de configuração (builder.Services.Configure)
        // - ChecklistCatalog: origem do catálogo de perguntas (embutido)
        services.Configure<ChecklistCatalogOptions>(
            configuration.GetSection(ChecklistCatalogOptions.SectionName));
        // - ChecklistFormat: leitura/escrita compatível com formatos legados (v1/v2 -> v3)
        services.Configure<ChecklistFormatOptions>(
            configuration.GetSection(ChecklistFormatOptions.SectionName));
        // - ChecklistAnswersBackfill: execução em lote para migração de formato (desligada por padrão)
        services.Configure<ChecklistAnswersBackfillOptions>(
            configuration.GetSection(ChecklistAnswersBackfillOptions.SectionName));

        // Catálogo, schema e resolução de chaves de perguntas
        services.AddSingleton<IChecklistCatalogProvider, EmbeddedChecklistCatalogProvider>();
        services.AddSingleton<IChecklistSchemaCatalog, ChecklistSchemaCatalog>();
        services.AddSingleton<IChecklistAnswerKeyResolver, ChecklistAnswerKeyResolver>();

        // Worker em segundo plano para backfill de formato das respostas
        services.AddSingleton<ChecklistAnswersFormatBackfillJob>();
        services.AddHostedService<ChecklistAnswersFormatBackfillHostedService>();

        // Serviços de domínio e dependências de checklist e perfil
        services.AddScoped<IChecklistCompletionService, ChecklistCompletionService>();
        services.AddScoped<IChecklistProfilePrefillService, ChecklistProfilePrefillService>();
        services.AddScoped<IChecklistPlanLimitService, ChecklistPlanLimitService>();
        services.AddScoped<IChecklistSharePlanLimitService, ChecklistSharePlanLimitService>();
        services.AddScoped<UserKinkChecklistPersistenceDependencies>();
        services.AddScoped<UserKinkChecklistPolicyDependencies>();
        services.AddScoped<UserKinkChecklistValidationDependencies>();
        services.AddScoped<UserKinkChecklistFormatDependencies>();
        services.AddScoped<IUserKinkChecklistService, UserKinkChecklistService>();
        services.AddScoped<UserKinkProfileValidationDependencies>();
        services.AddScoped<IUserKinkProfileService, UserKinkProfileService>();

        return services;
    }
}
