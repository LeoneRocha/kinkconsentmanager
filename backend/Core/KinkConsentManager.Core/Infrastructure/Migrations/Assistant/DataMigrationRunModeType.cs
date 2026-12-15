namespace KinkConsentManager.Core.Infrastructure.Migrations.Assistant;

/// <summary>Modo de execução do assistente de migração de dados.</summary>
public enum DataMigrationRunModeType
{
    /// <summary>Apenas simula e contabiliza sem gravar no banco.</summary>
    DryRun = 0,

    /// <summary>Executa o bootstrap de chaves e os steps de migração.</summary>
    MigrateOnly = 1,

    /// <summary>Executa bootstrap de chaves, steps de migração e validadores pós-migração.</summary>
    MigrateAndValidate = 2,

    /// <summary>Executa apenas os validadores pós-migração para aferir prontidão para expurgo.</summary>
    ValidateOnly = 3,
}
