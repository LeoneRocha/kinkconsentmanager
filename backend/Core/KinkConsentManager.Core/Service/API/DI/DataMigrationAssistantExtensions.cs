using KinkConsentManager.Core.Infrastructure.Migrations.Assistant;
using KinkConsentManager.Core.Infrastructure.Migrations.Assistant.Kcm;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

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

        services.Configure<DataMigrationOptions>(configuration.GetSection(DataMigrationOptions.SectionName));
        services.TryAddSingleton<IDataMigrationLockProvider, PostgreSqlAdvisoryMigrationLockProvider>();
        services.TryAddSingleton<IDataMigrationAssistant, DataMigrationAssistant>();
        services.AddDataMigrationStep<UserKinkLoginUnProtectedBackfillStep>();
        services.AddDataMigrationStep<UserKinkProfileDisplayNameUnProtectedBackfillStep>();
        services.AddHostedService<StartupDataMigrationHostedService>();

        return services;
    }

    /// <summary>Registra um step isolado reutilizável no pipeline de migração.</summary>
    [Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (C.4 assistente de migração de dados; destino sugerido: SmartCoreHub.Core.SDK.Infrastructure.Data.Migrations.Assistant). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
    public static IServiceCollection AddDataMigrationStep<TStep>(this IServiceCollection services)
        where TStep : class, IDataMigrationStep
    {
        ArgumentNullException.ThrowIfNull(services);
        services.TryAddEnumerable(ServiceDescriptor.Scoped<IDataMigrationStep, TStep>());
        return services;
    }

    /// <summary>Registra um validador pós-migração isolado no pipeline.</summary>
    [Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (C.4 assistente de migração de dados; destino sugerido: SmartCoreHub.Core.SDK.Infrastructure.Data.Migrations.Assistant). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
    public static IServiceCollection AddDataMigrationValidator<TValidator>(this IServiceCollection services)
        where TValidator : class, IDataMigrationValidator
    {
        ArgumentNullException.ThrowIfNull(services);
        services.TryAddEnumerable(ServiceDescriptor.Scoped<IDataMigrationValidator, TValidator>());
        return services;
    }
}
