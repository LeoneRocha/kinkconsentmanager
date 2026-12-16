using SmartCoreHub.Core.SDK.Infrastructure.Data;
using SmartCoreHub.Core.SDK.Infrastructure.Data.Configurations.Routines;

namespace KinkConsentManager.Core.Infrastructure.Data;

/// <summary>
/// Parâmetros do KCM para a proteção de <c>__EFMigrationsHistory</c> do SDK. O schema precisa ser explícito
/// (o padrão do SDK é <c>null</c>) para manter o SQL da migração <c>AddMigrationHistoryProtectionTrigger</c>.
/// </summary>
public static class KcmMigrationHistoryProtection
{
    /// <summary>Cria as opções com o schema <c>kink_consent</c> e a tabela de histórico PostgreSQL.</summary>
    /// <returns>Opções da proteção do histórico de migrações.</returns>
    public static MigrationHistoryProtectionOptions CreateOptions() =>
        new(KinkConsentManagerDbContext.DefaultSchema, EfMigrationsHistoryHelper.PostgreSqlTable);
}
