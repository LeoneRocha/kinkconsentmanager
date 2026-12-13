using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace KinkConsentManager.Core.Infrastructure.Migrations.PostgreSql
{
    /// <inheritdoc />
    public partial class DropEmailHashSnapshotFromUserKinkAcceptedTerms : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "EmailHashSnapshot",
                schema: "kink_consent",
                table: "UserKinkAcceptedTerms");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "EmailHashSnapshot",
                schema: "kink_consent",
                table: "UserKinkAcceptedTerms",
                type: "character varying(128)",
                maxLength: 128,
                nullable: true);
        }
    }
}
