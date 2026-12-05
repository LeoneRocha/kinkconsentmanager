using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace KinkConsentManager.Core.Infrastructure.Migrations.PostgreSql
{
    /// <inheritdoc />
    public partial class AddChecklistIsCurrentAndMultiSupport : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_UserKinkCheclists_UserKinkId",
                schema: "kink_consent",
                table: "UserKinkCheclists");

            migrationBuilder.AddColumn<bool>(
                name: "IsCurrent",
                schema: "kink_consent",
                table: "UserKinkCheclists",
                type: "boolean",
                nullable: false,
                defaultValue: true);

            // Backfill explícito: linhas existentes passam a ser o current da conta.
            migrationBuilder.Sql(
                """
                UPDATE kink_consent."UserKinkCheclists"
                SET "IsCurrent" = TRUE
                WHERE "IsActive" = TRUE;
                """);

            migrationBuilder.CreateIndex(
                name: "IX_UserKinkCheclists_UserKinkId",
                schema: "kink_consent",
                table: "UserKinkCheclists",
                column: "UserKinkId");

            migrationBuilder.CreateIndex(
                name: "IX_UserKinkCheclists_UserKinkId_Current",
                schema: "kink_consent",
                table: "UserKinkCheclists",
                column: "UserKinkId",
                unique: true,
                filter: "\"IsCurrent\" = TRUE");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_UserKinkCheclists_UserKinkId_Current",
                schema: "kink_consent",
                table: "UserKinkCheclists");

            migrationBuilder.DropIndex(
                name: "IX_UserKinkCheclists_UserKinkId",
                schema: "kink_consent",
                table: "UserKinkCheclists");

            migrationBuilder.DropColumn(
                name: "IsCurrent",
                schema: "kink_consent",
                table: "UserKinkCheclists");

            migrationBuilder.CreateIndex(
                name: "IX_UserKinkCheclists_UserKinkId",
                schema: "kink_consent",
                table: "UserKinkCheclists",
                column: "UserKinkId",
                unique: true);
        }
    }
}
