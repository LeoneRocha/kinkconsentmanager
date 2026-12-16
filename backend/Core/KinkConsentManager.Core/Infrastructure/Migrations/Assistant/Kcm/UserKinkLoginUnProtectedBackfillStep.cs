using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Infrastructure.Data.Migrations.Assistant;

namespace KinkConsentManager.Core.Infrastructure.Migrations.Assistant.Kcm;

/// <summary>
/// Step reverso idempotente que descriptografa <c>UserKinks.LoginProtected</c> e preenche a coluna visual
/// <c>UserKinks.LoginUnProtected</c> em lotes quando ainda estiver nula ou vazia.
/// </summary>
public sealed class UserKinkLoginUnProtectedBackfillStep : IDataMigrationStep
{
    private const int MaxLoginLength = 50;

    private readonly KinkConsentManagerDbContext _dbContext;
    private readonly IUserIdentityProtectionService _identityProtection;
    private readonly IAppLogger _logger;

    /// <summary>Inicializa uma nova instância de <see cref="UserKinkLoginUnProtectedBackfillStep"/>.</summary>
    public UserKinkLoginUnProtectedBackfillStep(
        KinkConsentManagerDbContext dbContext,
        IUserIdentityProtectionService identityProtection,
        IAppLogger logger)
    {
        _dbContext = dbContext ?? throw new ArgumentNullException(nameof(dbContext));
        _identityProtection = identityProtection ?? throw new ArgumentNullException(nameof(identityProtection));
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    /// <inheritdoc />
    public string Name => "UserKink.LoginUnProtectedBackfill";

    /// <inheritdoc />
    public int Order => 10;

    /// <inheritdoc />
    public IReadOnlyCollection<string> DependsOn => Array.Empty<string>();

    /// <inheritdoc />
    public async Task<DataMigrationStepResult> ExecuteAsync(
        DataMigrationContext context,
        CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(context);

        var scanned = 0;
        var migrated = 0;
        var failed = 0;
        long lastId = 0;

        for (var batchIndex = 0; batchIndex < context.MaxBatchesPerRun; batchIndex++)
        {
            var batch = await _dbContext.UserKinks
                .Where(u =>
                    u.Id > lastId
                    && u.LoginProtected != null
                    && (u.LoginUnProtected == null || u.LoginUnProtected == string.Empty)
                    && u.PayloadId != Guid.Empty)
                .OrderBy(u => u.Id)
                .Take(context.BatchSize)
                .ToListAsync(cancellationToken);

            if (batch.Count == 0)
            {
                break;
            }

            var batchMigrated = 0;
            foreach (var user in batch)
            {
                scanned++;
                lastId = user.Id;

                try
                {
                    var plain = (_identityProtection.ReadLogin(user) ?? string.Empty).Trim();
                    if (string.IsNullOrEmpty(plain))
                    {
                        continue;
                    }

                    user.LoginUnProtected = plain.Length > MaxLoginLength ? plain[..MaxLoginLength] : plain;
                    migrated++;
                    batchMigrated++;
                }
                catch (Exception ex) when (ex is not OperationCanceledException)
                {
                    failed++;
                    _logger.LogWarning(
                        "Failed to decrypt LoginProtected for UserKinkId {UserKinkId} during LoginUnProtected backfill: {Reason}",
                        user.Id,
                        ex.Message);
                }
            }

            if (!context.IsDryRun && batchMigrated > 0)
            {
                await _dbContext.SaveChangesAsync(cancellationToken);
            }

            _dbContext.ChangeTracker.Clear();

            if (batch.Count < context.BatchSize)
            {
                break;
            }
        }

        return new DataMigrationStepResult(Name, failed == 0, scanned, migrated, failed);
    }
}
