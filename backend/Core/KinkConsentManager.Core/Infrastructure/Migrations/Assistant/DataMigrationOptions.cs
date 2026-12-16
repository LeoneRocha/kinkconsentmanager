namespace KinkConsentManager.Core.Infrastructure.Migrations.Assistant;

/// <summary>
/// Opções da seção <c>DataMigration</c> que controlam o assistente reutilizável de migração e validação.
/// Padrão seguro: desligado (<c>Enabled = false</c>) até ser explicitamente ativado em homologação/produção.
/// </summary>
[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (C.4 assistente de migração de dados; destino sugerido: SmartCoreHub.Core.SDK.Infrastructure.Data.Migrations.Assistant). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
public sealed class DataMigrationOptions
{
    /// <summary>Nome da seção de configuração.</summary>
    public const string SectionName = "DataMigration";

    /// <summary>Habilita o pipeline do assistente de migração.</summary>
    public bool Enabled { get; set; }

    /// <summary>Executa o assistente automaticamente na inicialização da aplicação.</summary>
    public bool RunOnStartup { get; set; }

    /// <summary>Modo de execução na inicialização.</summary>
    public DataMigrationRunModeType Mode { get; set; } = DataMigrationRunModeType.MigrateAndValidate;

    /// <summary>Tamanho padrão dos lotes em cada step.</summary>
    public int BatchSize { get; set; } = 200;

    /// <summary>Teto de lotes por execução de step para evitar loops infinitos.</summary>
    public int MaxBatchesPerRun { get; set; } = 100;

    /// <summary>Quando true, continua para os próximos steps mesmo se um step falhar.</summary>
    public bool ContinueOnStepFailure { get; set; }

    /// <summary>Quando true, aguarda a execução no <c>StartAsync</c> antes de liberar tráfego HTTP.</summary>
    public bool BlockStartupUntilComplete { get; set; }

    /// <summary>
    /// Permite ao bootstrap gerar chaves Pepper/KEK aleatórias apenas em <c>Development</c> quando ausentes.
    /// Sempre ignorado fora de Development.
    /// </summary>
    public bool GenerateMissingKeysInDevelopment { get; set; }

    /// <summary>Chave numérica para <c>pg_try_advisory_lock</c> no PostgreSQL.</summary>
    public long AdvisoryLockKey { get; set; } = 7_420_910_001L;

    /// <summary>Timeout em segundos ao adquirir o lock.</summary>
    public int LockTimeoutSeconds { get; set; } = 30;
}
