using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace KinkConsentManager.Core.Infrastructure.Migrations.PostgreSql
{
    /// <inheritdoc />
    public partial class AddChecklistSharesTable : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "UserKinkChecklistShares",
                schema: "kink_consent",
                columns: table => new
                {
                    Id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    UserKinkCheclistId = table.Column<long>(type: "bigint", nullable: false),
                    UserKinkId = table.Column<long>(type: "bigint", nullable: false),
                    ShareToken = table.Column<Guid>(type: "uuid", nullable: false),
                    Label = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    RevokedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    ExpiresAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    LastAccessedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_UserKinkChecklistShares", x => x.Id);
                    table.ForeignKey(
                        name: "FK_UserKinkChecklistShares_UserKinkCheclists_UserKinkCheclistId",
                        column: x => x.UserKinkCheclistId,
                        principalSchema: "kink_consent",
                        principalTable: "UserKinkCheclists",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_UserKinkChecklistShares_UserKinks_UserKinkId",
                        column: x => x.UserKinkId,
                        principalSchema: "kink_consent",
                        principalTable: "UserKinks",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_UserKinkChecklistShares_ShareToken",
                schema: "kink_consent",
                table: "UserKinkChecklistShares",
                column: "ShareToken",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_UserKinkChecklistShares_UserKinkCheclistId",
                schema: "kink_consent",
                table: "UserKinkChecklistShares",
                column: "UserKinkCheclistId");

            migrationBuilder.CreateIndex(
                name: "IX_UserKinkChecklistShares_UserKinkId",
                schema: "kink_consent",
                table: "UserKinkChecklistShares",
                column: "UserKinkId");

            migrationBuilder.CreateIndex(
                name: "IX_UserKinkChecklistShares_UserKinkId_IsActive",
                schema: "kink_consent",
                table: "UserKinkChecklistShares",
                columns: new[] { "UserKinkId", "IsActive" });

            // Backfill: tokens legados embutidos em UserKinkCheclists → tabela dedicada.
            // Label padrão = data/hora UTC do share (usuário pode rotular depois).
            migrationBuilder.Sql(
                """
                INSERT INTO kink_consent."UserKinkChecklistShares" (
                    "UserKinkCheclistId",
                    "UserKinkId",
                    "ShareToken",
                    "Label",
                    "RevokedAtUtc",
                    "ExpiresAtUtc",
                    "LastAccessedAtUtc",
                    "CreatedAt",
                    "UpdatedAt",
                    "IsActive"
                )
                SELECT
                    c."Id",
                    c."UserKinkId",
                    c."ShareToken",
                    to_char(COALESCE(c."SharedAtUtc", c."CreatedAt") AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI') || ' UTC',
                    NULL,
                    NULL,
                    NULL,
                    COALESCE(c."SharedAtUtc", c."CreatedAt"),
                    COALESCE(c."SharedAtUtc", c."UpdatedAt"),
                    TRUE
                FROM kink_consent."UserKinkCheclists" c
                WHERE c."ShareToken" IS NOT NULL
                  AND c."IsShareEnabled" = TRUE
                  AND NOT EXISTS (
                      SELECT 1
                      FROM kink_consent."UserKinkChecklistShares" s
                      WHERE s."ShareToken" = c."ShareToken"
                  );
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "UserKinkChecklistShares",
                schema: "kink_consent");
        }
    }
}
