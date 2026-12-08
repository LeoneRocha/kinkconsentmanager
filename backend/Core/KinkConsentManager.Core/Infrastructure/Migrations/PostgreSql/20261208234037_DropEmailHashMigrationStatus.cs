using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace KinkConsentManager.Core.Infrastructure.Migrations.PostgreSql
{
    /// <inheritdoc />
    public partial class DropEmailHashMigrationStatus : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "EmailHashMigrationStatus",
                schema: "kink_consent",
                table: "UserKinks");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<short>(
                name: "EmailHashMigrationStatus",
                schema: "kink_consent",
                table: "UserKinks",
                type: "smallint",
                nullable: false,
                defaultValue: (short)0);

            migrationBuilder.UpdateData(
                schema: "kink_consent",
                table: "UserKinks",
                keyColumn: "Id",
                keyValue: 1L,
                columns: new string[0],
                values: new object[0]);

            migrationBuilder.UpdateData(
                schema: "kink_consent",
                table: "UserKinks",
                keyColumn: "Id",
                keyValue: 2L,
                columns: new string[0],
                values: new object[0]);
        }
    }
}
