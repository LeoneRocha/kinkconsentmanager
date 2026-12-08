using KinkConsentManager.Core.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.Entities.Common;

namespace KinkConsentManager.Core.Domain.Entities;

/// <summary>
/// Armazena o rascunho/relatório de respostas do checklist do usuário em formato jsonb no Supabase.
/// </summary>
public class UserKinkCheclist : LongEntityBase
{
    /// <summary>Identificador do usuário proprietário (1:N com um único current).</summary>
    public long UserKinkId { get; set; }

    /// <summary>
    /// Indica se este registro é o checklist atual do usuário (apenas um por conta).
    /// </summary>
    public bool IsCurrent { get; set; } = true;

    /// <summary>Versão do schema estrutural do checklist (ex.: "1.0.0").</summary>
    public string SchemaVersion { get; set; } = "1.0.0";

    /// <summary>Idioma preferido do rascunho ("pt-BR", "en-US" ou "es-ES").</summary>
    public string Language { get; set; } = "pt-BR";

    /// <summary>Payload JSON das respostas legado (mapeado como coluna nativa jsonb no PostgreSQL).</summary>
    public string AnswersJson { get; set; } = "{}";

    /// <summary>Identificador estável gerado pela aplicação usado no AAD do envelope <c>KCM1</c> (Onda 2).</summary>
    public Guid PayloadId { get; set; } = Guid.NewGuid();

    /// <summary>Coluna nova (Onda 2) com o payload protegido no formato <c>KCM1</c> (<c>jsonb</c>).</summary>
    public string? AnswersJsonProtected { get; set; }

    /// <summary>Formato do payload: 0 = legado, 1 = <c>KCM1</c> presente em <see cref="AnswersJsonProtected"/>.</summary>
    public short PayloadFormat { get; set; }

    /// <summary>Versão da KEK usada para embrulhar a DEK de <see cref="AnswersJsonProtected"/>.</summary>
    public short? KekVersion { get; set; }

    /// <summary>Status de migração: 0 pendente, 1 migrado e verificado, 2 falhou.</summary>
    public short MigrationStatus { get; set; }

    /// <summary>Timestamp UTC da última modificação no cliente.</summary>
    public DateTime ClientUpdatedAtUtc { get; set; } = DateTime.UtcNow;

    /// <summary>Versão incremental para controle de concorrência otimista.</summary>
    public int Version { get; set; } = 1;

    /// <summary>Status de completude calculado exclusivamente no servidor.</summary>
    public ChecklistCompletionStatus Status { get; set; } = ChecklistCompletionStatus.InProgress;

    /// <summary>Data/hora UTC da primeira conclusão completa (nulo enquanto incompleto).</summary>
    public DateTime? CompletedAtUtc { get; set; }

    /// <summary>Indica se o compartilhamento público está habilitado.</summary>
    public bool IsShareEnabled { get; set; }

    /// <summary>Token GUID opaco de compartilhamento (nulo quando desabilitado).</summary>
    public Guid? ShareToken { get; set; }

    /// <summary>Data/hora UTC da última habilitação ou regeneração do compartilhamento.</summary>
    public DateTime? SharedAtUtc { get; set; }

    /// <summary>Usuário proprietário do relatório.</summary>
    public virtual UserKink UserKink { get; set; } = null!;

    /// <summary>Links de compartilhamento associados a este checklist.</summary>
    public virtual ICollection<UserKinkChecklistShare> Shares { get; set; } = new List<UserKinkChecklistShare>();
}
