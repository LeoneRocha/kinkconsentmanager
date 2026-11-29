using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace KinkConsentManager.Core.Infrastructure.Migrations.PostgreSql
{
    /// <inheritdoc />
    public partial class AddUserKinkRefreshTokenExpiresAtIndex : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateIndex(
                name: "IX_UserKinkRefreshTokens_ExpiresAtUtc",
                schema: "kink_consent",
                table: "UserKinkRefreshTokens",
                column: "ExpiresAtUtc");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_UserKinkRefreshTokens_ExpiresAtUtc",
                schema: "kink_consent",
                table: "UserKinkRefreshTokens");
        }
    }
}
