using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace KinkConsentManager.Core.Infrastructure.Migrations.PostgreSql
{
    /// <inheritdoc />
    public partial class UpdateUserKinkSeedPasswordHash : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.UpdateData(
                schema: "kink_consent",
                table: "UserKinks",
                keyColumn: "Id",
                keyValue: 2L,
                column: "PasswordHash",
                value: "$2a$11$Buqaxv0Mvq4tJJ3WRuaUvOMkh88OU11a7f8hN556kPraL0OX3Gub.");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.UpdateData(
                schema: "kink_consent",
                table: "UserKinks",
                keyColumn: "Id",
                keyValue: 2L,
                column: "PasswordHash",
                value: "$2a$11$DfVa0L0kLOnn3fD31R1BcOV5ByNv3OOG/cyO7mXP4DXJSA7q3nCZO");
        }
    }
}
