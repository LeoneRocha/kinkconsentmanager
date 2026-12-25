using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using Microsoft.Extensions.Options;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;

namespace KinkConsentManager.Core.Infrastructure.Caching;

/// <summary>
/// Serviço de aplicação/infraestrutura responsável pelo cache Memory de checklists públicos
/// (<c>ChecklistSharing:Cache</c> + <see cref="ICacheService"/> do SmartCoreHub.Core.SDK).
/// </summary>
public sealed class SharedChecklistCacheService : ISharedChecklistCacheService
{
    private const string SharedChecklistCacheKeyPrefix = "checklist:share:";

    private readonly ICacheService _cacheService;
    private readonly ChecklistSharingCacheOptions _options;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="SharedChecklistCacheService"/>.
    /// </summary>
    /// <param name="cacheService">Orquestrador de cache do <c>SmartCoreHub.Core.SDK</c>.</param>
    /// <param name="options">TTL e flags de <c>ChecklistSharing:Cache</c>.</param>
    public SharedChecklistCacheService(
        ICacheService cacheService,
        IOptions<ChecklistSharingCacheOptions> options)
    {
        _cacheService = cacheService ?? throw new ArgumentNullException(nameof(cacheService));
        ArgumentNullException.ThrowIfNull(options);
        _options = options.Value ?? new ChecklistSharingCacheOptions();
    }

    /// <inheritdoc />
    public async Task<UserKinkCheclist?> TryGetAsync(
        Guid shareToken,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();

        if (shareToken == Guid.Empty || !_options.IsEffective)
        {
            return null;
        }

        var (found, cached) = await _cacheService.TryGetAsync<SharedChecklistCacheEntry>(
            BuildKey(shareToken),
            ECacheProvider.Memory);

        return found && cached is not null ? MapFromCacheEntry(cached) : null;
    }

    /// <inheritdoc />
    public async Task SetAsync(
        UserKinkCheclist entity,
        Guid shareToken,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(entity);
        cancellationToken.ThrowIfCancellationRequested();

        if (!_options.IsEffective || shareToken == Guid.Empty)
        {
            return;
        }

        var share = entity.Shares.FirstOrDefault(s => s.ShareToken == shareToken);
        if (share is null)
        {
            return;
        }

        await _cacheService.SetAsync(
            BuildKey(shareToken),
            MapToCacheEntry(entity, share),
            new CacheEntryOptions
            {
                AbsoluteExpirationRelativeToNow = _options.AbsoluteExpiration
            },
            ECacheProvider.Memory);
    }

    /// <inheritdoc />
    public Task InvalidateAsync(Guid shareToken, CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();

        if (shareToken == Guid.Empty || !_options.Enabled)
        {
            return Task.CompletedTask;
        }

        return _cacheService.RemoveAsync(BuildKey(shareToken), ECacheProvider.Memory);
    }

    private static string BuildKey(Guid shareToken) =>
        $"{SharedChecklistCacheKeyPrefix}{shareToken:N}";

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
