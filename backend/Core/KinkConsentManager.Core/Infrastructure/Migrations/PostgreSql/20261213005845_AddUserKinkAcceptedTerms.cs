using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace KinkConsentManager.Core.Infrastructure.Migrations.PostgreSql
{
    /// <inheritdoc />
    public partial class AddUserKinkAcceptedTerms : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "UserKinkAcceptedTerms",
                schema: "kink_consent",
                columns: table => new
                {
                    Id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    UserKinkId = table.Column<long>(type: "bigint", nullable: false),
                    ConsentType = table.Column<short>(type: "smallint", nullable: false),
                    ConsentVersion = table.Column<short>(type: "smallint", nullable: false),
                    Accepted = table.Column<bool>(type: "boolean", nullable: false),
                    AcceptedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    AcceptedIp = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: true),
                    Source = table.Column<short>(type: "smallint", nullable: false),
                    LoginSnapshot = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    EmailHashSnapshot = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_UserKinkAcceptedTerms", x => x.Id);
                    table.ForeignKey(
                        name: "FK_UserKinkAcceptedTerms_UserKinks_UserKinkId",
                        column: x => x.UserKinkId,
                        principalSchema: "kink_consent",
                        principalTable: "UserKinks",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_UserKinkAcceptedTerms_UserKinkId",
                schema: "kink_consent",
                table: "UserKinkAcceptedTerms",
                column: "UserKinkId",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "UserKinkAcceptedTerms",
                schema: "kink_consent");
        }
    }
}
