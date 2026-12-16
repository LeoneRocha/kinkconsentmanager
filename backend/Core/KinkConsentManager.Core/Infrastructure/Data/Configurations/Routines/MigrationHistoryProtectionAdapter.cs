using System.Text.RegularExpressions;
using SmartCoreHub.Core.SDK.Infrastructure.Data;
using SmartCoreHub.Core.SDK.Infrastructure.Data.Configurations;

namespace KinkConsentManager.Core.Infrastructure.Data.Configurations.Routines;

/// <summary>
/// Adapter multi-provedor (PostgreSQL, MySQL e SQL Server) que gera triggers idempotentes
/// de proteção da tabela de histórico de migrações do EF Core contra inserções ou alterações maliciosas.
/// Nota: não utiliza chaves quantificadoras (como <c>{12}</c>) nos scripts SQL para evitar conflito
/// com formatadores de <c>ExecuteSqlRaw</c>.
/// </summary>
[Obsolete("Já existe no SmartCoreHub.Core.SDK publicado: use SmartCoreHub.Core.SDK.Infrastructure.Data.Configurations.Routines.MigrationHistoryProtectionAdapter. Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK001")]
public sealed partial class MigrationHistoryProtectionAdapter : IMigrationHistoryProtectionAdapter
{
    /// <summary>Nome canônico da trigger de proteção.</summary>
    public const string TriggerName = "trg_protect_ef_migrations_history_insert";

    /// <summary>Nome canônico da função PL/pgSQL usada pela trigger no PostgreSQL.</summary>
    public const string PostgreSqlFunctionName = "fn_protect_ef_migrations_history";

    /// <summary>Expressão regular canônica do formato de <c>MigrationId</c> do EF Core (sem chaves <c>{}</c>).</summary>
    public const string MigrationIdRegexPattern =
        "^20[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]_[A-Za-z0-9_]+$";

    private const string BlockedMessage =
        "SECURITY BLOCKED: MigrationId is invalid or malicious.";

    /// <inheritdoc />
    public IReadOnlyList<string> BuildUpStatements(
        DatabaseProviderType provider,
        MigrationHistoryProtectionOptions options)
    {
        ArgumentNullException.ThrowIfNull(options);

        return provider switch
        {
            DatabaseProviderType.PostgreSql => BuildPostgreSqlUpStatements(options),
            DatabaseProviderType.MySql => BuildMySqlUpStatements(options),
            DatabaseProviderType.SqlServer => BuildSqlServerUpStatements(options),
            _ => []
        };
    }

    /// <inheritdoc />
    public IReadOnlyList<string> BuildDownStatements(
        DatabaseProviderType provider,
        MigrationHistoryProtectionOptions options)
    {
        ArgumentNullException.ThrowIfNull(options);

        return provider switch
        {
            DatabaseProviderType.PostgreSql => BuildPostgreSqlDownStatements(options),
            DatabaseProviderType.MySql => BuildMySqlDownStatements(),
            DatabaseProviderType.SqlServer => BuildSqlServerDownStatements(options),
            _ => []
        };
    }

    private static IReadOnlyList<string> BuildPostgreSqlUpStatements(MigrationHistoryProtectionOptions options)
    {
        var schema = ValidateSqlIdentifier(
            string.IsNullOrWhiteSpace(options.Schema) ? "public" : options.Schema.Trim(),
            nameof(options.Schema));
        var table = ValidateSqlIdentifier(
            string.IsNullOrWhiteSpace(options.MigrationsHistoryTableName)
                ? EfMigrationsHistoryHelper.PostgreSqlTable
                : options.MigrationsHistoryTableName.Trim(),
            nameof(options.MigrationsHistoryTableName));

        var qualifiedTable = $"\"{schema}\".\"{table}\"";
        var qualifiedFunction = $"\"{schema}\".{PostgreSqlFunctionName}()";

        return
        [
            $"DROP TRIGGER IF EXISTS {TriggerName} ON {qualifiedTable};",
            $@"
CREATE OR REPLACE FUNCTION {qualifiedFunction}
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.""MigrationId"" IS NULL OR NEW.""MigrationId"" !~ '{MigrationIdRegexPattern}' THEN
        RAISE EXCEPTION '{BlockedMessage}' USING ERRCODE = 'P0001';
    END IF;
    RETURN NEW;
END;
$$;
",
            $@"
CREATE TRIGGER {TriggerName}
BEFORE INSERT OR UPDATE ON {qualifiedTable}
FOR EACH ROW
EXECUTE FUNCTION {qualifiedFunction};
"
        ];
    }

    private static IReadOnlyList<string> BuildPostgreSqlDownStatements(MigrationHistoryProtectionOptions options)
    {
        var schema = ValidateSqlIdentifier(
            string.IsNullOrWhiteSpace(options.Schema) ? "public" : options.Schema.Trim(),
            nameof(options.Schema));
        var table = ValidateSqlIdentifier(
            string.IsNullOrWhiteSpace(options.MigrationsHistoryTableName)
                ? EfMigrationsHistoryHelper.PostgreSqlTable
                : options.MigrationsHistoryTableName.Trim(),
            nameof(options.MigrationsHistoryTableName));

        var qualifiedTable = $"\"{schema}\".\"{table}\"";
        var qualifiedFunction = $"\"{schema}\".{PostgreSqlFunctionName}()";

        return
        [
            $"DROP TRIGGER IF EXISTS {TriggerName} ON {qualifiedTable};",
            $"DROP FUNCTION IF EXISTS {qualifiedFunction};"
        ];
    }

    private static IReadOnlyList<string> BuildMySqlUpStatements(MigrationHistoryProtectionOptions options)
    {
        var table = ValidateSqlIdentifier(
            string.IsNullOrWhiteSpace(options.MigrationsHistoryTableName)
                ? EfMigrationsHistoryHelper.MySqlTable
                : options.MigrationsHistoryTableName.Trim(),
            nameof(options.MigrationsHistoryTableName));

        return
        [
            $"DROP TRIGGER IF EXISTS `{TriggerName}`;",
            $@"
CREATE TRIGGER `{TriggerName}`
BEFORE INSERT ON `{table}`
FOR EACH ROW
BEGIN
    IF NEW.`MigrationId` NOT REGEXP '{MigrationIdRegexPattern}' THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = '{BlockedMessage}';
    END IF;
END;
"
        ];
    }

    private static IReadOnlyList<string> BuildMySqlDownStatements() =>
    [
        $"DROP TRIGGER IF EXISTS `{TriggerName}`;"
    ];

    private static IReadOnlyList<string> BuildSqlServerUpStatements(MigrationHistoryProtectionOptions options)
    {
        var schema = ValidateSqlIdentifier(
            string.IsNullOrWhiteSpace(options.Schema) ? "dbo" : options.Schema.Trim(),
            nameof(options.Schema));
        var table = ValidateSqlIdentifier(
            string.IsNullOrWhiteSpace(options.MigrationsHistoryTableName)
                ? EfMigrationsHistoryHelper.SqlServerTable
                : options.MigrationsHistoryTableName.Trim(),
            nameof(options.MigrationsHistoryTableName));

        var qualifiedTrigger = $"[{schema}].[{TriggerName}]";
        var qualifiedTable = $"[{schema}].[{table}]";

        return
        [
            $"DROP TRIGGER IF EXISTS {qualifiedTrigger};",
            $@"
CREATE TRIGGER {qualifiedTrigger}
ON {qualifiedTable}
AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (
        SELECT 1
        FROM inserted
        WHERE MigrationId IS NULL
           OR MigrationId NOT LIKE '20[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]_%'
           OR MigrationId LIKE '%[^A-Za-z0-9_]%'
    )
    BEGIN
        THROW 50001, '{BlockedMessage}', 1;
    END
END;
"
        ];
    }

    private static IReadOnlyList<string> BuildSqlServerDownStatements(MigrationHistoryProtectionOptions options)
    {
        var schema = ValidateSqlIdentifier(
            string.IsNullOrWhiteSpace(options.Schema) ? "dbo" : options.Schema.Trim(),
            nameof(options.Schema));

        return
        [
            $"DROP TRIGGER IF EXISTS [{schema}].[{TriggerName}];"
        ];
    }

    private static string ValidateSqlIdentifier(string value, string paramName)
    {
        if (!SafeIdentifierRegex().IsMatch(value))
        {
            throw new ArgumentException($"Invalid SQL identifier '{value}'.", paramName);
        }

        return value;
    }

    [GeneratedRegex("^[A-Za-z0-9_]+$", RegexOptions.CultureInvariant)]
    private static partial Regex SafeIdentifierRegex();
}
