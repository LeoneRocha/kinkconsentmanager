using System.Data.Common;

namespace KinkConsentManager.Core.Infrastructure.Data;

/// <summary>
/// Defaults de pooling Npgsql aplicados a connection strings PostgreSQL/Supabase.
/// </summary>
[Obsolete("Já existe no SmartCoreHub.Core.SDK publicado: use SmartCoreHub.Core.SDK.Infrastructure.Data.PostgreSqlPoolingDefaultsOptions. Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK001")]
public readonly record struct PostgreSqlPoolingDefaults(
    int MinimumPoolSize,
    int MaximumPoolSize,
    int ConnectionIdleLifetimeSeconds,
    int ConnectionPruningIntervalSeconds,
    int TimeoutSeconds,
    int CommandTimeoutSeconds,
    int? ConnectionLifetimeSeconds = null);

/// <summary>
/// Helper para aplicar defaults de pooling PostgreSQL (Npgsql) em connection strings,
/// incluindo parâmetros recomendados para Supabase (Free / Session Pooler).
/// Projetado para futura promoção direta ao <c>SmartCoreHub.Core.SDK</c>.
/// </summary>
[Obsolete("Já existe no SmartCoreHub.Core.SDK publicado: use SmartCoreHub.Core.SDK.Infrastructure.Data.PostgreSqlConnectionPoolingHelper. Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK001")]
public static class PostgreSqlConnectionPoolingHelper
{
    /// <summary>
    /// Adiciona defaults de pooling Npgsql (<c>Pooling</c>, <c>Minimum Pool Size</c>,
    /// <c>Maximum Pool Size</c> e <c>Connection Lifetime</c>) sem sobrescrever valores já definidos.
    /// </summary>
    public static string BuildPostgreSqlConnectionStringWithPoolingDefaults(
        string? connectionString,
        int minimumPoolSize,
        int maximumPoolSize,
        int connectionLifetimeSeconds)
    {
        return BuildPostgreSqlConnectionStringWithPoolingDefaults(
            connectionString,
            new PostgreSqlPoolingDefaults(
                MinimumPoolSize: minimumPoolSize,
                MaximumPoolSize: maximumPoolSize,
                ConnectionIdleLifetimeSeconds: 30,
                ConnectionPruningIntervalSeconds: 10,
                TimeoutSeconds: 15,
                CommandTimeoutSeconds: 30,
                ConnectionLifetimeSeconds: connectionLifetimeSeconds));
    }

    /// <summary>
    /// Adiciona defaults completos de pooling Npgsql sem sobrescrever valores já definidos na connection string.
    /// </summary>
    public static string BuildPostgreSqlConnectionStringWithPoolingDefaults(
        string? connectionString,
        PostgreSqlPoolingDefaults defaults)
    {
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            return string.Empty;
        }

        var normalizedMinimumPoolSize = Math.Max(0, defaults.MinimumPoolSize);
        var normalizedMaximumPoolSize = Math.Max(normalizedMinimumPoolSize, defaults.MaximumPoolSize);
        var normalizedIdleLifetime = Math.Max(0, defaults.ConnectionIdleLifetimeSeconds);
        var normalizedPruningInterval = Math.Max(1, defaults.ConnectionPruningIntervalSeconds);
        var normalizedTimeout = Math.Max(0, defaults.TimeoutSeconds);
        var normalizedCommandTimeout = Math.Max(0, defaults.CommandTimeoutSeconds);

        var builder = new DbConnectionStringBuilder
        {
            ConnectionString = connectionString
        };

        if (!builder.ContainsKey("Pooling"))
        {
            builder["Pooling"] = true;
        }

        if (!HasAnyKey(builder, "Minimum Pool Size", "MinPoolSize", "MinimumPoolSize"))
        {
            builder["Minimum Pool Size"] = normalizedMinimumPoolSize;
        }

        if (!HasAnyKey(builder, "Maximum Pool Size", "MaxPoolSize", "MaximumPoolSize"))
        {
            builder["Maximum Pool Size"] = normalizedMaximumPoolSize;
        }

        if (!HasAnyKey(builder, "Connection Idle Lifetime", "ConnectionIdleLifetime"))
        {
            builder["Connection Idle Lifetime"] = normalizedIdleLifetime;
        }

        if (!HasAnyKey(builder, "Connection Pruning Interval", "ConnectionPruningInterval"))
        {
            builder["Connection Pruning Interval"] = normalizedPruningInterval;
        }

        if (!HasAnyKey(builder, "Timeout"))
        {
            builder["Timeout"] = normalizedTimeout;
        }

        if (!HasAnyKey(builder, "Command Timeout", "CommandTimeout"))
        {
            builder["Command Timeout"] = normalizedCommandTimeout;
        }

        if (defaults.ConnectionLifetimeSeconds.HasValue
            && !HasAnyKey(builder, "Connection Lifetime", "ConnectionLifeTime"))
        {
            builder["Connection Lifetime"] = Math.Max(0, defaults.ConnectionLifetimeSeconds.Value);
        }

        return builder.ConnectionString ?? string.Empty;
    }

    private static bool HasAnyKey(DbConnectionStringBuilder builder, params string[] keys) =>
        keys.Any(builder.ContainsKey);
}
