using KinkConsentManager.Core.Infrastructure.Migrations.Assistant.Kcm;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using KinkConsentManager.Core.Infrastructure.Data;
using SmartCoreHub.Core.SDK.Infrastructure.Data.Migrations.Assistant;

namespace KinkConsentManager.Core.Service.API.DI;

/// <summary>
/// Registro genérico do assistente reutilizável de migração e validação pós-migração (Onda 10).
/// </summary>
public static class DataMigrationAssistantExtensions
{
    /// <summary>Registra o núcleo reutilizável do assistente e o <see cref="StartupDataMigrationHostedService"/>.</summary>
    public static IServiceCollection AddDataMigrationAssistant(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(services);
        ArgumentNullException.ThrowIfNull(configuration);

        // Motor do SDK (seção DataMigration inalterada) + steps de backfill do KCM.
        services.AddSmartCoreHubDataMigrationAssistant<KinkConsentManagerDbContext>(configuration);
        services.AddDataMigrationStep<UserKinkLoginUnProtectedBackfillStep>();
        services.AddDataMigrationStep<UserKinkProfileDisplayNameUnProtectedBackfillStep>();

        return services;
    }
}
