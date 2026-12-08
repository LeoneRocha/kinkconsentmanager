using KinkConsentManager.Core.Infrastructure.Migrations.Assistant;
using KinkConsentManager.Core.Infrastructure.Migrations.Assistant.Kcm;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace KinkConsentManager.Core.Service.API.DI;

/// <summary>
/// Registro genérico do assistente reutilizável de migração e validação pós-migração (Onda 10)
/// e da suíte específica de proteção de dados do KinkConsentManager.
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
        services.AddHostedService<StartupDataMigrationHostedService>();

        return services;
    }

    /// <summary>Registra um step isolado reutilizável no pipeline de migração.</summary>
    public static IServiceCollection AddDataMigrationStep<TStep>(this IServiceCollection services)
        where TStep : class, IDataMigrationStep
    {
        ArgumentNullException.ThrowIfNull(services);
        services.TryAddEnumerable(ServiceDescriptor.Scoped<IDataMigrationStep, TStep>());
        return services;
    }

    /// <summary>Registra um validador pós-migração isolado no pipeline.</summary>
    public static IServiceCollection AddDataMigrationValidator<TValidator>(this IServiceCollection services)
        where TValidator : class, IDataMigrationValidator
    {
        ArgumentNullException.ThrowIfNull(services);
        services.TryAddEnumerable(ServiceDescriptor.Scoped<IDataMigrationValidator, TValidator>());
        return services;
    }

    /// <summary>Registra o assistente junto com o bootstrap, 4 steps e 5 validadores das ondas 1–4 do KCM.</summary>
    public static IServiceCollection AddKcmProtectionMigrationSuite(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        services.AddDataMigrationAssistant(configuration);
        services.TryAddScoped<IDataMigrationKeyBootstrap, KcmCryptoKeyBootstrap>();

        services.AddDataMigrationStep<ExternalLoginSubjectHashMigrationStep>()
                .AddDataMigrationStep<ChecklistReencryptionMigrationStep>()
                .AddDataMigrationStep<ProfilePayloadReencryptionMigrationStep>()
                .AddDataMigrationStep<AccountProtectionMigrationStep>();

        services.AddDataMigrationValidator<ExternalLoginMigrationValidator>()
                .AddDataMigrationValidator<EmailHashMigrationValidator>()
                .AddDataMigrationValidator<ChecklistMigrationValidator>()
                .AddDataMigrationValidator<ProfileAndShareMigrationValidator>()
                .AddDataMigrationValidator<AccountProtectionMigrationValidator>();

        return services;
    }
}
