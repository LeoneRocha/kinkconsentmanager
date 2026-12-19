using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace KinkConsentManager.Core.Infrastructure.Migrations.PostgreSql
{
    /// <inheritdoc />
    public partial class UnifyTermsAcceptanceTables : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_UserKinkAcceptedTerms_UserKinks_UserKinkId",
                schema: "kink_consent",
                table: "UserKinkAcceptedTerms");

            migrationBuilder.AlterColumn<long>(
                name: "UserKinkId",
                schema: "kink_consent",
                table: "UserKinkAcceptedTerms",
                type: "bigint",
                nullable: true,
                oldClrType: typeof(long),
                oldType: "bigint");

            migrationBuilder.AddColumn<byte[]>(
                name: "AcceptedContentCompressed",
                schema: "kink_consent",
                table: "UserKinkAcceptedTerms",
                type: "bytea",
                nullable: true);

            migrationBuilder.AddColumn<short>(
                name: "AcceptedContentCompression",
                schema: "kink_consent",
                table: "UserKinkAcceptedTerms",
                type: "smallint",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "AccountDeletedAtUtc",
                schema: "kink_consent",
                table: "UserKinkAcceptedTerms",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<short>(
                name: "ArchiveReason",
                schema: "kink_consent",
                table: "UserKinkAcceptedTerms",
                type: "smallint",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "ArchivedAtUtc",
                schema: "kink_consent",
                table: "UserKinkAcceptedTerms",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<long>(
                name: "OriginalUserKinkId",
                schema: "kink_consent",
                table: "UserKinkAcceptedTerms",
                type: "bigint",
                nullable: true);

            // Copia todo o arquivo para a tabela única (linhas soltas: UserKinkId nulo, Id novo) e confere as quantidades.
            // Se não baterem, a exceção desfaz a migration inteira e nada é removido. OriginalAcceptedTermId não é copiado:
            // a própria linha passa a ser o aceite, com Id novo. O conteúdo comprimido fica nulo (linhas antigas).
            migrationBuilder.Sql(@"
DO $$
DECLARE
    source_count bigint;
    released_before bigint;
    released_after bigint;
BEGIN
    SELECT COUNT(*) INTO source_count FROM kink_consent.""UserKinkAcceptedTermArchives"";
    SELECT COUNT(*) INTO released_before FROM kink_consent.""UserKinkAcceptedTerms"" WHERE ""UserKinkId"" IS NULL;

    INSERT INTO kink_consent.""UserKinkAcceptedTerms""
        (""UserKinkId"", ""OriginalUserKinkId"", ""ConsentType"", ""ConsentVersion"", ""Accepted"", ""AcceptedAtUtc"", ""AcceptedIp"", ""Source"",
         ""LoginSnapshot"", ""TermsLanguage"", ""TermsContentSha256"", ""TermsPublishedAtUtc"", ""ArchiveReason"", ""ArchivedAtUtc"",
         ""AccountDeletedAtUtc"", ""CreatedAt"", ""UpdatedAt"", ""IsActive"")
    SELECT NULL, ""OriginalUserKinkId"", ""ConsentType"", ""ConsentVersion"", TRUE, ""AcceptedAtUtc"", ""AcceptedIp"", ""Source"",
           ""LoginSnapshot"", ""TermsLanguage"", ""TermsContentSha256"", ""TermsPublishedAtUtc"", ""ArchiveReason"", ""ArchivedAtUtc"",
           ""AccountDeletedAtUtc"", ""CreatedAt"", ""UpdatedAt"", ""IsActive""
    FROM kink_consent.""UserKinkAcceptedTermArchives""
    ORDER BY ""Id"";

    SELECT COUNT(*) INTO released_after FROM kink_consent.""UserKinkAcceptedTerms"" WHERE ""UserKinkId"" IS NULL;
    IF released_after - released_before <> source_count THEN
        RAISE EXCEPTION 'UnifyTermsAcceptanceTables: % archived rows found but % copied.', source_count, released_after - released_before;
    END IF;
END $$;");

            migrationBuilder.DropTable(
                name: "UserKinkAcceptedTermArchives",
                schema: "kink_consent");

            // TermsDocumentVersions era só cópia dos TermsSnapshots embutidos no assembly: a prova passa a ser o conteúdo gravado na linha.
            migrationBuilder.DropTable(
                name: "TermsDocumentVersions",
                schema: "kink_consent");

            migrationBuilder.CreateIndex(
                name: "IX_UserKinkAcceptedTerms_LoginSnapshot",
                schema: "kink_consent",
                table: "UserKinkAcceptedTerms",
                column: "LoginSnapshot",
                filter: "\"OriginalUserKinkId\" IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_UserKinkAcceptedTerms_OriginalUserKinkId",
                schema: "kink_consent",
                table: "UserKinkAcceptedTerms",
                column: "OriginalUserKinkId",
                filter: "\"OriginalUserKinkId\" IS NOT NULL");

            migrationBuilder.AddForeignKey(
                name: "FK_UserKinkAcceptedTerms_UserKinks_UserKinkId",
                schema: "kink_consent",
                table: "UserKinkAcceptedTerms",
                column: "UserKinkId",
                principalSchema: "kink_consent",
                principalTable: "UserKinks",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_UserKinkAcceptedTerms_UserKinks_UserKinkId",
                schema: "kink_consent",
                table: "UserKinkAcceptedTerms");

            migrationBuilder.DropIndex(
                name: "IX_UserKinkAcceptedTerms_LoginSnapshot",
                schema: "kink_consent",
                table: "UserKinkAcceptedTerms");

            migrationBuilder.DropIndex(
                name: "IX_UserKinkAcceptedTerms_OriginalUserKinkId",
                schema: "kink_consent",
                table: "UserKinkAcceptedTerms");

            // TermsDocumentVersions volta vazia: os dados eram só cópia dos TermsSnapshots embutidos no assembly.
            migrationBuilder.CreateTable(
                name: "TermsDocumentVersions",
                schema: "kink_consent",
                columns: table => new
                {
                    Id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    CompressionAlgorithm = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    ConsentType = table.Column<short>(type: "smallint", nullable: false),
                    ConsentVersion = table.Column<short>(type: "smallint", nullable: false),
                    ContentCompressed = table.Column<byte[]>(type: "bytea", nullable: false),
                    ContentLength = table.Column<int>(type: "integer", nullable: false),
                    ContentSha256 = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                    Language = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    PublishedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_TermsDocumentVersions", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "UserKinkAcceptedTermArchives",
                schema: "kink_consent",
                columns: table => new
                {
                    Id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    AcceptedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    AcceptedIp = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: true),
                    AccountDeletedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    ArchiveReason = table.Column<short>(type: "smallint", nullable: false),
                    ArchivedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    ConsentType = table.Column<short>(type: "smallint", nullable: false),
                    ConsentVersion = table.Column<short>(type: "smallint", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                    LoginSnapshot = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    OriginalAcceptedTermId = table.Column<long>(type: "bigint", nullable: false),
                    OriginalUserKinkId = table.Column<long>(type: "bigint", nullable: false),
                    Source = table.Column<short>(type: "smallint", nullable: false),
                    TermsContentSha256 = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: true),
                    TermsLanguage = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: true),
                    TermsPublishedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_UserKinkAcceptedTermArchives", x => x.Id);
                });

            // Devolve os arquivados à tabela antiga (OriginalAcceptedTermId = Id da própria linha), confere as quantidades e só então
            // apaga os arquivados da tabela de aceites. O conteúdo comprimido (coluna nova) não existe no desenho antigo e é descartado.
            // Linha solta sem motivo (UserKinkId nulo e ArchiveReason nulo) não tem destino: a reversão falha em vez de perdê-la.
            migrationBuilder.Sql(@"
DO $$
DECLARE
    archived_count bigint;
    copied_count bigint;
    orphan_count bigint;
BEGIN
    SELECT COUNT(*) INTO archived_count FROM kink_consent.""UserKinkAcceptedTerms""
        WHERE ""UserKinkId"" IS NULL AND ""ArchiveReason"" IS NOT NULL AND ""OriginalUserKinkId"" IS NOT NULL;
    SELECT COUNT(*) INTO orphan_count FROM kink_consent.""UserKinkAcceptedTerms""
        WHERE ""UserKinkId"" IS NULL
          AND NOT (""ArchiveReason"" IS NOT NULL AND ""OriginalUserKinkId"" IS NOT NULL);
    IF orphan_count > 0 THEN
        RAISE EXCEPTION 'UnifyTermsAcceptanceTables (down): % rows without UserKinkId and without archive data cannot be restored.', orphan_count;
    END IF;

    INSERT INTO kink_consent.""UserKinkAcceptedTermArchives""
        (""OriginalUserKinkId"", ""OriginalAcceptedTermId"", ""ConsentType"", ""ConsentVersion"", ""AcceptedAtUtc"", ""AcceptedIp"", ""Source"",
         ""LoginSnapshot"", ""TermsPublishedAtUtc"", ""TermsLanguage"", ""TermsContentSha256"", ""ArchiveReason"", ""ArchivedAtUtc"",
         ""AccountDeletedAtUtc"", ""CreatedAt"", ""UpdatedAt"", ""IsActive"")
    SELECT ""OriginalUserKinkId"", ""Id"", ""ConsentType"", ""ConsentVersion"", ""AcceptedAtUtc"", ""AcceptedIp"", ""Source"",
           ""LoginSnapshot"", ""TermsPublishedAtUtc"", ""TermsLanguage"", ""TermsContentSha256"", ""ArchiveReason"", ""ArchivedAtUtc"",
           ""AccountDeletedAtUtc"", ""CreatedAt"", ""UpdatedAt"", ""IsActive""
    FROM kink_consent.""UserKinkAcceptedTerms""
    WHERE ""UserKinkId"" IS NULL AND ""ArchiveReason"" IS NOT NULL AND ""OriginalUserKinkId"" IS NOT NULL
    ORDER BY ""Id"";

    SELECT COUNT(*) INTO copied_count FROM kink_consent.""UserKinkAcceptedTermArchives"";
    IF copied_count <> archived_count THEN
        RAISE EXCEPTION 'UnifyTermsAcceptanceTables (down): % archived rows found but % restored.', archived_count, copied_count;
    END IF;

    DELETE FROM kink_consent.""UserKinkAcceptedTerms"" WHERE ""UserKinkId"" IS NULL;
END $$;");

            migrationBuilder.DropColumn(
                name: "AcceptedContentCompressed",
                schema: "kink_consent",
                table: "UserKinkAcceptedTerms");

            migrationBuilder.DropColumn(
                name: "AcceptedContentCompression",
                schema: "kink_consent",
                table: "UserKinkAcceptedTerms");

            migrationBuilder.DropColumn(
                name: "AccountDeletedAtUtc",
                schema: "kink_consent",
                table: "UserKinkAcceptedTerms");

            migrationBuilder.DropColumn(
                name: "ArchiveReason",
                schema: "kink_consent",
                table: "UserKinkAcceptedTerms");

            migrationBuilder.DropColumn(
                name: "ArchivedAtUtc",
                schema: "kink_consent",
                table: "UserKinkAcceptedTerms");

            migrationBuilder.DropColumn(
                name: "OriginalUserKinkId",
                schema: "kink_consent",
                table: "UserKinkAcceptedTerms");

            migrationBuilder.AlterColumn<long>(
                name: "UserKinkId",
                schema: "kink_consent",
                table: "UserKinkAcceptedTerms",
                type: "bigint",
                nullable: false,
                defaultValue: 0L,
                oldClrType: typeof(long),
                oldType: "bigint",
                oldNullable: true);

            migrationBuilder.CreateIndex(
                name: "UX_TermsDocumentVersions_Type_Version_Language",
                schema: "kink_consent",
                table: "TermsDocumentVersions",
                columns: new[] { "ConsentType", "ConsentVersion", "Language" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_UserKinkAcceptedTermArchives_LoginSnapshot",
                schema: "kink_consent",
                table: "UserKinkAcceptedTermArchives",
                column: "LoginSnapshot");

            migrationBuilder.CreateIndex(
                name: "IX_UserKinkAcceptedTermArchives_OriginalUserKinkId",
                schema: "kink_consent",
                table: "UserKinkAcceptedTermArchives",
                column: "OriginalUserKinkId");

            migrationBuilder.CreateIndex(
                name: "UX_UserKinkAcceptedTermArchives_Account_Version_AcceptedAt",
                schema: "kink_consent",
                table: "UserKinkAcceptedTermArchives",
                columns: new[] { "OriginalUserKinkId", "ConsentVersion", "AcceptedAtUtc" },
                unique: true);

            migrationBuilder.AddForeignKey(
                name: "FK_UserKinkAcceptedTerms_UserKinks_UserKinkId",
                schema: "kink_consent",
                table: "UserKinkAcceptedTerms",
                column: "UserKinkId",
                principalSchema: "kink_consent",
                principalTable: "UserKinks",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }
    }
}
