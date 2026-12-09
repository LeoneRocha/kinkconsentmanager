using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace KinkConsentManager.Core.Infrastructure.Migrations.PostgreSql
{
    /// <inheritdoc />
    public partial class AddUserKinkLoginUnProtected : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "LoginUnProtected",
                schema: "kink_consent",
                table: "UserKinks",
                type: "character varying(50)",
                maxLength: 50,
                nullable: true);

            migrationBuilder.UpdateData(
                schema: "kink_consent",
                table: "UserKinks",
                keyColumn: "Id",
                keyValue: 1L,
                column: "LoginUnProtected",
                value: null);

            migrationBuilder.UpdateData(
                schema: "kink_consent",
                table: "UserKinks",
                keyColumn: "Id",
                keyValue: 2L,
                column: "LoginUnProtected",
                value: null);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "LoginUnProtected",
                schema: "kink_consent",
                table: "UserKinks");
        }
    }
}
