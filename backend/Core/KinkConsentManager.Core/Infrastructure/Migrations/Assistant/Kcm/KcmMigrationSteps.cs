using System.Text;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Models;
using KinkConsentManager.Core.Domain.Security;
using KinkConsentManager.Core.Infrastructure.Data;
using KinkConsentManager.Core.Infrastructure.Repositories;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace KinkConsentManager.Core.Infrastructure.Migrations.Assistant.Kcm;

/// <summary>Onda 1 step: preenche <c>ProviderSubjectHash</c> em <c>UserKinkExternalLogins</c> sem alterar <c>ProviderSubject</c>.</summary>
public sealed class ExternalLoginSubjectHashMigrationStep : IDataMigrationStep
{
    /// <summary>Nome canônico do step.</summary>
    public const string StepName = "Kcm.ExternalLoginSubjectHash";

    /// <inheritdoc />
    public string Name => StepName;

    /// <inheritdoc />
    public int Order => 10;

    /// <inheritdoc />
    public IReadOnlyCollection<string> DependsOn => Array.Empty<string>();

    /// <inheritdoc />
    public async Task<DataMigrationStepResult> ExecuteAsync(
        DataMigrationContext context,
        CancellationToken cancellationToken)
    {
        var db = context.Services.GetRequiredService<KinkConsentManagerDbContext>();
        var hasher = context.Services.GetRequiredService<IIdentifierHasher>();

        var scanned = 0;
        var migrated = 0;
        var failed = 0;
        long lastId = 0;

        for (var batch = 0; batch < context.MaxBatchesPerRun; batch++)
        {
            var rows = await db.UserKinkExternalLogins
                .Where(l => l.Id > lastId && l.ProviderSubject != null && l.MigrationStatus != 1)
                .OrderBy(l => l.Id)
                .Take(context.BatchSize)
                .ToListAsync(cancellationToken);

            if (rows.Count == 0)
            {
                break;
            }

            foreach (var row in rows)
            {
                lastId = row.Id;
                scanned++;

                try
                {
                    var canonical = UserKinkExternalLoginRepository.BuildCanonicalInput(row.Provider, row.ProviderSubject!);
                    var version = hasher.CurrentVersion;
                    var hash = hasher.Compute(KeyPurposes.ExternalLogin, canonical, version);
                    if (!hasher.Verify(KeyPurposes.ExternalLogin, canonical, hash, version))
                    {
                        row.MigrationStatus = 2;
                        failed++;
                        continue;
                    }

                    if (!context.IsDryRun)
                    {
                        row.ProviderSubjectHash = hash;
                        row.ProviderSubjectHashVersion = (short)version;
                        row.MigrationStatus = 1;
                    }

                    migrated++;
                }
                catch
                {
                    if (!context.IsDryRun)
                    {
                        row.MigrationStatus = 2;
                    }

                    failed++;
                }
            }

            if (!context.IsDryRun)
            {
                await db.SaveChangesAsync(cancellationToken);
            }
        }

        return new DataMigrationStepResult(Name, failed == 0, scanned, migrated, failed);
    }
}

/// <summary>
/// Onda 2 step: cifra <c>AnswersJson</c> legado em <c>AnswersJsonProtected</c> (<c>KCM1</c>) com verificação
/// por linha antes de marcar <c>MigrationStatus = 1</c>. Não altera <c>AnswersJson</c> nem <c>Version</c>.
/// </summary>
public sealed class ChecklistReencryptionMigrationStep : IDataMigrationStep
{
    /// <summary>Nome canônico do step.</summary>
    public const string StepName = "Kcm.ChecklistReencryption";

    /// <inheritdoc />
    public string Name => StepName;

    /// <inheritdoc />
    public int Order => 20;

    /// <inheritdoc />
    public IReadOnlyCollection<string> DependsOn => [ExternalLoginSubjectHashMigrationStep.StepName];

    /// <inheritdoc />
    public async Task<DataMigrationStepResult> ExecuteAsync(
        DataMigrationContext context,
        CancellationToken cancellationToken)
    {
        var db = context.Services.GetRequiredService<KinkConsentManagerDbContext>();
        var protector = context.Services.GetRequiredService<IChecklistPayloadProtector>();

        var scanned = 0;
        var migrated = 0;
        var failed = 0;
        long lastId = 0;

        for (var batch = 0; batch < context.MaxBatchesPerRun; batch++)
        {
            var rows = await db.UserKinkCheclists
                .Where(c => c.Id > lastId && c.MigrationStatus != 1)
                .OrderBy(c => c.Id)
                .Take(context.BatchSize)
                .ToListAsync(cancellationToken);

            if (rows.Count == 0)
            {
                break;
            }

            foreach (var row in rows)
            {
                lastId = row.Id;
                scanned++;

                try
                {
                    if (row.PayloadId == Guid.Empty)
                    {
                        row.PayloadId = Guid.NewGuid();
                    }

                    var payloadContext = new PayloadContext(PayloadContext.ChecklistKind, row.PayloadId, row.UserKinkId);
                    var plainJson = protector.Unprotect(row.AnswersJson, payloadContext);
                    var envelopeJson = protector.ProtectEnvelope(plainJson, payloadContext, out var kekVersion);
                    var verifiedJson = protector.Unprotect(envelopeJson, payloadContext);

                    if (!string.Equals(plainJson, verifiedJson, StringComparison.Ordinal))
                    {
                        if (!context.IsDryRun)
                        {
                            row.MigrationStatus = 2;
                        }

                        failed++;
                        continue;
                    }

                    if (!context.IsDryRun)
                    {
                        row.AnswersJsonProtected = envelopeJson;
                        row.PayloadFormat = 1;
                        row.KekVersion = kekVersion;
                        row.MigrationStatus = 1;
                    }

                    migrated++;
                }
                catch
                {
                    if (!context.IsDryRun)
                    {
                        row.MigrationStatus = 2;
                    }

                    failed++;
                }
            }

            if (!context.IsDryRun)
            {
                await db.SaveChangesAsync(cancellationToken);
            }
        }

        return new DataMigrationStepResult(Name, failed == 0, scanned, migrated, failed);
    }
}

/// <summary>
/// Onda 3 step: cifra <c>UserKinkProfiles.Metadata</c> e <c>UserKinkChecklistShares.ProfileSnapshot</c>
/// nas colunas novas com verificação por linha, preservando o legado intacto.
/// </summary>
public sealed class ProfilePayloadReencryptionMigrationStep : IDataMigrationStep
{
    /// <summary>Nome canônico do step.</summary>
    public const string StepName = "Kcm.ProfilePayloadReencryption";

    /// <inheritdoc />
    public string Name => StepName;

    /// <inheritdoc />
    public int Order => 30;

    /// <inheritdoc />
    public IReadOnlyCollection<string> DependsOn => [ChecklistReencryptionMigrationStep.StepName];

    /// <inheritdoc />
    public async Task<DataMigrationStepResult> ExecuteAsync(
        DataMigrationContext context,
        CancellationToken cancellationToken)
    {
        var db = context.Services.GetRequiredService<KinkConsentManagerDbContext>();
        var protector = context.Services.GetRequiredService<IProfilePayloadProtector>();

        var scanned = 0;
        var migrated = 0;
        var failed = 0;
        long lastProfileId = 0;

        for (var batch = 0; batch < context.MaxBatchesPerRun; batch++)
        {
            var profiles = await db.UserKinkProfiles
                .Where(p => p.Id > lastProfileId && p.MigrationStatus != 1)
                .OrderBy(p => p.Id)
                .Take(context.BatchSize)
                .ToListAsync(cancellationToken);

            if (profiles.Count == 0)
            {
                break;
            }

            foreach (var profile in profiles)
            {
                lastProfileId = profile.Id;
                scanned++;

                try
                {
                    var expectedJson = ProfileJsonPayloadSerializer.SerializeCompactJson(profile.Metadata ?? new());
                    var protectedJson = protector.ProtectMetadata(profile.Metadata ?? new(), profile.UserKinkId, out var kekVersion);
                    var roundTrip = protector.UnprotectMetadata(protectedJson, profile.UserKinkId);
                    var roundTripJson = ProfileJsonPayloadSerializer.SerializeCompactJson(roundTrip);

                    if (!string.Equals(expectedJson, roundTripJson, StringComparison.Ordinal))
                    {
                        if (!context.IsDryRun)
                        {
                            profile.MigrationStatus = 2;
                        }

                        failed++;
                        continue;
                    }

                    if (!context.IsDryRun)
                    {
                        profile.MetadataProtected = protectedJson;
                        profile.PayloadFormat = 1;
                        profile.KekVersion = kekVersion;
                        profile.MigrationStatus = 1;
                    }

                    migrated++;
                }
                catch
                {
                    if (!context.IsDryRun)
                    {
                        profile.MigrationStatus = 2;
                    }

                    failed++;
                }
            }

            if (!context.IsDryRun)
            {
                await db.SaveChangesAsync(cancellationToken);
            }
        }

        long lastShareId = 0;
        for (var batch = 0; batch < context.MaxBatchesPerRun; batch++)
        {
            var shares = await db.UserKinkChecklistShares
                .Where(s => s.Id > lastShareId && s.ProfileSnapshot != null && s.ProfileSnapshotMigrationStatus != 1)
                .OrderBy(s => s.Id)
                .Take(context.BatchSize)
                .ToListAsync(cancellationToken);

            if (shares.Count == 0)
            {
                break;
            }

            foreach (var share in shares)
            {
                lastShareId = share.Id;
                scanned++;

                try
                {
                    if (share.PayloadId == Guid.Empty)
                    {
                        share.PayloadId = Guid.NewGuid();
                    }

                    var snapshot = share.ProfileSnapshot!;
                    var expectedJson = ProfileJsonPayloadSerializer.SerializeCompactJson(snapshot);
                    var protectedJson = protector.ProtectSnapshot(snapshot, share.PayloadId, share.UserKinkId, out var kekVersion);
                    var roundTrip = protector.UnprotectSnapshot(protectedJson, share.PayloadId, share.UserKinkId);
                    var roundTripJson = roundTrip is null ? null : ProfileJsonPayloadSerializer.SerializeCompactJson(roundTrip);

                    if (!string.Equals(expectedJson, roundTripJson, StringComparison.Ordinal))
                    {
                        if (!context.IsDryRun)
                        {
                            share.ProfileSnapshotMigrationStatus = 2;
                        }

                        failed++;
                        continue;
                    }

                    if (!context.IsDryRun)
                    {
                        share.ProfileSnapshotProtected = protectedJson;
                        share.ProfileSnapshotFormat = 1;
                        share.ProfileSnapshotKekVersion = kekVersion;
                        share.ProfileSnapshotMigrationStatus = 1;
                    }

                    migrated++;
                }
                catch
                {
                    if (!context.IsDryRun)
                    {
                        share.ProfileSnapshotMigrationStatus = 2;
                    }

                    failed++;
                }
            }

            if (!context.IsDryRun)
            {
                await db.SaveChangesAsync(cancellationToken);
            }
        }

        return new DataMigrationStepResult(Name, failed == 0, scanned, migrated, failed);
    }
}

/// <summary>
/// Onda 4 step: preenche <c>LoginProtected</c> + <c>LoginBlindIndex</c> em <c>UserKinks</c> e
/// <c>DisplayNameProtected</c> em <c>UserKinkProfiles</c>, verificando por linha antes de marcar status = 1.
/// </summary>
public sealed class AccountProtectionMigrationStep : IDataMigrationStep
{
    /// <summary>Nome canônico do step.</summary>
    public const string StepName = "Kcm.AccountProtection";

    /// <inheritdoc />
    public string Name => StepName;

    /// <inheritdoc />
    public int Order => 40;

    /// <inheritdoc />
    public IReadOnlyCollection<string> DependsOn => [ProfilePayloadReencryptionMigrationStep.StepName];

    /// <inheritdoc />
    public async Task<DataMigrationStepResult> ExecuteAsync(
        DataMigrationContext context,
        CancellationToken cancellationToken)
    {
        var db = context.Services.GetRequiredService<KinkConsentManagerDbContext>();
        var hasher = context.Services.GetRequiredService<IIdentifierHasher>();
        var protector = context.Services.GetRequiredService<IProfilePayloadProtector>();

        var scanned = 0;
        var migrated = 0;
        var failed = 0;
        long lastUserId = 0;

        for (var batch = 0; batch < context.MaxBatchesPerRun; batch++)
        {
            var users = await db.UserKinks
                .Where(u => u.Id > lastUserId && u.LoginMigrationStatus != 1)
                .OrderBy(u => u.Id)
                .Take(context.BatchSize)
                .ToListAsync(cancellationToken);

            if (users.Count == 0)
            {
                break;
            }

            foreach (var user in users)
            {
                lastUserId = user.Id;
                scanned++;

                try
                {
                    if (user.PayloadId == Guid.Empty)
                    {
                        user.PayloadId = Guid.NewGuid();
                    }

                    var pepperVersion = hasher.CurrentVersion;
                    var blindIndex = hasher.Compute(KeyPurposes.Login, user.NormalizedLogin, pepperVersion);
                    var payloadCtx = new PayloadContext(PayloadContext.LoginKind, user.PayloadId, 0);
                    var protectedLogin = protector.ProtectText(user.Login, payloadCtx, out var kekVersion);
                    var verifiedLogin = protector.UnprotectText(protectedLogin, payloadCtx);

                    if (!string.Equals(user.Login, verifiedLogin, StringComparison.Ordinal)
                        || !hasher.Verify(KeyPurposes.Login, user.NormalizedLogin, blindIndex, pepperVersion))
                    {
                        if (!context.IsDryRun)
                        {
                            user.LoginMigrationStatus = 2;
                        }

                        failed++;
                        continue;
                    }

                    if (!context.IsDryRun)
                    {
                        user.LoginBlindIndex = blindIndex;
                        user.LoginBlindIndexVersion = (short)pepperVersion;
                        user.LoginProtected = protectedLogin;
                        user.ProtectionFormat = 1;
                        user.KekVersion = kekVersion;
                        user.LoginMigrationStatus = 1;
                    }

                    migrated++;
                }
                catch
                {
                    if (!context.IsDryRun)
                    {
                        user.LoginMigrationStatus = 2;
                    }

                    failed++;
                }
            }

            if (!context.IsDryRun)
            {
                await db.SaveChangesAsync(cancellationToken);
            }
        }

        long lastProfileId = 0;
        for (var batch = 0; batch < context.MaxBatchesPerRun; batch++)
        {
            var profiles = await db.UserKinkProfiles
                .Include(p => p.UserKink)
                .Where(p => p.Id > lastProfileId && p.DisplayNameMigrationStatus != 1)
                .OrderBy(p => p.Id)
                .Take(context.BatchSize)
                .ToListAsync(cancellationToken);

            if (profiles.Count == 0)
            {
                break;
            }

            foreach (var profile in profiles)
            {
                lastProfileId = profile.Id;
                scanned++;

                try
                {
                    var payloadId = profile.UserKink?.PayloadId ?? Guid.Empty;
                    if (payloadId == Guid.Empty)
                    {
                        failed++;
                        continue;
                    }

                    var ctx = new PayloadContext(PayloadContext.DisplayNameKind, payloadId, profile.UserKinkId);
                    var protectedName = protector.ProtectText(profile.DisplayName, ctx, out var kekVersion);
                    var verifiedName = protector.UnprotectText(protectedName, ctx);

                    if (!string.Equals(profile.DisplayName, verifiedName, StringComparison.Ordinal))
                    {
                        if (!context.IsDryRun)
                        {
                            profile.DisplayNameMigrationStatus = 2;
                        }

                        failed++;
                        continue;
                    }

                    if (!context.IsDryRun)
                    {
                        profile.DisplayNameProtected = protectedName;
                        profile.KekVersion ??= kekVersion;
                        profile.DisplayNameMigrationStatus = 1;
                    }

                    migrated++;
                }
                catch
                {
                    if (!context.IsDryRun)
                    {
                        profile.DisplayNameMigrationStatus = 2;
                    }

                    failed++;
                }
            }

            if (!context.IsDryRun)
            {
                await db.SaveChangesAsync(cancellationToken);
            }
        }

        return new DataMigrationStepResult(Name, failed == 0, scanned, migrated, failed);
    }
}
