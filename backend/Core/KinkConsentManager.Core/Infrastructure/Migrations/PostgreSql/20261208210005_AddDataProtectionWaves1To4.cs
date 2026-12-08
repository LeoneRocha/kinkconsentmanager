using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace KinkConsentManager.Core.Infrastructure.Migrations.PostgreSql
{
    /// <inheritdoc />
    public partial class AddDataProtectionWaves1To4 : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<short>(
                name: "EmailHashMigrationStatus",
                schema: "kink_consent",
                table: "UserKinks",
                type: "smallint",
                nullable: false,
                defaultValue: (short)0);

            migrationBuilder.AddColumn<string>(
                name: "EmailHashPeppered",
                schema: "kink_consent",
                table: "UserKinks",
                type: "character varying(64)",
                maxLength: 64,
                nullable: true);

            migrationBuilder.AddColumn<short>(
                name: "EmailHashPepperedVersion",
                schema: "kink_consent",
                table: "UserKinks",
                type: "smallint",
                nullable: true);

            migrationBuilder.AddColumn<short>(
                name: "KekVersion",
                schema: "kink_consent",
                table: "UserKinks",
                type: "smallint",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "LoginBlindIndex",
                schema: "kink_consent",
                table: "UserKinks",
                type: "character varying(64)",
                maxLength: 64,
                nullable: true);

            migrationBuilder.AddColumn<short>(
                name: "LoginBlindIndexVersion",
                schema: "kink_consent",
                table: "UserKinks",
                type: "smallint",
                nullable: true);

            migrationBuilder.AddColumn<short>(
                name: "LoginMigrationStatus",
                schema: "kink_consent",
                table: "UserKinks",
                type: "smallint",
                nullable: false,
                defaultValue: (short)0);

            migrationBuilder.AddColumn<string>(
                name: "LoginProtected",
                schema: "kink_consent",
                table: "UserKinks",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "PayloadId",
                schema: "kink_consent",
                table: "UserKinks",
                type: "uuid",
                nullable: false,
                defaultValueSql: "gen_random_uuid()");

            migrationBuilder.AddColumn<short>(
                name: "ProtectionFormat",
                schema: "kink_consent",
                table: "UserKinks",
                type: "smallint",
                nullable: false,
                defaultValue: (short)0);

            migrationBuilder.AddColumn<short>(
                name: "DisplayNameMigrationStatus",
                schema: "kink_consent",
                table: "UserKinkProfiles",
                type: "smallint",
                nullable: false,
                defaultValue: (short)0);

            migrationBuilder.AddColumn<string>(
                name: "DisplayNameProtected",
                schema: "kink_consent",
                table: "UserKinkProfiles",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<short>(
                name: "KekVersion",
                schema: "kink_consent",
                table: "UserKinkProfiles",
                type: "smallint",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "MetadataProtected",
                schema: "kink_consent",
                table: "UserKinkProfiles",
                type: "jsonb",
                nullable: true);

            migrationBuilder.AddColumn<short>(
                name: "MigrationStatus",
                schema: "kink_consent",
                table: "UserKinkProfiles",
                type: "smallint",
                nullable: false,
                defaultValue: (short)0);

            migrationBuilder.AddColumn<short>(
                name: "PayloadFormat",
                schema: "kink_consent",
                table: "UserKinkProfiles",
                type: "smallint",
                nullable: false,
                defaultValue: (short)0);

            migrationBuilder.AlterColumn<string>(
                name: "ProviderSubject",
                schema: "kink_consent",
                table: "UserKinkExternalLogins",
                type: "character varying(255)",
                maxLength: 255,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "character varying(255)",
                oldMaxLength: 255);

            migrationBuilder.AddColumn<short>(
                name: "MigrationStatus",
                schema: "kink_consent",
                table: "UserKinkExternalLogins",
                type: "smallint",
                nullable: false,
                defaultValue: (short)0);

            migrationBuilder.AddColumn<string>(
                name: "ProviderSubjectHash",
                schema: "kink_consent",
                table: "UserKinkExternalLogins",
                type: "character varying(64)",
                maxLength: 64,
                nullable: true);

            migrationBuilder.AddColumn<short>(
                name: "ProviderSubjectHashVersion",
                schema: "kink_consent",
                table: "UserKinkExternalLogins",
                type: "smallint",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "AnswersJsonProtected",
                schema: "kink_consent",
                table: "UserKinkCheclists",
                type: "jsonb",
                nullable: true);

            migrationBuilder.AddColumn<short>(
                name: "KekVersion",
                schema: "kink_consent",
                table: "UserKinkCheclists",
                type: "smallint",
                nullable: true);

            migrationBuilder.AddColumn<short>(
                name: "MigrationStatus",
                schema: "kink_consent",
                table: "UserKinkCheclists",
                type: "smallint",
                nullable: false,
                defaultValue: (short)0);

            migrationBuilder.AddColumn<short>(
                name: "PayloadFormat",
                schema: "kink_consent",
                table: "UserKinkCheclists",
                type: "smallint",
                nullable: false,
                defaultValue: (short)0);

            migrationBuilder.AddColumn<Guid>(
                name: "PayloadId",
                schema: "kink_consent",
                table: "UserKinkCheclists",
                type: "uuid",
                nullable: false,
                defaultValueSql: "gen_random_uuid()");

            migrationBuilder.AddColumn<Guid>(
                name: "PayloadId",
                schema: "kink_consent",
                table: "UserKinkChecklistShares",
                type: "uuid",
                nullable: false,
                defaultValueSql: "gen_random_uuid()");

            migrationBuilder.AddColumn<short>(
                name: "ProfileSnapshotFormat",
                schema: "kink_consent",
                table: "UserKinkChecklistShares",
                type: "smallint",
                nullable: false,
                defaultValue: (short)0);

            migrationBuilder.AddColumn<short>(
                name: "ProfileSnapshotKekVersion",
                schema: "kink_consent",
                table: "UserKinkChecklistShares",
                type: "smallint",
                nullable: true);

            migrationBuilder.AddColumn<short>(
                name: "ProfileSnapshotMigrationStatus",
                schema: "kink_consent",
                table: "UserKinkChecklistShares",
                type: "smallint",
                nullable: false,
                defaultValue: (short)0);

            migrationBuilder.AddColumn<string>(
                name: "ProfileSnapshotProtected",
                schema: "kink_consent",
                table: "UserKinkChecklistShares",
                type: "jsonb",
                nullable: true);

            migrationBuilder.UpdateData(
                schema: "kink_consent",
                table: "UserKinks",
                keyColumn: "Id",
                keyValue: 1L,
                columns: new[] { "EmailHashPeppered", "EmailHashPepperedVersion", "KekVersion", "LoginBlindIndex", "LoginBlindIndexVersion", "LoginProtected", "PayloadId" },
                values: new object[] { null, null, null, null, null, null, new Guid("11111111-1111-4111-8111-111111111101") });

            migrationBuilder.UpdateData(
                schema: "kink_consent",
                table: "UserKinks",
                keyColumn: "Id",
                keyValue: 2L,
                columns: new[] { "EmailHashPeppered", "EmailHashPepperedVersion", "KekVersion", "LoginBlindIndex", "LoginBlindIndexVersion", "LoginProtected", "PayloadId" },
                values: new object[] { null, null, null, null, null, null, new Guid("11111111-1111-4111-8111-111111111102") });

            migrationBuilder.CreateIndex(
                name: "IX_UserKinks_EmailHashPeppered",
                schema: "kink_consent",
                table: "UserKinks",
                column: "EmailHashPeppered",
                unique: true,
                filter: "\"EmailHashPeppered\" IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_UserKinks_LoginBlindIndex",
                schema: "kink_consent",
                table: "UserKinks",
                column: "LoginBlindIndex",
                unique: true,
                filter: "\"LoginBlindIndex\" IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_UserKinkExternalLogins_Provider_ProviderSubjectHash",
                schema: "kink_consent",
                table: "UserKinkExternalLogins",
                columns: new[] { "Provider", "ProviderSubjectHash" },
                unique: true,
                filter: "\"ProviderSubjectHash\" IS NOT NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_UserKinks_EmailHashPeppered",
                schema: "kink_consent",
                table: "UserKinks");

            migrationBuilder.DropIndex(
                name: "IX_UserKinks_LoginBlindIndex",
                schema: "kink_consent",
                table: "UserKinks");

            migrationBuilder.DropIndex(
                name: "IX_UserKinkExternalLogins_Provider_ProviderSubjectHash",
                schema: "kink_consent",
                table: "UserKinkExternalLogins");

            migrationBuilder.DropColumn(
                name: "EmailHashMigrationStatus",
                schema: "kink_consent",
                table: "UserKinks");

            migrationBuilder.DropColumn(
                name: "EmailHashPeppered",
                schema: "kink_consent",
                table: "UserKinks");

            migrationBuilder.DropColumn(
                name: "EmailHashPepperedVersion",
                schema: "kink_consent",
                table: "UserKinks");

            migrationBuilder.DropColumn(
                name: "KekVersion",
                schema: "kink_consent",
                table: "UserKinks");

            migrationBuilder.DropColumn(
                name: "LoginBlindIndex",
                schema: "kink_consent",
                table: "UserKinks");

            migrationBuilder.DropColumn(
                name: "LoginBlindIndexVersion",
                schema: "kink_consent",
                table: "UserKinks");

            migrationBuilder.DropColumn(
                name: "LoginMigrationStatus",
                schema: "kink_consent",
                table: "UserKinks");

            migrationBuilder.DropColumn(
                name: "LoginProtected",
                schema: "kink_consent",
                table: "UserKinks");

            migrationBuilder.DropColumn(
                name: "PayloadId",
                schema: "kink_consent",
                table: "UserKinks");

            migrationBuilder.DropColumn(
                name: "ProtectionFormat",
                schema: "kink_consent",
                table: "UserKinks");

            migrationBuilder.DropColumn(
                name: "DisplayNameMigrationStatus",
                schema: "kink_consent",
                table: "UserKinkProfiles");

            migrationBuilder.DropColumn(
                name: "DisplayNameProtected",
                schema: "kink_consent",
                table: "UserKinkProfiles");

            migrationBuilder.DropColumn(
                name: "KekVersion",
                schema: "kink_consent",
                table: "UserKinkProfiles");

            migrationBuilder.DropColumn(
                name: "MetadataProtected",
                schema: "kink_consent",
                table: "UserKinkProfiles");

            migrationBuilder.DropColumn(
                name: "MigrationStatus",
                schema: "kink_consent",
                table: "UserKinkProfiles");

            migrationBuilder.DropColumn(
                name: "PayloadFormat",
                schema: "kink_consent",
                table: "UserKinkProfiles");

            migrationBuilder.DropColumn(
                name: "MigrationStatus",
                schema: "kink_consent",
                table: "UserKinkExternalLogins");

            migrationBuilder.DropColumn(
                name: "ProviderSubjectHash",
                schema: "kink_consent",
                table: "UserKinkExternalLogins");

            migrationBuilder.DropColumn(
                name: "ProviderSubjectHashVersion",
                schema: "kink_consent",
                table: "UserKinkExternalLogins");

            migrationBuilder.DropColumn(
                name: "AnswersJsonProtected",
                schema: "kink_consent",
                table: "UserKinkCheclists");

            migrationBuilder.DropColumn(
                name: "KekVersion",
                schema: "kink_consent",
                table: "UserKinkCheclists");

            migrationBuilder.DropColumn(
                name: "MigrationStatus",
                schema: "kink_consent",
                table: "UserKinkCheclists");

            migrationBuilder.DropColumn(
                name: "PayloadFormat",
                schema: "kink_consent",
                table: "UserKinkCheclists");

            migrationBuilder.DropColumn(
                name: "PayloadId",
                schema: "kink_consent",
                table: "UserKinkCheclists");

            migrationBuilder.DropColumn(
                name: "PayloadId",
                schema: "kink_consent",
                table: "UserKinkChecklistShares");

            migrationBuilder.DropColumn(
                name: "ProfileSnapshotFormat",
                schema: "kink_consent",
                table: "UserKinkChecklistShares");

            migrationBuilder.DropColumn(
                name: "ProfileSnapshotKekVersion",
                schema: "kink_consent",
                table: "UserKinkChecklistShares");

            migrationBuilder.DropColumn(
                name: "ProfileSnapshotMigrationStatus",
                schema: "kink_consent",
                table: "UserKinkChecklistShares");

            migrationBuilder.DropColumn(
                name: "ProfileSnapshotProtected",
                schema: "kink_consent",
                table: "UserKinkChecklistShares");

            migrationBuilder.AlterColumn<string>(
                name: "ProviderSubject",
                schema: "kink_consent",
                table: "UserKinkExternalLogins",
                type: "character varying(255)",
                maxLength: 255,
                nullable: false,
                defaultValue: "",
                oldClrType: typeof(string),
                oldType: "character varying(255)",
                oldMaxLength: 255,
                oldNullable: true);
        }
    }
}
