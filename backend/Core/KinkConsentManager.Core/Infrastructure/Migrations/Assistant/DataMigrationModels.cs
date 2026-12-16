namespace KinkConsentManager.Core.Infrastructure.Migrations.Assistant;

/// <summary>Contexto compartilhado entre bootstrap, steps e validadores durante uma execução.</summary>
[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (C.4 assistente de migração de dados; destino sugerido: SmartCoreHub.Core.SDK.Infrastructure.Data.Migrations.Assistant). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
public sealed class DataMigrationContext
{
    /// <summary>Inicializa o contexto da execução atual.</summary>
    public DataMigrationContext(
        IServiceProvider services,
        DataMigrationRunModeType mode,
        int batchSize,
        int maxBatchesPerRun)
    {
        Services = services ?? throw new ArgumentNullException(nameof(services));
        Mode = mode;
        BatchSize = Math.Clamp(batchSize, 1, 5000);
        MaxBatchesPerRun = Math.Clamp(maxBatchesPerRun, 1, 10000);
    }

    /// <summary>Provedor de serviços escopado para resolver DbContext e protetores.</summary>
    public IServiceProvider Services { get; }

    /// <summary>Modo efetivo da execução.</summary>
    public DataMigrationRunModeType Mode { get; }

    /// <summary>Indica se a execução está em simulação (<see cref="DataMigrationRunModeType.DryRun"/>).</summary>
    public bool IsDryRun => Mode == DataMigrationRunModeType.DryRun;

    /// <summary>Tamanho de lote efetivo.</summary>
    public int BatchSize { get; }

    /// <summary>Número máximo de lotes por step.</summary>
    public int MaxBatchesPerRun { get; }
}

/// <summary>Resultado da etapa de preparação/validação de chaves.</summary>
[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (C.4 assistente de migração de dados; destino sugerido: SmartCoreHub.Core.SDK.Infrastructure.Data.Migrations.Assistant). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
public sealed record KeyBootstrapResult(
    bool Success,
    string Summary,
    bool GeneratedInDevelopment = false);

/// <summary>Resultado de execução de um <see cref="IDataMigrationStep"/>.</summary>
[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (C.4 assistente de migração de dados; destino sugerido: SmartCoreHub.Core.SDK.Infrastructure.Data.Migrations.Assistant). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
public sealed record DataMigrationStepResult(
    string StepName,
    bool Success,
    int ScannedCount,
    int MigratedCount,
    int FailedCount,
    string? ErrorMessage = null);

/// <summary>Resultado da validação pós-migração de um <see cref="IDataMigrationValidator"/>.</summary>
[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (C.4 assistente de migração de dados; destino sugerido: SmartCoreHub.Core.SDK.Infrastructure.Data.Migrations.Assistant). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
public sealed record DataMigrationValidationResult(
    string ValidatorName,
    bool IsValid,
    bool RequiredForPurge,
    int TotalCount,
    int MigratedCount,
    int PendingCount,
    int FailedCount,
    string? Details = null);

/// <summary>Relatório consolidado do assistente de migração e prontidão para o expurgo (Onda 11).</summary>
[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (C.4 assistente de migração de dados; destino sugerido: SmartCoreHub.Core.SDK.Infrastructure.Data.Migrations.Assistant). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
public sealed record DataMigrationReport(
    DataMigrationRunModeType Mode,
    bool LockAcquired,
    DateTime StartedAtUtc,
    DateTime FinishedAtUtc,
    KeyBootstrapResult? BootstrapResult,
    IReadOnlyList<DataMigrationStepResult> StepResults,
    IReadOnlyList<DataMigrationValidationResult> ValidationResults)
{
    /// <summary>
    /// Verdadeiro somente quando o lock foi obtido, o bootstrap obteve êxito (se executado) e
    /// todos os validadores obrigatórios (<c>RequiredForPurge == true</c>) passaram sem pendências ou falhas.
    /// </summary>
    public bool ReadyForPurge =>
        LockAcquired
        && (BootstrapResult?.Success ?? true)
        && ValidationResults.Count > 0
        && ValidationResults.All(v => v.IsValid || !v.RequiredForPurge);
}
