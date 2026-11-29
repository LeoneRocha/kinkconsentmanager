using KinkConsentManager.Core.Infrastructure.Data.Configurations.Routines;
using Microsoft.EntityFrameworkCore.Migrations;
using SmartCoreHub.Core.SDK.Infrastructure.Data.Configurations;

#nullable disable

namespace KinkConsentManager.Core.Infrastructure.Migrations.PostgreSql
{
    /// <inheritdoc />
    public partial class AddMigrationHistoryProtectionTrigger : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.ApplyRoutine(new ProtectMigrationsHistoryRoutineDefinition());
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropRoutine(new ProtectMigrationsHistoryRoutineDefinition());
        }
    }
}
