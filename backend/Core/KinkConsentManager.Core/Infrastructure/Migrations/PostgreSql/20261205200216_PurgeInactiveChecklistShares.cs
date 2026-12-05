using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace KinkConsentManager.Core.Infrastructure.Migrations.PostgreSql
{
    /// <inheritdoc />
    public partial class PurgeInactiveChecklistShares : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Soft-revoked shares are no longer kept: desativar/excluir e replace do free removem a linha.
            migrationBuilder.Sql(
                """
                DELETE FROM kink_consent."UserKinkChecklistShares"
                WHERE "IsActive" = FALSE
                   OR "RevokedAtUtc" IS NOT NULL;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // Irreversível: registros soft-revogados já foram removidos.
        }
    }
}
