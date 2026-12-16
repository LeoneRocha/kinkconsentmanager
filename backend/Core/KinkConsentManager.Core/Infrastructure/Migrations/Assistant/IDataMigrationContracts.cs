namespace KinkConsentManager.Core.Infrastructure.Migrations.Assistant;

/// <summary>Prepara e valida chaves necessárias antes dos steps de migração.</summary>
[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (C.4 assistente de migração de dados; destino sugerido: SmartCoreHub.Core.SDK.Infrastructure.Data.Migrations.Assistant). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
public interface IDataMigrationKeyBootstrap
{
    /// <summary>Valida (ou prepara em Development quando autorizado) as chaves criptográficas necessárias.</summary>
    Task<KeyBootstrapResult> EnsureReadyAsync(DataMigrationContext context, CancellationToken cancellationToken);
}

/// <summary>Step isolado e idempotente de migração/backfill de dados em lote.</summary>
[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (C.4 assistente de migração de dados; destino sugerido: SmartCoreHub.Core.SDK.Infrastructure.Data.Migrations.Assistant). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
public interface IDataMigrationStep
{
    /// <summary>Nome único do step (usado em <see cref="DependsOn"/> e logs).</summary>
    string Name { get; }

    /// <summary>Ordem preferencial de execução quando dependências já foram satisfeitas.</summary>
    int Order { get; }

    /// <summary>Nomes de outros steps que precisam executar antes deste.</summary>
    IReadOnlyCollection<string> DependsOn { get; }

    /// <summary>Executa a migração em lotes respeitando <see cref="DataMigrationContext.IsDryRun"/>.</summary>
    Task<DataMigrationStepResult> ExecuteAsync(DataMigrationContext context, CancellationToken cancellationToken);
}

/// <summary>Validador pós-migração isolado que atesta integridade e prontidão para expurgo.</summary>
[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (C.4 assistente de migração de dados; destino sugerido: SmartCoreHub.Core.SDK.Infrastructure.Data.Migrations.Assistant). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
public interface IDataMigrationValidator
{
    /// <summary>Nome único do validador.</summary>
    string Name { get; }

    /// <summary>Ordem de execução da validação.</summary>
    int Order { get; }

    /// <summary>Quando true, falha ou pendência bloqueia <see cref="DataMigrationReport.ReadyForPurge"/>.</summary>
    bool RequiredForPurge { get; }

    /// <summary>Verifica contagens e integridade dos dados migrados.</summary>
    Task<DataMigrationValidationResult> ValidateAsync(DataMigrationContext context, CancellationToken cancellationToken);
}

/// <summary>Provedor de lock distribuído para impedir execuções simultâneas entre instâncias.</summary>
[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (C.4 assistente de migração de dados; destino sugerido: SmartCoreHub.Core.SDK.Infrastructure.Data.Migrations.Assistant). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
public interface IDataMigrationLockProvider
{
    /// <summary>Tenta adquirir o lock. Retorna <c>null</c> se já estiver ocupado por outra instância.</summary>
    Task<IAsyncDisposable?> TryAcquireAsync(
        long lockKey,
        TimeSpan timeout,
        CancellationToken cancellationToken);
}

/// <summary>Orquestrador reutilizável de preparação de chaves, migração em steps e validação pós-migração.</summary>
[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (C.4 assistente de migração de dados; destino sugerido: SmartCoreHub.Core.SDK.Infrastructure.Data.Migrations.Assistant). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
public interface IDataMigrationAssistant
{
    /// <summary>Executa o pipeline no modo especificado e retorna o relatório consolidado.</summary>
    Task<DataMigrationReport> RunAsync(DataMigrationRunModeType mode, CancellationToken cancellationToken = default);
}
