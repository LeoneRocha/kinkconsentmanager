using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Models;
using KinkConsentManager.Core.Domain.Security;
using KinkConsentManager.Core.Infrastructure.Data;
using KinkConsentManager.Core.Infrastructure.Repositories;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace KinkConsentManager.Core.Infrastructure.Migrations.Assistant.Kcm;

/// <summary>Valida pré-condição 1 do expurgo: <c>UserKinkExternalLogins</c> migrados e hash válido.</summary>
public sealed class ExternalLoginMigrationValidator : IDataMigrationValidator
{
    /// <inheritdoc />
    public string Name => "Kcm.ExternalLoginValidator";

    /// <inheritdoc />
    public int Order => 10;

    /// <inheritdoc />
    public bool RequiredForPurge => true;

    /// <inheritdoc />
    public async Task<DataMigrationValidationResult> ValidateAsync(
        DataMigrationContext context,
        CancellationToken cancellationToken)
    {
        var db = context.Services.GetRequiredService<KinkConsentManagerDbContext>();
        var hasher = context.Services.GetRequiredService<IIdentifierHasher>();

        var rows = await db.UserKinkExternalLogins.AsNoTracking().ToListAsync(cancellationToken);
        var migrated = 0;
        var pending = 0;
        var failed = 0;

        foreach (var row in rows)
        {
            if (row.MigrationStatus == 2)
            {
                failed++;
                continue;
            }

            if (row.MigrationStatus != 1 || string.IsNullOrEmpty(row.ProviderSubjectHash) || row.ProviderSubjectHashVersion is not { } v)
            {
                pending++;
                continue;
            }

            if (row.ProviderSubject is not null)
            {
                var canonical = UserKinkExternalLoginRepository.BuildCanonicalInput(row.Provider, row.ProviderSubject);
                if (!hasher.Verify(KeyPurposes.ExternalLogin, canonical, row.ProviderSubjectHash, v))
                {
                    failed++;
                    continue;
                }
            }

            migrated++;
        }

        var isValid = pending == 0 && failed == 0;
        return new DataMigrationValidationResult(Name, isValid, RequiredForPurge, rows.Count, migrated, pending, failed);
    }
}

/// <summary>Relata contagem de contas com <c>EmailHash</c> legado ainda pendente (contas dormentes, D-03).</summary>
public sealed class EmailHashMigrationValidator : IDataMigrationValidator
{
    /// <inheritdoc />
    public string Name => "Kcm.EmailHashValidator";

    /// <inheritdoc />
    public int Order => 20;

    /// <inheritdoc />
    public bool RequiredForPurge => false;

    /// <inheritdoc />
    public async Task<DataMigrationValidationResult> ValidateAsync(
        DataMigrationContext context,
        CancellationToken cancellationToken)
    {
        var db = context.Services.GetRequiredService<KinkConsentManagerDbContext>();
        var withEmail = await db.UserKinks.AsNoTracking()
            .Where(u => u.EmailHash != null)
            .Select(u => u.EmailHashMigrationStatus)
            .ToListAsync(cancellationToken);

        var migrated = withEmail.Count(s => s == 1);
        var failed = withEmail.Count(s => s == 2);
        var pending = withEmail.Count(s => s == 0);
        return new DataMigrationValidationResult(
            Name,
            IsValid: pending == 0 && failed == 0,
            RequiredForPurge,
            withEmail.Count,
            migrated,
            pending,
            failed,
            "Dormant accounts await D-03 policy before dropping legacy EmailHash.");
    }
}

/// <summary>Valida pré-condição 3 do expurgo: todos os checklists migrados, não nulos e decifráveis contra o legado.</summary>
public sealed class ChecklistMigrationValidator : IDataMigrationValidator
{
    /// <inheritdoc />
    public string Name => "Kcm.ChecklistValidator";

    /// <inheritdoc />
    public int Order => 30;

    /// <inheritdoc />
    public bool RequiredForPurge => true;

    /// <inheritdoc />
    public async Task<DataMigrationValidationResult> ValidateAsync(
        DataMigrationContext context,
        CancellationToken cancellationToken)
    {
        var db = context.Services.GetRequiredService<KinkConsentManagerDbContext>();
        var protector = context.Services.GetRequiredService<IChecklistPayloadProtector>();
        var rows = await db.UserKinkCheclists.AsNoTracking().ToListAsync(cancellationToken);

        var migrated = 0;
        var pending = 0;
        var failed = 0;

        foreach (var row in rows)
        {
            if (row.MigrationStatus == 2)
            {
                failed++;
                continue;
            }

            if (row.MigrationStatus != 1 || string.IsNullOrEmpty(row.AnswersJsonProtected))
            {
                pending++;
                continue;
            }

            try
            {
                var ctx = new PayloadContext(PayloadContext.ChecklistKind, row.PayloadId, row.UserKinkId);
                var decProtected = protector.Unprotect(row.AnswersJsonProtected, ctx);
                var decLegacy = protector.Unprotect(row.AnswersJson, ctx);
                if (!string.Equals(decProtected, decLegacy, StringComparison.Ordinal))
                {
                    failed++;
                    continue;
                }

                migrated++;
            }
            catch
            {
                failed++;
            }
        }

        return new DataMigrationValidationResult(
            Name,
            pending == 0 && failed == 0,
            RequiredForPurge,
            rows.Count,
            migrated,
            pending,
            failed);
    }
}

/// <summary>Valida pré-condições 5 e 6 do expurgo: <c>MetadataProtected</c> e <c>ProfileSnapshotProtected</c> decifráveis.</summary>
public sealed class ProfileAndShareMigrationValidator : IDataMigrationValidator
{
    /// <inheritdoc />
    public string Name => "Kcm.ProfileAndShareValidator";

    /// <inheritdoc />
    public int Order => 40;

    /// <inheritdoc />
    public bool RequiredForPurge => true;

    /// <inheritdoc />
    public async Task<DataMigrationValidationResult> ValidateAsync(
        DataMigrationContext context,
        CancellationToken cancellationToken)
    {
        var db = context.Services.GetRequiredService<KinkConsentManagerDbContext>();
        var protector = context.Services.GetRequiredService<IProfilePayloadProtector>();

        var profiles = await db.UserKinkProfiles.AsNoTracking().ToListAsync(cancellationToken);
        var shares = await db.UserKinkChecklistShares.AsNoTracking()
            .Where(s => s.ProfileSnapshot != null)
            .ToListAsync(cancellationToken);

        var migrated = 0;
        var pending = 0;
        var failed = 0;

        foreach (var p in profiles)
        {
            if (p.MigrationStatus == 2) { failed++; continue; }
            if (p.MigrationStatus != 1 || string.IsNullOrEmpty(p.MetadataProtected)) { pending++; continue; }
            try
            {
                var dec = protector.UnprotectMetadata(p.MetadataProtected, p.UserKinkId);
                var expected = ProfileJsonPayloadSerializer.SerializeCompactJson(p.Metadata ?? new());
                if (string.Equals(expected, ProfileJsonPayloadSerializer.SerializeCompactJson(dec), StringComparison.Ordinal))
                {
                    migrated++;
                }
                else
                {
                    failed++;
                }
            }
            catch
            {
                failed++;
            }
        }

        foreach (var s in shares)
        {
            if (s.ProfileSnapshotMigrationStatus == 2) { failed++; continue; }
            if (s.ProfileSnapshotMigrationStatus != 1 || string.IsNullOrEmpty(s.ProfileSnapshotProtected)) { pending++; continue; }
            try
            {
                var dec = protector.UnprotectSnapshot(s.ProfileSnapshotProtected, s.PayloadId, s.UserKinkId);
                var expected = ProfileJsonPayloadSerializer.SerializeCompactJson(s.ProfileSnapshot!);
                var actual = dec is null ? null : ProfileJsonPayloadSerializer.SerializeCompactJson(dec);
                if (string.Equals(expected, actual, StringComparison.Ordinal))
                {
                    migrated++;
                }
                else
                {
                    failed++;
                }
            }
            catch
            {
                failed++;
            }
        }

        var total = profiles.Count + shares.Count;
        return new DataMigrationValidationResult(Name, pending == 0 && failed == 0, RequiredForPurge, total, migrated, pending, failed);
    }
}

/// <summary>Valida pré-condições 7 e 8 do expurgo: <c>LoginProtected</c>/<c>LoginBlindIndex</c> e <c>DisplayNameProtected</c>.</summary>
public sealed class AccountProtectionMigrationValidator : IDataMigrationValidator
{
    /// <inheritdoc />
    public string Name => "Kcm.AccountProtectionValidator";

    /// <inheritdoc />
    public int Order => 50;

    /// <inheritdoc />
    public bool RequiredForPurge => true;

    /// <inheritdoc />
    public async Task<DataMigrationValidationResult> ValidateAsync(
        DataMigrationContext context,
        CancellationToken cancellationToken)
    {
        var db = context.Services.GetRequiredService<KinkConsentManagerDbContext>();
        var protector = context.Services.GetRequiredService<IProfilePayloadProtector>();
        var hasher = context.Services.GetRequiredService<IIdentifierHasher>();

        var users = await db.UserKinks.AsNoTracking().ToListAsync(cancellationToken);
        var profiles = await db.UserKinkProfiles.Include(p => p.UserKink).AsNoTracking().ToListAsync(cancellationToken);

        var migrated = 0;
        var pending = 0;
        var failed = 0;

        foreach (var u in users)
        {
            if (u.LoginMigrationStatus == 2) { failed++; continue; }
            if (u.LoginMigrationStatus != 1
                || string.IsNullOrEmpty(u.LoginProtected)
                || string.IsNullOrEmpty(u.LoginBlindIndex)
                || u.LoginBlindIndexVersion is not { } v)
            {
                pending++;
                continue;
            }

            try
            {
                var dec = protector.UnprotectText(u.LoginProtected, new PayloadContext(PayloadContext.LoginKind, u.PayloadId, 0));
                if (string.Equals(u.Login, dec, StringComparison.Ordinal)
                    && hasher.Verify(KeyPurposes.Login, u.NormalizedLogin, u.LoginBlindIndex, v))
                {
                    migrated++;
                }
                else
                {
                    failed++;
                }
            }
            catch
            {
                failed++;
            }
        }

        foreach (var p in profiles)
        {
            if (p.DisplayNameMigrationStatus == 2) { failed++; continue; }
            if (p.DisplayNameMigrationStatus != 1 || string.IsNullOrEmpty(p.DisplayNameProtected))
            {
                pending++;
                continue;
            }

            try
            {
                var payloadId = p.UserKink?.PayloadId ?? Guid.Empty;
                var dec = protector.UnprotectText(
                    p.DisplayNameProtected,
                    new PayloadContext(PayloadContext.DisplayNameKind, payloadId, p.UserKinkId));
                if (string.Equals(p.DisplayName, dec, StringComparison.Ordinal))
                {
                    migrated++;
                }
                else
                {
                    failed++;
                }
            }
            catch
            {
                failed++;
            }
        }

        var total = users.Count + profiles.Count;
        return new DataMigrationValidationResult(Name, pending == 0 && failed == 0, RequiredForPurge, total, migrated, pending, failed);
    }
}
