using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace KinkConsentManager.Core.Infrastructure.Migrations.PostgreSql
{
    /// <inheritdoc />
    public partial class AddTermsDocumentVersions : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "TermsContentSha256",
                schema: "kink_consent",
                table: "UserKinkAcceptedTerms",
                type: "character varying(64)",
                maxLength: 64,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "TermsLanguage",
                schema: "kink_consent",
                table: "UserKinkAcceptedTerms",
                type: "character varying(16)",
                maxLength: 16,
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "TermsPublishedAtUtc",
                schema: "kink_consent",
                table: "UserKinkAcceptedTerms",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "TermsDocumentVersions",
                schema: "kink_consent",
                columns: table => new
                {
                    Id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    ConsentType = table.Column<short>(type: "smallint", nullable: false),
                    ConsentVersion = table.Column<short>(type: "smallint", nullable: false),
                    Language = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    PublishedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    ContentSha256 = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    ContentCompressed = table.Column<byte[]>(type: "bytea", nullable: false),
                    CompressionAlgorithm = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    ContentLength = table.Column<int>(type: "integer", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_TermsDocumentVersions", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "UX_TermsDocumentVersions_Type_Version_Language",
                schema: "kink_consent",
                table: "TermsDocumentVersions",
                columns: new[] { "ConsentType", "ConsentVersion", "Language" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "TermsDocumentVersions",
                schema: "kink_consent");

            migrationBuilder.DropColumn(
                name: "TermsContentSha256",
                schema: "kink_consent",
                table: "UserKinkAcceptedTerms");

            migrationBuilder.DropColumn(
                name: "TermsLanguage",
                schema: "kink_consent",
                table: "UserKinkAcceptedTerms");

            migrationBuilder.DropColumn(
                name: "TermsPublishedAtUtc",
                schema: "kink_consent",
                table: "UserKinkAcceptedTerms");
        }
    }
}
