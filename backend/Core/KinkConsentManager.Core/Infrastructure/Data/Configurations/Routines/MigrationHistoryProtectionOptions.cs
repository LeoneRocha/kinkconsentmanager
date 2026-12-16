namespace KinkConsentManager.Core.Infrastructure.Data.Configurations.Routines;

/// <summary>
/// Opções de configuração para proteção da tabela de histórico de migrações do EF Core.
/// Projetado para futura promoção direta ao <c>SmartCoreHub.Core.SDK</c>.
/// </summary>
/// <param name="Schema">Schema relacional onde reside a tabela de histórico (ex.: <c>kink_consent</c> no PostgreSQL).</param>
/// <param name="MigrationsHistoryTableName">Nome explícito da tabela de histórico; quando nulo, usa o padrão do <c>EfMigrationsHistoryHelper</c>.</param>
[Obsolete("Já existe no SmartCoreHub.Core.SDK publicado: use SmartCoreHub.Core.SDK.Infrastructure.Data.Configurations.Routines.MigrationHistoryProtectionOptions (informar schema kink_consent). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK001")]
public sealed record MigrationHistoryProtectionOptions(
    string? Schema = null,
    string? MigrationsHistoryTableName = null);
