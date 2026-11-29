using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace KinkConsentManager.Core.Infrastructure.Migrations.PostgreSql
{
    /// <inheritdoc />
    public partial class AddChecklistCompletionAndShare : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTime>(
                name: "CompletedAtUtc",
                schema: "kink_consent",
                table: "UserKinkCheclists",
                type: "timestamp with time zone",
                nullable: true);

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

            migrationBuilder.AddColumn<int>(
                name: "Status",
                schema: "kink_consent",
                table: "UserKinkCheclists",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.CreateIndex(
                name: "IX_UserKinkCheclists_ShareToken",
                schema: "kink_consent",
                table: "UserKinkCheclists",
                column: "ShareToken",
                unique: true,
                filter: "\"ShareToken\" IS NOT NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_UserKinkCheclists_ShareToken",
                schema: "kink_consent",
                table: "UserKinkCheclists");

            migrationBuilder.DropColumn(
                name: "CompletedAtUtc",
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

            migrationBuilder.DropColumn(
                name: "Status",
                schema: "kink_consent",
                table: "UserKinkCheclists");
        }
    }
}
