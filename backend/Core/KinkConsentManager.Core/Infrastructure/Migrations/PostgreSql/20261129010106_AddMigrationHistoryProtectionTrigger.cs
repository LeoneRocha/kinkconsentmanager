using Microsoft.EntityFrameworkCore.Migrations;
using SmartCoreHub.Core.SDK.Infrastructure.Data.Configurations;
using KinkConsentManager.Core.Infrastructure.Data;
using SmartCoreHub.Core.SDK.Infrastructure.Data.Configurations.Routines;

#nullable disable

namespace KinkConsentManager.Core.Infrastructure.Migrations.PostgreSql
{
    /// <inheritdoc />
    public partial class AddMigrationHistoryProtectionTrigger : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.ApplyRoutine(new ProtectMigrationsHistoryRoutineDefinition(KcmMigrationHistoryProtection.CreateOptions()));
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropRoutine(new ProtectMigrationsHistoryRoutineDefinition(KcmMigrationHistoryProtection.CreateOptions()));
        }
    }
}
