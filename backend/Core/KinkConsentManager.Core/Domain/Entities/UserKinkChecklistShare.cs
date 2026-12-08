using KinkConsentManager.Core.Domain.Models;
using SmartCoreHub.Core.SDK.Domain.Entities.Common;

namespace KinkConsentManager.Core.Domain.Entities;

/// <summary>
/// Link de compartilhamento somente leitura associado a um checklist on-line.
/// Free: no máximo um ativo por conta (política no service); pago: N ativos.
/// </summary>
public class UserKinkChecklistShare : LongEntityBase
{
    /// <summary>Checklist dono do link.</summary>
    public long UserKinkCheclistId { get; set; }

    /// <summary>Usuário dono (desnormalizado para contagem de limite sem join).</summary>
    public long UserKinkId { get; set; }

    /// <summary>Token GUID v4 opaco do compartilhamento público.</summary>
    public Guid ShareToken { get; set; }

    /// <summary>
    /// Rótulo do link. Na criação recebe data/hora UTC por padrão
    /// (ex.: <c>2026-12-05 16:45 UTC</c>); o usuário pode renomear depois.
    /// </summary>
    public string Label { get; set; } = string.Empty;

    /// <summary>
    /// Gera o rótulo padrão baseado em data/hora UTC (cabe em 120 caracteres).
    /// </summary>
    public static string CreateDefaultLabel(DateTime? utcNow = null)
    {
        var stamp = utcNow ?? DateTime.UtcNow;
        if (stamp.Kind != DateTimeKind.Utc)
        {
            stamp = stamp.Kind == DateTimeKind.Local
                ? stamp.ToUniversalTime()
                : DateTime.SpecifyKind(stamp, DateTimeKind.Utc);
        }

        return stamp.ToString("yyyy-MM-dd HH:mm 'UTC'", System.Globalization.CultureInfo.InvariantCulture);
    }

    /// <summary>
    /// Legado: antes usado em soft-revoke. Desativar/excluir link agora remove a linha;
    /// a coluna permanece por compatibilidade de schema e não é preenchida em novos fluxos.
    /// </summary>
    public DateTime? RevokedAtUtc { get; set; }

    /// <summary>Expiração opcional (F2+); null = sem expiração automática.</summary>
    public DateTime? ExpiresAtUtc { get; set; }

    /// <summary>Último acesso agregado (sem PII do visitante).</summary>
    public DateTime? LastAccessedAtUtc { get; set; }

    /// <summary>Indica se o dono optou por anexar snapshot do perfil a este link.</summary>
    public bool IncludeProfile { get; set; }

    /// <summary>Snapshot Zero-PII das preferências do perfil capturado no momento do share (legado até Onda 11).</summary>
    public SharedProfileSnapshot? ProfileSnapshot { get; set; }

    /// <summary>Identificador estável usado no AAD de <see cref="ProfileSnapshotProtected"/> (Onda 3).</summary>
    public Guid PayloadId { get; set; } = Guid.NewGuid();

    /// <summary>Coluna nova (Onda 3) com o snapshot cifrado em <c>KCM1</c> (<c>jsonb</c>).</summary>
    public string? ProfileSnapshotProtected { get; set; }

    /// <summary>Formato do snapshot: 0 = legado, 1 = <c>KCM1</c>.</summary>
    public short ProfileSnapshotFormat { get; set; }

    /// <summary>Versão da KEK usada em <see cref="ProfileSnapshotProtected"/>.</summary>
    public short? ProfileSnapshotKekVersion { get; set; }

    /// <summary>Status de migração do snapshot: 0 pendente, 1 migrado e verificado, 2 falhou.</summary>
    public short ProfileSnapshotMigrationStatus { get; set; }

    /// <summary>Checklist associado.</summary>
    public virtual UserKinkCheclist UserKinkCheclist { get; set; } = null!;

    /// <summary>Usuário proprietário.</summary>
    public virtual UserKink UserKink { get; set; } = null!;
}
