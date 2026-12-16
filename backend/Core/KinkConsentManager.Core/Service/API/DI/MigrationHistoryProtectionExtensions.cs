using KinkConsentManager.Core.Infrastructure.Data;
using KinkConsentManager.Core.Infrastructure.Data.Configurations.Routines;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using SmartCoreHub.Core.SDK.Infrastructure.Data;
using SmartCoreHub.Core.SDK.Infrastructure.Data.Configurations;

namespace KinkConsentManager.Core.Service.API.DI;

/// <summary>
/// Extensões de DI para registrar o adapter e a rotina de proteção da tabela de histórico
/// de migrações do EF Core (<c>AddMigrationHistoryProtectionTrigger</c>).
/// Projetado para futura promoção direta ao <c>SmartCoreHub.Core.SDK</c>.
/// </summary>
[Obsolete("Já existe no SmartCoreHub.Core.SDK publicado: use SmartCoreHub.Core.SDK.Infrastructure.Data.DependencyInjection.MigrationHistoryProtectionExtensions (informar schema kink_consent). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK001")]
public static class MigrationHistoryProtectionExtensions
{
    /// <summary>
    /// Registra <see cref="IMigrationHistoryProtectionAdapter"/>, <see cref="MigrationHistoryProtectionOptions"/>
    /// e <see cref="ProtectMigrationsHistoryRoutineDefinition"/> como <see cref="IDatabaseRoutineDefinition"/>.
    /// </summary>
    /// <param name="services">Coleção de serviços do container DI.</param>
    /// <param name="options">Opções opcionais de schema e tabela de histórico; padrão <c>kink_consent</c> (PostgreSQL).</param>
    /// <returns>A própria coleção de serviços para encadeamento.</returns>
    public static IServiceCollection AddMigrationHistoryProtectionTrigger(
        this IServiceCollection services,
        MigrationHistoryProtectionOptions? options = null)
    {
        ArgumentNullException.ThrowIfNull(services);

        var resolvedOptions = options ?? new MigrationHistoryProtectionOptions(
            KinkConsentManagerDbContext.DefaultSchema,
            EfMigrationsHistoryHelper.PostgreSqlTable);

        services.TryAddSingleton(resolvedOptions);
        services.TryAddSingleton<IMigrationHistoryProtectionAdapter, MigrationHistoryProtectionAdapter>();
        services.TryAddEnumerable(
            ServiceDescriptor.Singleton<IDatabaseRoutineDefinition, ProtectMigrationsHistoryRoutineDefinition>());

        return services;
    }
}
