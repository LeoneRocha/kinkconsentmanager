using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;

namespace KinkConsentManager.Core.Infrastructure.Migrations.Assistant;

/// <summary>
/// Orquestrador reutilizável da Onda 10: adquire lock distribuído, valida/prepara chaves via
/// <see cref="IDataMigrationKeyBootstrap"/>, ordena <see cref="IDataMigrationStep"/> respeitando dependências
/// (<see cref="IDataMigrationStep.DependsOn"/> e <see cref="IDataMigrationStep.Order"/>) e executa todos os
/// <see cref="IDataMigrationValidator"/> registrados emitindo <see cref="DataMigrationReport"/>.
/// Nunca registra segredos ou conteúdo sensível nos logs.
/// </summary>
[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (C.4 assistente de migração de dados; destino sugerido: SmartCoreHub.Core.SDK.Infrastructure.Data.Migrations.Assistant). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
public sealed class DataMigrationAssistant : IDataMigrationAssistant
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly IDataMigrationLockProvider _lockProvider;
    private readonly DataMigrationOptions _options;
    private readonly IAppLogger _logger;

    /// <summary>Inicializa uma nova instância de <see cref="DataMigrationAssistant"/>.</summary>
    public DataMigrationAssistant(
        IServiceScopeFactory scopeFactory,
        IDataMigrationLockProvider lockProvider,
        IOptions<DataMigrationOptions> options,
        IAppLogger logger)
    {
        _scopeFactory = scopeFactory ?? throw new ArgumentNullException(nameof(scopeFactory));
        _lockProvider = lockProvider ?? throw new ArgumentNullException(nameof(lockProvider));
        ArgumentNullException.ThrowIfNull(options);
        _options = options.Value ?? new DataMigrationOptions();
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    /// <inheritdoc />
    public async Task<DataMigrationReport> RunAsync(
        DataMigrationRunModeType mode,
        CancellationToken cancellationToken = default)
    {
        var startedAt = DateTime.UtcNow;
        var lockTimeout = TimeSpan.FromSeconds(Math.Clamp(_options.LockTimeoutSeconds, 1, 300));
        await using var lockHandle = await _lockProvider.TryAcquireAsync(
            _options.AdvisoryLockKey,
            lockTimeout,
            cancellationToken);

        if (lockHandle is null)
        {
            _logger.LogWarning("DataMigrationAssistant skipped run ({Mode}): advisory lock busy.", mode);
            return new DataMigrationReport(
                mode,
                LockAcquired: false,
                startedAt,
                DateTime.UtcNow,
                BootstrapResult: null,
                StepResults: Array.Empty<DataMigrationStepResult>(),
                ValidationResults: Array.Empty<DataMigrationValidationResult>());
        }

        await using var scope = _scopeFactory.CreateAsyncScope();
        var context = new DataMigrationContext(
            scope.ServiceProvider,
            mode,
            _options.BatchSize,
            _options.MaxBatchesPerRun);

        KeyBootstrapResult? bootstrapResult = null;
        if (mode != DataMigrationRunModeType.ValidateOnly)
        {
            var bootstrap = scope.ServiceProvider.GetService<IDataMigrationKeyBootstrap>();
            if (bootstrap is not null)
            {
                bootstrapResult = await bootstrap.EnsureReadyAsync(context, cancellationToken);
                _logger.LogInfo(
                    "DataMigration key bootstrap completed (Success={Success}, Summary={Summary}).",
                    bootstrapResult.Success,
                    bootstrapResult.Summary);
                if (!bootstrapResult.Success)
                {
                    return new DataMigrationReport(
                        mode,
                        LockAcquired: true,
                        startedAt,
                        DateTime.UtcNow,
                        bootstrapResult,
                        Array.Empty<DataMigrationStepResult>(),
                        Array.Empty<DataMigrationValidationResult>());
                }
            }
        }

        var stepResults = new List<DataMigrationStepResult>();
        if (mode is DataMigrationRunModeType.DryRun
            or DataMigrationRunModeType.MigrateOnly
            or DataMigrationRunModeType.MigrateAndValidate)
        {
            var orderedSteps = SortSteps(scope.ServiceProvider.GetServices<IDataMigrationStep>());
            foreach (var step in orderedSteps)
            {
                DataMigrationStepResult stepResult;
                try
                {
                    stepResult = await step.ExecuteAsync(context, cancellationToken);
                }
                catch (OperationCanceledException)
                {
                    throw;
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "DataMigration step {StepName} threw an unexpected exception.", step.Name);
                    stepResult = new DataMigrationStepResult(step.Name, false, 0, 0, 1, ex.Message);
                }

                stepResults.Add(stepResult);
                _logger.LogInfo(
                    "DataMigration step {StepName} completed: Success={Success}, Scanned={Scanned}, Migrated={Migrated}, Failed={Failed}.",
                    stepResult.StepName,
                    stepResult.Success,
                    stepResult.ScannedCount,
                    stepResult.MigratedCount,
                    stepResult.FailedCount);

                if (!stepResult.Success && !_options.ContinueOnStepFailure)
                {
                    break;
                }
            }
        }

        var validationResults = new List<DataMigrationValidationResult>();
        if (mode is DataMigrationRunModeType.MigrateAndValidate or DataMigrationRunModeType.ValidateOnly)
        {
            var validators = scope.ServiceProvider.GetServices<IDataMigrationValidator>()
                .OrderBy(v => v.Order)
                .ThenBy(v => v.Name, StringComparer.Ordinal);

            foreach (var validator in validators)
            {
                DataMigrationValidationResult validationResult;
                try
                {
                    validationResult = await validator.ValidateAsync(context, cancellationToken);
                }
                catch (OperationCanceledException)
                {
                    throw;
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "DataMigration validator {ValidatorName} failed.", validator.Name);
                    validationResult = new DataMigrationValidationResult(
                        validator.Name,
                        IsValid: false,
                        validator.RequiredForPurge,
                        0,
                        0,
                        0,
                        1,
                        ex.Message);
                }

                validationResults.Add(validationResult);
                _logger.LogInfo(
                    "DataMigration validator {ValidatorName}: Valid={IsValid}, Total={Total}, Migrated={Migrated}, Pending={Pending}, Failed={Failed}.",
                    validationResult.ValidatorName,
                    validationResult.IsValid,
                    validationResult.TotalCount,
                    validationResult.MigratedCount,
                    validationResult.PendingCount,
                    validationResult.FailedCount);
            }
        }

        var report = new DataMigrationReport(
            mode,
            LockAcquired: true,
            startedAt,
            DateTime.UtcNow,
            bootstrapResult,
            stepResults,
            validationResults);

        _logger.LogInfo(
            "DataMigrationAssistant finished ({Mode}): ReadyForPurge={ReadyForPurge}.",
            mode,
            report.ReadyForPurge);

        return report;
    }

    internal static IReadOnlyList<IDataMigrationStep> SortSteps(IEnumerable<IDataMigrationStep> steps)
    {
        var remaining = steps.OrderBy(s => s.Order).ThenBy(s => s.Name, StringComparer.Ordinal).ToList();
        var sorted = new List<IDataMigrationStep>(remaining.Count);
        var added = new HashSet<string>(StringComparer.Ordinal);

        while (remaining.Count > 0)
        {
            var next = remaining.FirstOrDefault(s =>
                s.DependsOn.All(dep => added.Contains(dep)));

            if (next is null)
            {
                // Se houver dependência ausente ou ciclo, preserva ordem determinística restante sem travar.
                sorted.AddRange(remaining);
                break;
            }

            sorted.Add(next);
            added.Add(next.Name);
            remaining.Remove(next);
        }

        return sorted;
    }
}
