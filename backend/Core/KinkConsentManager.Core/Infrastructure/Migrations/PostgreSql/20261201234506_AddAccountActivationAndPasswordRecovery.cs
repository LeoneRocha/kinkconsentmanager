using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace KinkConsentManager.Core.Infrastructure.Migrations.PostgreSql
{
    /// <inheritdoc />
    public partial class AddAccountActivationAndPasswordRecovery : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterColumn<bool>(
                name: "IsActive",
                schema: "kink_consent",
                table: "UserKinks",
                type: "boolean",
                nullable: false,
                oldClrType: typeof(bool),
                oldType: "boolean",
                oldDefaultValue: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "ActivationTokenExpiresAtUtc",
                schema: "kink_consent",
                table: "UserKinks",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ActivationTokenHash",
                schema: "kink_consent",
                table: "UserKinks",
                type: "character varying(128)",
                maxLength: 128,
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "TemporaryPasswordExpiresAtUtc",
                schema: "kink_consent",
                table: "UserKinks",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "TemporaryPasswordHash",
                schema: "kink_consent",
                table: "UserKinks",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.UpdateData(
                schema: "kink_consent",
                table: "UserKinks",
                keyColumn: "Id",
                keyValue: 1L,
                columns: new[] { "ActivationTokenExpiresAtUtc", "ActivationTokenHash", "TemporaryPasswordExpiresAtUtc", "TemporaryPasswordHash" },
                values: new object[] { null, null, null, null });

            migrationBuilder.UpdateData(
                schema: "kink_consent",
                table: "UserKinks",
                keyColumn: "Id",
                keyValue: 2L,
                columns: new[] { "ActivationTokenExpiresAtUtc", "ActivationTokenHash", "TemporaryPasswordExpiresAtUtc", "TemporaryPasswordHash" },
                values: new object[] { null, null, null, null });

            migrationBuilder.CreateIndex(
                name: "IX_UserKinks_ActivationTokenHash",
                schema: "kink_consent",
                table: "UserKinks",
                column: "ActivationTokenHash",
                unique: true,
                filter: "\"ActivationTokenHash\" IS NOT NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_UserKinks_ActivationTokenHash",
                schema: "kink_consent",
                table: "UserKinks");

            migrationBuilder.DropColumn(
                name: "ActivationTokenExpiresAtUtc",
                schema: "kink_consent",
                table: "UserKinks");

            migrationBuilder.DropColumn(
                name: "ActivationTokenHash",
                schema: "kink_consent",
                table: "UserKinks");

            migrationBuilder.DropColumn(
                name: "TemporaryPasswordExpiresAtUtc",
                schema: "kink_consent",
                table: "UserKinks");

            migrationBuilder.DropColumn(
                name: "TemporaryPasswordHash",
                schema: "kink_consent",
                table: "UserKinks");

            migrationBuilder.AlterColumn<bool>(
                name: "IsActive",
                schema: "kink_consent",
                table: "UserKinks",
                type: "boolean",
                nullable: false,
                defaultValue: true,
                oldClrType: typeof(bool),
                oldType: "boolean");
        }
    }
}
