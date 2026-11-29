using System.Data.Common;

namespace KinkConsentManager.Core.Infrastructure.Data;

/// <summary>
/// Helper para aplicar defaults de pooling PostgreSQL (Npgsql) em connection strings,
/// incluindo parâmetros recomendados para Supabase (Free / Session Pooler).
/// Projetado para futura promoção direta ao <c>SmartCoreHub.Core.SDK</c>.
/// </summary>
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
            minimumPoolSize,
            maximumPoolSize,
            connectionIdleLifetimeSeconds: 30,
            connectionPruningIntervalSeconds: 10,
            timeoutSeconds: 15,
            commandTimeoutSeconds: 30,
            connectionLifetimeSeconds: connectionLifetimeSeconds);
    }

    /// <summary>
    /// Adiciona defaults completos de pooling Npgsql (<c>Pooling</c>, <c>Minimum Pool Size</c>,
    /// <c>Maximum Pool Size</c>, <c>Connection Idle Lifetime</c>, <c>Connection Pruning Interval</c>,
    /// <c>Timeout</c>, <c>Command Timeout</c> e opcionalmente <c>Connection Lifetime</c>)
    /// sem sobrescrever valores já definidos na connection string.
    /// </summary>
    public static string BuildPostgreSqlConnectionStringWithPoolingDefaults(
        string? connectionString,
        int minimumPoolSize,
        int maximumPoolSize,
        int connectionIdleLifetimeSeconds,
        int connectionPruningIntervalSeconds,
        int timeoutSeconds,
        int commandTimeoutSeconds,
        int? connectionLifetimeSeconds = null)
    {
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            return string.Empty;
        }

        var normalizedMinimumPoolSize = Math.Max(0, minimumPoolSize);
        var normalizedMaximumPoolSize = Math.Max(normalizedMinimumPoolSize, maximumPoolSize);
        var normalizedIdleLifetime = Math.Max(0, connectionIdleLifetimeSeconds);
        var normalizedPruningInterval = Math.Max(1, connectionPruningIntervalSeconds);
        var normalizedTimeout = Math.Max(0, timeoutSeconds);
        var normalizedCommandTimeout = Math.Max(0, commandTimeoutSeconds);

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

        if (connectionLifetimeSeconds.HasValue
            && !HasAnyKey(builder, "Connection Lifetime", "ConnectionLifeTime"))
        {
            builder["Connection Lifetime"] = Math.Max(0, connectionLifetimeSeconds.Value);
        }

        return builder.ConnectionString ?? string.Empty;
    }

    private static bool HasAnyKey(DbConnectionStringBuilder builder, params string[] keys)
    {
        foreach (var key in keys)
        {
            if (builder.ContainsKey(key))
            {
                return true;
            }
        }

        return false;
    }
}
