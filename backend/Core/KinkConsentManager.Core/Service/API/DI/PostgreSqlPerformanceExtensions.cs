using KinkConsentManager.Core.Infrastructure.Data;
using Microsoft.Extensions.Configuration;

namespace KinkConsentManager.Core.Service.API.DI;

/// <summary>
/// Extensões de tuning de pooling PostgreSQL espelhando <c>ApiPerformanceExtensions.ApplyMySqlPoolingDefaults</c>
/// do <c>SmartCoreHub.Core.SDK</c>, com defaults recomendados para Supabase Free / App Service F1.
/// </summary>
[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (C.2 defaults de pooling por configuração; destino sugerido: ApiPerformanceExtensions.ApplyPostgreSqlPoolingDefaults do SDK). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
public static class PostgreSqlPerformanceExtensions
{
    /// <summary>
    /// Aplica defaults de pooling PostgreSQL à connection string quando o provider normalizado for <c>POSTGRESQL</c>.
    /// </summary>
    /// <param name="configuration">Configuração contendo a seção <c>PerformanceTuning:PostgreSqlPooling</c>.</param>
    /// <param name="normalizedProvider">Nome do provider já normalizado.</param>
    /// <param name="connectionString">Connection string original.</param>
    /// <returns>Connection string com defaults de pooling aplicados quando PostgreSQL.</returns>
    public static string ApplyPostgreSqlPoolingDefaults(
        IConfiguration configuration,
        string normalizedProvider,
        string? connectionString)
    {
        ArgumentNullException.ThrowIfNull(configuration);

        if (!string.Equals(normalizedProvider, "POSTGRESQL", StringComparison.OrdinalIgnoreCase))
        {
            return connectionString ?? string.Empty;
        }

        const string sectionPrefix = "PerformanceTuning:PostgreSqlPooling";
        var minimumPoolSize = configuration.GetValue($"{sectionPrefix}:MinimumPoolSize", 0);
        var maximumPoolSize = configuration.GetValue($"{sectionPrefix}:MaximumPoolSize", 10);
        var connectionIdleLifetime = configuration.GetValue($"{sectionPrefix}:ConnectionIdleLifetime", 30);
        var connectionPruningInterval = configuration.GetValue($"{sectionPrefix}:ConnectionPruningInterval", 10);
        var timeout = configuration.GetValue($"{sectionPrefix}:Timeout", 15);
        var commandTimeout = configuration.GetValue($"{sectionPrefix}:CommandTimeout", 30);
        var connectionLifetimeSeconds = configuration.GetValue<int?>($"{sectionPrefix}:ConnectionLifetimeSeconds");

        return PostgreSqlConnectionPoolingHelper.BuildPostgreSqlConnectionStringWithPoolingDefaults(
            connectionString,
            new PostgreSqlPoolingDefaults(
                MinimumPoolSize: minimumPoolSize,
                MaximumPoolSize: maximumPoolSize,
                ConnectionIdleLifetimeSeconds: connectionIdleLifetime,
                ConnectionPruningIntervalSeconds: connectionPruningInterval,
                TimeoutSeconds: timeout,
                CommandTimeoutSeconds: commandTimeout,
                ConnectionLifetimeSeconds: connectionLifetimeSeconds));
    }

    /// <summary>
    /// Constrói a connection string PostgreSQL com defaults de pooling.
    /// </summary>
    public static string BuildPostgreSqlConnectionStringWithPoolingDefaults(
        string? connectionString,
        int minimumPoolSize,
        int maximumPoolSize,
        int connectionLifetimeSeconds)
    {
        return PostgreSqlConnectionPoolingHelper.BuildPostgreSqlConnectionStringWithPoolingDefaults(
            connectionString,
            minimumPoolSize,
            maximumPoolSize,
            connectionLifetimeSeconds);
    }
}
