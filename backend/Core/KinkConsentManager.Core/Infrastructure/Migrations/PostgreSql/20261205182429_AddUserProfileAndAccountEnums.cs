using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace KinkConsentManager.Core.Infrastructure.Migrations.PostgreSql
{
    /// <inheritdoc />
    public partial class AddUserProfileAndAccountEnums : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<short>(
                name: "AccountKind",
                schema: "kink_consent",
                table: "UserKinks",
                type: "smallint",
                nullable: false,
                defaultValue: (short)0);

            migrationBuilder.AddColumn<short>(
                name: "PlanTier",
                schema: "kink_consent",
                table: "UserKinks",
                type: "smallint",
                nullable: false,
                defaultValue: (short)0);

            // Backfill explícito para linhas existentes (defaults General/Free = 0).
            migrationBuilder.Sql(
                """
                UPDATE kink_consent."UserKinks"
                SET "AccountKind" = 0, "PlanTier" = 0;
                """);

            migrationBuilder.CreateTable(
                name: "UserKinkProfiles",
                schema: "kink_consent",
                columns: table => new
                {
                    Id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    UserKinkId = table.Column<long>(type: "bigint", nullable: false),
                    DisplayName = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    Metadata = table.Column<string>(type: "jsonb", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_UserKinkProfiles", x => x.Id);
                    table.ForeignKey(
                        name: "FK_UserKinkProfiles_UserKinks_UserKinkId",
                        column: x => x.UserKinkId,
                        principalSchema: "kink_consent",
                        principalTable: "UserKinks",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.UpdateData(
                schema: "kink_consent",
                table: "UserKinks",
                keyColumn: "Id",
                keyValue: 1L,
                column: "AccountKind",
                value: (short)1);

            migrationBuilder.CreateIndex(
                name: "IX_UserKinkProfiles_UserKinkId",
                schema: "kink_consent",
                table: "UserKinkProfiles",
                column: "UserKinkId",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "UserKinkProfiles",
                schema: "kink_consent");

            migrationBuilder.DropColumn(
                name: "AccountKind",
                schema: "kink_consent",
                table: "UserKinks");

            migrationBuilder.DropColumn(
                name: "PlanTier",
                schema: "kink_consent",
                table: "UserKinks");
        }
    }
}
