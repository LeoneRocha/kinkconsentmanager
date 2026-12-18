using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace KinkConsentManager.Core.Infrastructure.Migrations.PostgreSql
{
    /// <inheritdoc />
    public partial class AddUserKinkAcceptedTermArchives : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "UserKinkAcceptedTermArchives",
                schema: "kink_consent",
                columns: table => new
                {
                    Id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    OriginalUserKinkId = table.Column<long>(type: "bigint", nullable: false),
                    OriginalAcceptedTermId = table.Column<long>(type: "bigint", nullable: false),
                    ConsentType = table.Column<short>(type: "smallint", nullable: false),
                    ConsentVersion = table.Column<short>(type: "smallint", nullable: false),
                    AcceptedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    AcceptedIp = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: true),
                    Source = table.Column<short>(type: "smallint", nullable: false),
                    LoginSnapshot = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    TermsPublishedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    TermsLanguage = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: true),
                    TermsContentSha256 = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: true),
                    ArchiveReason = table.Column<short>(type: "smallint", nullable: false),
                    ArchivedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    AccountDeletedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_UserKinkAcceptedTermArchives", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_UserKinkAcceptedTermArchives_LoginSnapshot",
                schema: "kink_consent",
                table: "UserKinkAcceptedTermArchives",
                column: "LoginSnapshot");

            migrationBuilder.CreateIndex(
                name: "IX_UserKinkAcceptedTermArchives_OriginalUserKinkId",
                schema: "kink_consent",
                table: "UserKinkAcceptedTermArchives",
                column: "OriginalUserKinkId");

            migrationBuilder.CreateIndex(
                name: "UX_UserKinkAcceptedTermArchives_Account_Version_AcceptedAt",
                schema: "kink_consent",
                table: "UserKinkAcceptedTermArchives",
                columns: new[] { "OriginalUserKinkId", "ConsentVersion", "AcceptedAtUtc" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "UserKinkAcceptedTermArchives",
                schema: "kink_consent");
        }
    }
}
