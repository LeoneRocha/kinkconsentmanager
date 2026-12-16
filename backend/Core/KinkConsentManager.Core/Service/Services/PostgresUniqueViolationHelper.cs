using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace KinkConsentManager.Core.Service.Services;

/// <summary>
/// Identifica violações de unicidade (<c>23505</c>) do PostgreSQL em <see cref="DbUpdateException"/>.
/// </summary>
[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (C.3 detecção de SQLSTATE 23505; destino sugerido: SmartCoreHub.Core.SDK.Infrastructure.Data.PostgreSql). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
internal static class PostgresUniqueViolationHelper
{
    private const string UniqueViolationSqlState = "23505";

    public static bool IsUniqueViolation(DbUpdateException exception, out string? constraintName)
    {
        for (Exception? current = exception.InnerException; current is not null; current = current.InnerException)
        {
            if (current is PostgresException pg && string.Equals(pg.SqlState, UniqueViolationSqlState, StringComparison.Ordinal))
            {
                constraintName = pg.ConstraintName;
                return true;
            }
        }

        constraintName = null;
        return false;
    }
}
