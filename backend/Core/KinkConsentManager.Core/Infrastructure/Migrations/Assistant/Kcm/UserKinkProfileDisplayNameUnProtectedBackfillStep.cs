using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Security;
using KinkConsentManager.Core.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Domain.Security.Protection;
using SmartCoreHub.Core.SDK.Infrastructure.Data.Migrations.Assistant;

namespace KinkConsentManager.Core.Infrastructure.Migrations.Assistant.Kcm;

/// <summary>
/// Step reverso idempotente que descriptografa <c>UserKinkProfiles.DisplayNameProtected</c> e preenche a coluna visual
/// <c>UserKinkProfiles.DisplayNameUnProtected</c> em lotes quando ainda estiver nula ou vazia.
/// </summary>
public sealed class UserKinkProfileDisplayNameUnProtectedBackfillStep : IDataMigrationStep
{
    private const int MaxDisplayNameLength = 80;

    private readonly KinkConsentManagerDbContext _dbContext;
    private readonly IProfilePayloadProtector _profileProtector;
    private readonly IAppLogger _logger;

    /// <summary>Inicializa uma nova instância de <see cref="UserKinkProfileDisplayNameUnProtectedBackfillStep"/>.</summary>
    public UserKinkProfileDisplayNameUnProtectedBackfillStep(
        KinkConsentManagerDbContext dbContext,
        IProfilePayloadProtector profileProtector,
        IAppLogger logger)
    {
        _dbContext = dbContext ?? throw new ArgumentNullException(nameof(dbContext));
        _profileProtector = profileProtector ?? throw new ArgumentNullException(nameof(profileProtector));
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    /// <inheritdoc />
    public string Name => "UserKinkProfile.DisplayNameUnProtectedBackfill";

    /// <inheritdoc />
    public int Order => 20;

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
            var batch = await _dbContext.UserKinkProfiles
                .Include(p => p.UserKink)
                .Where(p =>
                    p.Id > lastId
                    && p.DisplayNameProtected != null
                    && (p.DisplayNameUnProtected == null || p.DisplayNameUnProtected == string.Empty)
                    && p.UserKink.PayloadId != Guid.Empty)
                .OrderBy(p => p.Id)
                .Take(context.BatchSize)
                .ToListAsync(cancellationToken);

            if (batch.Count == 0)
            {
                break;
            }

            var batchMigrated = 0;
            foreach (var profile in batch)
            {
                scanned++;
                lastId = profile.Id;

                try
                {
                    var payloadContext = EnvelopeAadContext.Create(
                        KcmCryptoConventions.DisplayNameKind,
                        profile.UserKink.PayloadId,
                        profile.UserKinkId);
                    var plain = (_profileProtector.UnprotectText(profile.DisplayNameProtected!, payloadContext) ?? string.Empty).Trim();
                    if (string.IsNullOrEmpty(plain))
                    {
                        continue;
                    }

                    profile.DisplayNameUnProtected = plain.Length > MaxDisplayNameLength ? plain[..MaxDisplayNameLength] : plain;
                    migrated++;
                    batchMigrated++;
                }
                catch (Exception ex) when (ex is not OperationCanceledException)
                {
                    failed++;
                    _logger.LogWarning(
                        "Failed to decrypt DisplayNameProtected for ProfileId {ProfileId} (UserKinkId {UserKinkId}) during DisplayNameUnProtected backfill: {Reason}",
                        profile.Id,
                        profile.UserKinkId,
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
