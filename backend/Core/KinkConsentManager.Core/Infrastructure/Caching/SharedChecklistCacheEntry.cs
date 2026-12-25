using KinkConsentManager.Core.Domain.Enums;

namespace KinkConsentManager.Core.Infrastructure.Caching;

/// <summary>
/// Snapshot serializável do checklist compartilhado (evita ciclos de navegação EF no serializer do SDK).
/// </summary>
internal sealed class SharedChecklistCacheEntry
{
    /// <summary>Identificador do checklist.</summary>
    public long Id { get; set; }

    /// <summary>Identificador do usuário dono do checklist.</summary>
    public long UserKinkId { get; set; }

    /// <summary>Versão do schema do checklist.</summary>
    public string SchemaVersion { get; set; } = "3.1";

    /// <summary>Versão do checklist inteiro; entrada antiga sem o campo é lida como Mínima.</summary>
    public ChecklistVersionType VersionType { get; set; } = ChecklistVersionType.Minimal;

    /// <summary>Idioma do preenchimento.</summary>
    public string Language { get; set; } = "pt-BR";

    /// <summary>Identificador do payload usado no AAD do envelope das respostas.</summary>
    public Guid PayloadId { get; set; }

    /// <summary>Respostas protegidas no envelope <c>KCM1</c>; nunca em texto plano.</summary>
    public string AnswersJsonProtected { get; set; } = string.Empty;

    /// <summary>Formato do payload das respostas.</summary>
    public short PayloadFormat { get; set; } = 1;

    /// <summary>Versão da KEK das respostas protegidas.</summary>
    public short? KekVersion { get; set; }

    /// <summary>Data/hora UTC da última edição no cliente.</summary>
    public DateTime ClientUpdatedAtUtc { get; set; }

    /// <summary>Versão para concorrência otimista.</summary>
    public int Version { get; set; }

    /// <summary>Status de completude do checklist.</summary>
    public ChecklistCompletionStatusType Status { get; set; }

    /// <summary>Data/hora UTC da primeira conclusão completa.</summary>
    public DateTime? CompletedAtUtc { get; set; }

    /// <summary>Indica se o compartilhamento está habilitado.</summary>
    public bool IsShareEnabled { get; set; }

    /// <summary>Token opaco do compartilhamento.</summary>
    public Guid? ShareToken { get; set; }

    /// <summary>Data/hora UTC da habilitação ou regeneração do compartilhamento.</summary>
    public DateTime? SharedAtUtc { get; set; }

    /// <summary>Data/hora UTC de expiração do link compartilhado; <c>null</c> quando sem expiração.</summary>
    public DateTime? ExpiresAtUtc { get; set; }

    /// <summary>Indica se o checklist está ativo.</summary>
    public bool IsActive { get; set; }

    /// <summary>Data/hora UTC de criação do registro.</summary>
    public DateTime CreatedAt { get; set; }

    /// <summary>Data/hora UTC da última atualização do registro.</summary>
    public DateTime UpdatedAt { get; set; }

    /// <summary>Identificador do payload do login do dono, usado no AAD.</summary>
    public Guid OwnerPayloadId { get; set; }

    /// <summary>Login do dono protegido no envelope; só é aberto ao montar o payload público.</summary>
    public string? OwnerLoginProtected { get; set; }

    /// <summary>Indica se o link inclui o snapshot público do perfil.</summary>
    public bool IncludeProfile { get; set; }

    /// <summary>Indica se quem abrir o link pode exportar ou imprimir; entrada antiga sem o campo é lida como <c>true</c>.</summary>
    public bool AllowPartnerExport { get; set; } = true;

    /// <summary>Identificador do payload do snapshot de perfil, usado no AAD.</summary>
    public Guid ProfileSnapshotPayloadId { get; set; }

    /// <summary>Snapshot do perfil protegido no envelope.</summary>
    public string? ProfileSnapshotProtected { get; set; }

    /// <summary>Formato do payload do snapshot de perfil.</summary>
    public short ProfileSnapshotFormat { get; set; }

    /// <summary>Versão da KEK do snapshot de perfil.</summary>
    public short? ProfileSnapshotKekVersion { get; set; }
}
