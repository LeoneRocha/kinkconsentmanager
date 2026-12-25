using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Infrastructure.Caching.MultiTier;
using Microsoft.Extensions.Options;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;

namespace KinkConsentManager.Core.Infrastructure.Caching;

/// <summary>
/// Envelope serializável gravado no L1 e no L2 com o payload já comprimido e cifrado uma única vez.
/// </summary>
public sealed record ProtectedCacheEntry(byte[] Payload);

/// <summary>
/// Wrapper fino de domínio para checklists públicos compartilhados sobre o motor centralizado
/// <see cref="ResilientMultiTierCacheService"/> (<c>RN-01</c> a <c>RN-27</c>).
/// Responsável apenas por validar <c>shareToken</c>/<c>Shares</c> e mapear
/// <see cref="UserKinkCheclist"/> ↔ <see cref="SharedChecklistCacheEntry"/>.
/// </summary>
public sealed class SharedChecklistCacheService : ISharedChecklistCacheService
{
    private const string LegacyShareKeyPrefix = "checklist:share:v2:";
    private const string MultiTierShareKeyVersion = "v3";
    private const string ShareKeyNamespace = "share";

    private readonly ISharedChecklistMultiTierCacheConfigurationResolver _configResolver;
    private readonly ResilientMultiTierCacheService _engine;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="SharedChecklistCacheService"/> para uso via DI multi-tier.
    /// </summary>
    public SharedChecklistCacheService(
        ICacheService cacheService,
        ISharedChecklistMultiTierCacheConfigurationResolver configResolver,
        ISharedChecklistCacheResiliencePolicyRegistry resilienceRegistry,
        IAppLogger? logger,
        ICachePayloadTransformService? payloadTransformService = null)
    {
        ArgumentNullException.ThrowIfNull(cacheService);
        _configResolver = configResolver ?? throw new ArgumentNullException(nameof(configResolver));
        ArgumentNullException.ThrowIfNull(resilienceRegistry);

        var multiTierRegistry = resilienceRegistry as IMultiTierCacheResiliencePolicyRegistry
            ?? new SharedChecklistCacheResiliencePolicyRegistryAdapter(resilienceRegistry);

        _engine = new ResilientMultiTierCacheService(
            cacheService,
            new SharedChecklistProfileResolverAdapter(_configResolver),
            multiTierRegistry,
            logger,
            payloadTransformService);
    }

    /// <summary>
    /// Construtor legado compatível com <see cref="ChecklistSharingCacheOptions"/> (L1 puro em memória, chave v2).
    /// </summary>
    public SharedChecklistCacheService(
        ICacheService cacheService,
        IOptions<ChecklistSharingCacheOptions> options)
        : this(
            cacheService,
            SharedChecklistMultiTierCacheConfigurationResolver.CreateLegacy(
                (options ?? throw new ArgumentNullException(nameof(options))).Value ?? new ChecklistSharingCacheOptions()),
            new SharedChecklistCacheResiliencePolicyRegistry(),
            logger: null,
            payloadTransformService: null)
    {
    }

    /// <inheritdoc />
    public async Task<UserKinkCheclist?> TryGetAsync(
        Guid shareToken,
        CancellationToken cancellationToken = default)
    {
        if (shareToken == Guid.Empty)
        {
            return null;
        }

        cancellationToken.ThrowIfCancellationRequested();

        var profile = ResolveProfile();
        var legacyKey = profile.IsLegacyMode ? $"{LegacyShareKeyPrefix}{shareToken:N}" : null;
        var entry = await _engine.TryGetCoreAsync<SharedChecklistCacheEntry>(
            profile,
            shareToken.ToByteArray(),
            legacyKey);

        return entry is null ? null : MapFromCacheEntry(entry);
    }

    /// <inheritdoc />
    public async Task SetAsync(
        UserKinkCheclist entity,
        Guid shareToken,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(entity);
        cancellationToken.ThrowIfCancellationRequested();

        if (shareToken == Guid.Empty)
        {
            return;
        }

        var profile = ResolveProfile();
        if (!profile.IsAnyTierEffective)
        {
            return;
        }

        var share = entity.Shares.FirstOrDefault(s => s.ShareToken == shareToken);
        if (share is null)
        {
            return;
        }

        var entry = MapToCacheEntry(entity, share);
        var legacyKey = profile.IsLegacyMode ? $"{LegacyShareKeyPrefix}{shareToken:N}" : null;
        await _engine.SetCoreAsync(profile, shareToken.ToByteArray(), legacyKey, entry);
    }

    /// <inheritdoc />
    public Task InvalidateAsync(Guid shareToken, CancellationToken cancellationToken = default)
    {
        if (shareToken == Guid.Empty)
        {
            return Task.CompletedTask;
        }

        var profile = ResolveProfile();
        var legacyKey = profile.IsLegacyMode ? $"{LegacyShareKeyPrefix}{shareToken:N}" : null;
        return _engine.InvalidateCoreAsync(profile, shareToken.ToByteArray(), legacyKey);
    }

    private ResolvedMultiTierCacheProfile ResolveProfile()
    {
        var config = _configResolver.Resolve();
        return new ResolvedMultiTierCacheProfile(
            ProfileName: MultiTierCacheProfileNames.ChecklistSharing,
            Enabled: config.Enabled,
            IsLegacyMode: config.IsLegacyMode,
            KeyNamespace: ShareKeyNamespace,
            KeyVersion: MultiTierShareKeyVersion,
            Protection: config.Protection,
            L1: config.L1,
            L2: config.L2);
    }

    private sealed class SharedChecklistProfileResolverAdapter(
        ISharedChecklistMultiTierCacheConfigurationResolver inner) : IMultiTierCacheProfileResolver
    {
        public ResolvedMultiTierCacheProfile Resolve(string profileName)
        {
            var config = inner.Resolve();
            return new ResolvedMultiTierCacheProfile(
                ProfileName: MultiTierCacheProfileNames.ChecklistSharing,
                Enabled: config.Enabled,
                IsLegacyMode: config.IsLegacyMode,
                KeyNamespace: ShareKeyNamespace,
                KeyVersion: MultiTierShareKeyVersion,
                Protection: config.Protection,
                L1: config.L1,
                L2: config.L2);
        }
    }

    private sealed class SharedChecklistCacheResiliencePolicyRegistryAdapter(
        ISharedChecklistCacheResiliencePolicyRegistry inner) : IMultiTierCacheResiliencePolicyRegistry
    {
        public Polly.IAsyncPolicy GetOrCreateReadPolicy(
            string profileName,
            SmartCoreHub.Core.SDK.Domain.Enums.ECacheProvider provider,
            int readTimeoutMilliseconds,
            int failureThreshold,
            int breakDurationSeconds,
            Action? onBreak = null,
            Action? onReset = null) =>
            inner.GetOrCreateReadPolicy(
                profileName,
                provider,
                readTimeoutMilliseconds,
                failureThreshold,
                breakDurationSeconds,
                onBreak,
                onReset);

        public Polly.IAsyncPolicy GetOrCreateWritePolicy(
            string profileName,
            SmartCoreHub.Core.SDK.Domain.Enums.ECacheProvider provider,
            int writeTimeoutMilliseconds,
            int failureThreshold,
            int breakDurationSeconds,
            Action? onBreak = null,
            Action? onReset = null) =>
            inner.GetOrCreateWritePolicy(
                profileName,
                provider,
                writeTimeoutMilliseconds,
                failureThreshold,
                breakDurationSeconds,
                onBreak,
                onReset);

        public Polly.IAsyncPolicy GetOrCreateRemovePolicy(
            string profileName,
            SmartCoreHub.Core.SDK.Domain.Enums.ECacheProvider provider,
            int writeTimeoutMilliseconds) =>
            inner.GetOrCreateRemovePolicy(profileName, provider, writeTimeoutMilliseconds);
    }

    private static SharedChecklistCacheEntry MapToCacheEntry(UserKinkCheclist entity, UserKinkChecklistShare share)
    {
        return new SharedChecklistCacheEntry
        {
            Id = entity.Id,
            UserKinkId = entity.UserKinkId,
            SchemaVersion = entity.SchemaVersion,
            VersionType = entity.VersionType,
            Language = entity.Language,
            PayloadId = entity.PayloadId,
            AnswersJsonProtected = entity.AnswersJsonProtected,
            PayloadFormat = entity.PayloadFormat,
            KekVersion = entity.KekVersion,
            ClientUpdatedAtUtc = entity.ClientUpdatedAtUtc,
            Version = entity.Version,
            Status = entity.Status,
            CompletedAtUtc = entity.CompletedAtUtc,
            IsShareEnabled = true,
            ShareToken = share.ShareToken,
            SharedAtUtc = share.CreatedAt,
            ExpiresAtUtc = share.ExpiresAtUtc,
            IsActive = entity.IsActive,
            CreatedAt = entity.CreatedAt,
            UpdatedAt = entity.UpdatedAt,
            OwnerPayloadId = entity.UserKink?.PayloadId ?? Guid.Empty,
            OwnerLoginProtected = entity.UserKink?.LoginProtected,
            IncludeProfile = share.IncludeProfile,
            AllowPartnerExport = share.AllowPartnerExport,
            ProfileSnapshotPayloadId = share.PayloadId,
            ProfileSnapshotProtected = share.ProfileSnapshotProtected,
            ProfileSnapshotFormat = share.ProfileSnapshotFormat,
            ProfileSnapshotKekVersion = share.ProfileSnapshotKekVersion
        };
    }

    private static UserKinkCheclist MapFromCacheEntry(SharedChecklistCacheEntry entry)
    {
        var owner = new UserKink
        {
            Id = entry.UserKinkId,
            PayloadId = entry.OwnerPayloadId,
            LoginProtected = entry.OwnerLoginProtected,
            IsActive = true,
            PasswordHash = string.Empty
        };

        var checklist = new UserKinkCheclist
        {
            Id = entry.Id,
            UserKinkId = entry.UserKinkId,
            SchemaVersion = entry.SchemaVersion,
            VersionType = entry.VersionType,
            Language = entry.Language,
            PayloadId = entry.PayloadId,
            AnswersJsonProtected = entry.AnswersJsonProtected,
            PayloadFormat = entry.PayloadFormat,
            KekVersion = entry.KekVersion,
            ClientUpdatedAtUtc = entry.ClientUpdatedAtUtc,
            Version = entry.Version,
            Status = entry.Status,
            CompletedAtUtc = entry.CompletedAtUtc,
            IsActive = entry.IsActive,
            CreatedAt = entry.CreatedAt,
            UpdatedAt = entry.UpdatedAt,
            UserKink = owner
        };

        if (entry.ShareToken is Guid token && token != Guid.Empty)
        {
            checklist.Shares.Add(new UserKinkChecklistShare
            {
                UserKinkCheclistId = entry.Id,
                UserKinkId = entry.UserKinkId,
                ShareToken = token,
                ExpiresAtUtc = entry.ExpiresAtUtc,
                IncludeProfile = entry.IncludeProfile,
                AllowPartnerExport = entry.AllowPartnerExport,
                PayloadId = entry.ProfileSnapshotPayloadId,
                ProfileSnapshotProtected = entry.ProfileSnapshotProtected,
                ProfileSnapshotFormat = entry.ProfileSnapshotFormat,
                ProfileSnapshotKekVersion = entry.ProfileSnapshotKekVersion,
                IsActive = true
            });
        }

        return checklist;
    }
}
