using KinkConsentManager.Core.Domain.Enums;

namespace KinkConsentManager.Core.Infrastructure.Caching;

/// <summary>
/// Snapshot serializável do checklist compartilhado (evita ciclos de navegação EF no serializer do SDK).
/// </summary>
internal sealed class SharedChecklistCacheEntry
{
    public long Id { get; set; }

    public long UserKinkId { get; set; }

    public string SchemaVersion { get; set; } = "1.0.0";

    public string Language { get; set; } = "pt-BR";

    public Guid PayloadId { get; set; }

    public string AnswersJsonProtected { get; set; } = string.Empty;

    public short PayloadFormat { get; set; } = 1;

    public short? KekVersion { get; set; }

    public DateTime ClientUpdatedAtUtc { get; set; }

    public int Version { get; set; }

    public ChecklistCompletionStatus Status { get; set; }

    public DateTime? CompletedAtUtc { get; set; }

    public bool IsShareEnabled { get; set; }

    public Guid? ShareToken { get; set; }

    public DateTime? SharedAtUtc { get; set; }

    public bool IsActive { get; set; }

    public DateTime CreatedAt { get; set; }

    public DateTime UpdatedAt { get; set; }

    public Guid OwnerPayloadId { get; set; }

    public string? OwnerLoginProtected { get; set; }

    public bool IncludeProfile { get; set; }

    public Guid ProfileSnapshotPayloadId { get; set; }

    public string? ProfileSnapshotProtected { get; set; }

    public short ProfileSnapshotFormat { get; set; }

    public short? ProfileSnapshotKekVersion { get; set; }
}
