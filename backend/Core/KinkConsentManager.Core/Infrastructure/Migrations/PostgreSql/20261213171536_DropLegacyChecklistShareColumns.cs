using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace KinkConsentManager.Core.Infrastructure.Migrations.PostgreSql
{
    /// <inheritdoc />
    public partial class DropLegacyChecklistShareColumns : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Links ativos que ainda existirem só nas colunas legadas passam para a tabela de shares.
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
                    "IncludeProfile",
                    "PayloadId",
                    "ProfileSnapshotFormat",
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
                    FALSE,
                    gen_random_uuid(),
                    0,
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

            migrationBuilder.DropIndex(
                name: "IX_UserKinkCheclists_ShareToken",
                schema: "kink_consent",
                table: "UserKinkCheclists");

            migrationBuilder.DropColumn(
                name: "IsShareEnabled",
                schema: "kink_consent",
                table: "UserKinkCheclists");

            migrationBuilder.DropColumn(
                name: "ShareToken",
                schema: "kink_consent",
                table: "UserKinkCheclists");

            migrationBuilder.DropColumn(
                name: "SharedAtUtc",
                schema: "kink_consent",
                table: "UserKinkCheclists");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "IsShareEnabled",
                schema: "kink_consent",
                table: "UserKinkCheclists",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<Guid>(
                name: "ShareToken",
                schema: "kink_consent",
                table: "UserKinkCheclists",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "SharedAtUtc",
                schema: "kink_consent",
                table: "UserKinkCheclists",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_UserKinkCheclists_ShareToken",
                schema: "kink_consent",
                table: "UserKinkCheclists",
                column: "ShareToken",
                unique: true,
                filter: "\"ShareToken\" IS NOT NULL");

            migrationBuilder.Sql(
                """
                UPDATE kink_consent."UserKinkCheclists" c
                SET
                    "IsShareEnabled" = TRUE,
                    "ShareToken" = s."ShareToken",
                    "SharedAtUtc" = s."CreatedAt"
                FROM (
                    SELECT DISTINCT ON ("UserKinkCheclistId")
                        "UserKinkCheclistId",
                        "ShareToken",
                        "CreatedAt"
                    FROM kink_consent."UserKinkChecklistShares"
                    WHERE "IsActive" = TRUE
                      AND "RevokedAtUtc" IS NULL
                    ORDER BY "UserKinkCheclistId", "UpdatedAt" DESC, "Id" DESC
                ) s
                WHERE c."Id" = s."UserKinkCheclistId";
                """);
        }
    }
}
