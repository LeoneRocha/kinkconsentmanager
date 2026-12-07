using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace KinkConsentManager.Core.Infrastructure.Migrations.PostgreSql
{
    /// <inheritdoc />
    public partial class AddExternalLoginsAndOptionalCredentials : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_UserKinks_EmailHash",
                schema: "kink_consent",
                table: "UserKinks");

            migrationBuilder.AlterColumn<string>(
                name: "PasswordHash",
                schema: "kink_consent",
                table: "UserKinks",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "character varying(500)",
                oldMaxLength: 500);

            migrationBuilder.AlterColumn<string>(
                name: "EmailHash",
                schema: "kink_consent",
                table: "UserKinks",
                type: "character varying(128)",
                maxLength: 128,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "character varying(128)",
                oldMaxLength: 128);

            migrationBuilder.CreateTable(
                name: "UserKinkExternalLogins",
                schema: "kink_consent",
                columns: table => new
                {
                    Id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    UserKinkId = table.Column<long>(type: "bigint", nullable: false),
                    Provider = table.Column<short>(type: "smallint", nullable: false),
                    ProviderSubject = table.Column<string>(type: "character varying(255)", maxLength: 255, nullable: false),
                    LinkedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    LastUsedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_UserKinkExternalLogins", x => x.Id);
                    table.CheckConstraint("CK_UserKinkExternalLogins_Provider", "\"Provider\" > 0");
                    table.ForeignKey(
                        name: "FK_UserKinkExternalLogins_UserKinks_UserKinkId",
                        column: x => x.UserKinkId,
                        principalSchema: "kink_consent",
                        principalTable: "UserKinks",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_UserKinks_EmailHash",
                schema: "kink_consent",
                table: "UserKinks",
                column: "EmailHash",
                unique: true,
                filter: "\"EmailHash\" IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_UserKinkExternalLogins_Provider_ProviderSubject",
                schema: "kink_consent",
                table: "UserKinkExternalLogins",
                columns: new[] { "Provider", "ProviderSubject" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_UserKinkExternalLogins_UserKinkId_Provider",
                schema: "kink_consent",
                table: "UserKinkExternalLogins",
                columns: new[] { "UserKinkId", "Provider" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "UserKinkExternalLogins",
                schema: "kink_consent");

            migrationBuilder.DropIndex(
                name: "IX_UserKinks_EmailHash",
                schema: "kink_consent",
                table: "UserKinks");

            migrationBuilder.AlterColumn<string>(
                name: "PasswordHash",
                schema: "kink_consent",
                table: "UserKinks",
                type: "character varying(500)",
                maxLength: 500,
                nullable: false,
                defaultValue: "",
                oldClrType: typeof(string),
                oldType: "character varying(500)",
                oldMaxLength: 500,
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "EmailHash",
                schema: "kink_consent",
                table: "UserKinks",
                type: "character varying(128)",
                maxLength: 128,
                nullable: false,
                defaultValue: "",
                oldClrType: typeof(string),
                oldType: "character varying(128)",
                oldMaxLength: 128,
                oldNullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_UserKinks_EmailHash",
                schema: "kink_consent",
                table: "UserKinks",
                column: "EmailHash",
                unique: true);
        }
    }
}
