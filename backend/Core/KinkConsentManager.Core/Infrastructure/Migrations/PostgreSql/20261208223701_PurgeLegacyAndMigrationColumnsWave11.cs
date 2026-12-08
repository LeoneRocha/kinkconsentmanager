using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace KinkConsentManager.Core.Infrastructure.Migrations.PostgreSql
{
    /// <inheritdoc />
    public partial class PurgeLegacyAndMigrationColumnsWave11 : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_UserKinks_Login",
                schema: "kink_consent",
                table: "UserKinks");

            migrationBuilder.DropIndex(
                name: "IX_UserKinks_NormalizedLogin",
                schema: "kink_consent",
                table: "UserKinks");

            migrationBuilder.DropIndex(
                name: "IX_UserKinkExternalLogins_Provider_ProviderSubject",
                schema: "kink_consent",
                table: "UserKinkExternalLogins");

            migrationBuilder.DropIndex(
                name: "IX_UserKinkExternalLogins_Provider_ProviderSubjectHash",
                schema: "kink_consent",
                table: "UserKinkExternalLogins");

            migrationBuilder.DropIndex(
                name: "IX_UserKinkCheclists_AnswersJson_Gin",
                schema: "kink_consent",
                table: "UserKinkCheclists");

            migrationBuilder.DropColumn(
                name: "Login",
                schema: "kink_consent",
                table: "UserKinks");

            migrationBuilder.DropColumn(
                name: "LoginMigrationStatus",
                schema: "kink_consent",
                table: "UserKinks");

            migrationBuilder.DropColumn(
                name: "NormalizedLogin",
                schema: "kink_consent",
                table: "UserKinks");

            migrationBuilder.DropColumn(
                name: "DisplayName",
                schema: "kink_consent",
                table: "UserKinkProfiles");

            migrationBuilder.DropColumn(
                name: "DisplayNameMigrationStatus",
                schema: "kink_consent",
                table: "UserKinkProfiles");

            migrationBuilder.DropColumn(
                name: "Metadata",
                schema: "kink_consent",
                table: "UserKinkProfiles");

            migrationBuilder.DropColumn(
                name: "MigrationStatus",
                schema: "kink_consent",
                table: "UserKinkProfiles");

            migrationBuilder.DropColumn(
                name: "MigrationStatus",
                schema: "kink_consent",
                table: "UserKinkExternalLogins");

            migrationBuilder.DropColumn(
                name: "ProviderSubject",
                schema: "kink_consent",
                table: "UserKinkExternalLogins");

            migrationBuilder.DropColumn(
                name: "AnswersJson",
                schema: "kink_consent",
                table: "UserKinkCheclists");

            migrationBuilder.DropColumn(
                name: "MigrationStatus",
                schema: "kink_consent",
                table: "UserKinkCheclists");

            migrationBuilder.DropColumn(
                name: "ProfileSnapshotJson",
                schema: "kink_consent",
                table: "UserKinkChecklistShares");

            migrationBuilder.DropColumn(
                name: "ProfileSnapshotMigrationStatus",
                schema: "kink_consent",
                table: "UserKinkChecklistShares");

            migrationBuilder.AlterColumn<short>(
                name: "ProtectionFormat",
                schema: "kink_consent",
                table: "UserKinks",
                type: "smallint",
                nullable: false,
                defaultValue: (short)1,
                oldClrType: typeof(short),
                oldType: "smallint",
                oldDefaultValue: (short)0);

            migrationBuilder.AlterColumn<short>(
                name: "PayloadFormat",
                schema: "kink_consent",
                table: "UserKinkProfiles",
                type: "smallint",
                nullable: false,
                defaultValue: (short)1,
                oldClrType: typeof(short),
                oldType: "smallint",
                oldDefaultValue: (short)0);

            migrationBuilder.AlterColumn<string>(
                name: "MetadataProtected",
                schema: "kink_consent",
                table: "UserKinkProfiles",
                type: "jsonb",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "jsonb",
                oldNullable: true);

            migrationBuilder.AlterColumn<short>(
                name: "ProviderSubjectHashVersion",
                schema: "kink_consent",
                table: "UserKinkExternalLogins",
                type: "smallint",
                nullable: false,
                defaultValue: (short)0,
                oldClrType: typeof(short),
                oldType: "smallint",
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "ProviderSubjectHash",
                schema: "kink_consent",
                table: "UserKinkExternalLogins",
                type: "character varying(64)",
                maxLength: 64,
                nullable: false,
                defaultValue: "",
                oldClrType: typeof(string),
                oldType: "character varying(64)",
                oldMaxLength: 64,
                oldNullable: true);

            migrationBuilder.AlterColumn<short>(
                name: "PayloadFormat",
                schema: "kink_consent",
                table: "UserKinkCheclists",
                type: "smallint",
                nullable: false,
                defaultValue: (short)1,
                oldClrType: typeof(short),
                oldType: "smallint",
                oldDefaultValue: (short)0);

            migrationBuilder.AlterColumn<string>(
                name: "AnswersJsonProtected",
                schema: "kink_consent",
                table: "UserKinkCheclists",
                type: "jsonb",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "jsonb",
                oldNullable: true);

            migrationBuilder.UpdateData(
                schema: "kink_consent",
                table: "UserKinks",
                keyColumn: "Id",
                keyValue: 1L,
                column: "ProtectionFormat",
                value: (short)1);

            migrationBuilder.UpdateData(
                schema: "kink_consent",
                table: "UserKinks",
                keyColumn: "Id",
                keyValue: 2L,
                column: "ProtectionFormat",
                value: (short)1);

            migrationBuilder.CreateIndex(
                name: "IX_UserKinkExternalLogins_Provider_ProviderSubjectHash",
                schema: "kink_consent",
                table: "UserKinkExternalLogins",
                columns: new[] { "Provider", "ProviderSubjectHash" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_UserKinkExternalLogins_Provider_ProviderSubjectHash",
                schema: "kink_consent",
                table: "UserKinkExternalLogins");

            migrationBuilder.AlterColumn<short>(
                name: "ProtectionFormat",
                schema: "kink_consent",
                table: "UserKinks",
                type: "smallint",
                nullable: false,
                defaultValue: (short)0,
                oldClrType: typeof(short),
                oldType: "smallint",
                oldDefaultValue: (short)1);

            migrationBuilder.AddColumn<string>(
                name: "Login",
                schema: "kink_consent",
                table: "UserKinks",
                type: "character varying(50)",
                maxLength: 50,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<short>(
                name: "LoginMigrationStatus",
                schema: "kink_consent",
                table: "UserKinks",
                type: "smallint",
                nullable: false,
                defaultValue: (short)0);

            migrationBuilder.AddColumn<string>(
                name: "NormalizedLogin",
                schema: "kink_consent",
                table: "UserKinks",
                type: "character varying(50)",
                maxLength: 50,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AlterColumn<short>(
                name: "PayloadFormat",
                schema: "kink_consent",
                table: "UserKinkProfiles",
                type: "smallint",
                nullable: false,
                defaultValue: (short)0,
                oldClrType: typeof(short),
                oldType: "smallint",
                oldDefaultValue: (short)1);

            migrationBuilder.AlterColumn<string>(
                name: "MetadataProtected",
                schema: "kink_consent",
                table: "UserKinkProfiles",
                type: "jsonb",
                nullable: true,
                oldClrType: typeof(string),
                oldType: "jsonb");

            migrationBuilder.AddColumn<string>(
                name: "DisplayName",
                schema: "kink_consent",
                table: "UserKinkProfiles",
                type: "character varying(80)",
                maxLength: 80,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<short>(
                name: "DisplayNameMigrationStatus",
                schema: "kink_consent",
                table: "UserKinkProfiles",
                type: "smallint",
                nullable: false,
                defaultValue: (short)0);

            migrationBuilder.AddColumn<string>(
                name: "Metadata",
                schema: "kink_consent",
                table: "UserKinkProfiles",
                type: "jsonb",
                nullable: false,
                defaultValue: "{}");

            migrationBuilder.AddColumn<short>(
                name: "MigrationStatus",
                schema: "kink_consent",
                table: "UserKinkProfiles",
                type: "smallint",
                nullable: false,
                defaultValue: (short)0);

            migrationBuilder.AlterColumn<short>(
                name: "ProviderSubjectHashVersion",
                schema: "kink_consent",
                table: "UserKinkExternalLogins",
                type: "smallint",
                nullable: true,
                oldClrType: typeof(short),
                oldType: "smallint");

            migrationBuilder.AlterColumn<string>(
                name: "ProviderSubjectHash",
                schema: "kink_consent",
                table: "UserKinkExternalLogins",
                type: "character varying(64)",
                maxLength: 64,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "character varying(64)",
                oldMaxLength: 64);

            migrationBuilder.AddColumn<short>(
                name: "MigrationStatus",
                schema: "kink_consent",
                table: "UserKinkExternalLogins",
                type: "smallint",
                nullable: false,
                defaultValue: (short)0);

            migrationBuilder.AddColumn<string>(
                name: "ProviderSubject",
                schema: "kink_consent",
                table: "UserKinkExternalLogins",
                type: "character varying(255)",
                maxLength: 255,
                nullable: true);

            migrationBuilder.AlterColumn<short>(
                name: "PayloadFormat",
                schema: "kink_consent",
                table: "UserKinkCheclists",
                type: "smallint",
                nullable: false,
                defaultValue: (short)0,
                oldClrType: typeof(short),
                oldType: "smallint",
                oldDefaultValue: (short)1);

            migrationBuilder.AlterColumn<string>(
                name: "AnswersJsonProtected",
                schema: "kink_consent",
                table: "UserKinkCheclists",
                type: "jsonb",
                nullable: true,
                oldClrType: typeof(string),
                oldType: "jsonb");

            migrationBuilder.AddColumn<string>(
                name: "AnswersJson",
                schema: "kink_consent",
                table: "UserKinkCheclists",
                type: "jsonb",
                nullable: false,
                defaultValue: "{}");

            migrationBuilder.AddColumn<short>(
                name: "MigrationStatus",
                schema: "kink_consent",
                table: "UserKinkCheclists",
                type: "smallint",
                nullable: false,
                defaultValue: (short)0);

            migrationBuilder.AddColumn<string>(
                name: "ProfileSnapshotJson",
                schema: "kink_consent",
                table: "UserKinkChecklistShares",
                type: "jsonb",
                nullable: true);

            migrationBuilder.AddColumn<short>(
                name: "ProfileSnapshotMigrationStatus",
                schema: "kink_consent",
                table: "UserKinkChecklistShares",
                type: "smallint",
                nullable: false,
                defaultValue: (short)0);

            migrationBuilder.UpdateData(
                schema: "kink_consent",
                table: "UserKinks",
                keyColumn: "Id",
                keyValue: 1L,
                columns: new[] { "Login", "NormalizedLogin", "ProtectionFormat" },
                values: new object[] { "admin", "admin", (short)0 });

            migrationBuilder.UpdateData(
                schema: "kink_consent",
                table: "UserKinks",
                keyColumn: "Id",
                keyValue: 2L,
                columns: new[] { "Login", "NormalizedLogin", "ProtectionFormat" },
                values: new object[] { "user.kink", "user.kink", (short)0 });

            migrationBuilder.CreateIndex(
                name: "IX_UserKinks_Login",
                schema: "kink_consent",
                table: "UserKinks",
                column: "Login",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_UserKinks_NormalizedLogin",
                schema: "kink_consent",
                table: "UserKinks",
                column: "NormalizedLogin",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_UserKinkExternalLogins_Provider_ProviderSubject",
                schema: "kink_consent",
                table: "UserKinkExternalLogins",
                columns: new[] { "Provider", "ProviderSubject" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_UserKinkExternalLogins_Provider_ProviderSubjectHash",
                schema: "kink_consent",
                table: "UserKinkExternalLogins",
                columns: new[] { "Provider", "ProviderSubjectHash" },
                unique: true,
                filter: "\"ProviderSubjectHash\" IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_UserKinkCheclists_AnswersJson_Gin",
                schema: "kink_consent",
                table: "UserKinkCheclists",
                column: "AnswersJson")
                .Annotation("Npgsql:IndexMethod", "gin");
        }
    }
}
