using SmartCoreHub.Core.SDK.Infrastructure.Data.Configurations;

namespace KinkConsentManager.Core.Infrastructure.Data.Configurations.Routines;

/// <summary>
/// Contrato de Adapter desacoplado responsável por gerar os comandos DDL idempotentes
/// de proteção contra injeção/adulteração na tabela de histórico de migrações do EF Core.
/// Projetado para futura promoção direta ao <c>SmartCoreHub.Core.SDK</c>.
/// </summary>
[Obsolete("Já existe no SmartCoreHub.Core.SDK publicado: use SmartCoreHub.Core.SDK.Infrastructure.Data.Configurations.Routines.IMigrationHistoryProtectionAdapter. Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK001")]
public interface IMigrationHistoryProtectionAdapter
{
    /// <summary>
    /// Gera os comandos DDL idempotentes para instalar a proteção no provedor informado.
    /// </summary>
    /// <param name="provider">Provedor relacional alvo.</param>
    /// <param name="options">Opções de schema e tabela de histórico.</param>
    /// <returns>Lista ordenada de instruções SQL para aplicação.</returns>
    IReadOnlyList<string> BuildUpStatements(
        DatabaseProviderType provider,
        MigrationHistoryProtectionOptions options);

    /// <summary>
    /// Gera os comandos DDL idempotentes para remover a proteção no provedor informado.
    /// </summary>
    /// <param name="provider">Provedor relacional alvo.</param>
    /// <param name="options">Opções de schema e tabela de histórico.</param>
    /// <returns>Lista ordenada de instruções SQL para remoção.</returns>
    IReadOnlyList<string> BuildDownStatements(
        DatabaseProviderType provider,
        MigrationHistoryProtectionOptions options);
}
