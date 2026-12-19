using KinkConsentManager.Core.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.Entities.Common;

namespace KinkConsentManager.Core.Domain.Entities;

/// <summary>
/// Arquivo imutável de provas de aceite dos Termos de Uso. Recebe uma cópia do <see cref="UserKinkAcceptedTerm"/>
/// quando a conta é excluída (ou o aceite é substituído). Sem FK para <see cref="UserKink"/>: sobrevive à exclusão.
/// </summary>
public class UserKinkAcceptedTermArchive : LongEntityBase
{
    /// <summary>
    /// Identificador da conta original, sem integridade referencial. Hoje o <c>Id</c> não é reutilizado, mas isso não é
    /// garantido se a sequência da tabela <c>UserKinks</c> for reiniciada ou reordenada.
    /// </summary>
    public long OriginalUserKinkId { get; set; }

    /// <summary>Identificador do aceite original em <c>UserKinkAcceptedTerms</c>.</summary>
    public long OriginalAcceptedTermId { get; set; }

    /// <summary>Categoria do consentimento.</summary>
    public TermsConsentType ConsentType { get; set; } = TermsConsentType.TermsOfUse;

    /// <summary>Versão aceita do documento.</summary>
    public TermsConsentVersionType ConsentVersion { get; set; } = TermsConsentVersionType.V1_0_0;

    /// <summary>Data e hora (UTC) do aceite original.</summary>
    public DateTime AcceptedAtUtc { get; set; }

    /// <summary>Endereço IP registrado no aceite original.</summary>
    public string? AcceptedIp { get; set; }

    /// <summary>Fluxo de origem do aceite original.</summary>
    public TermsAcceptanceSourceType Source { get; set; } = TermsAcceptanceSourceType.EmailRegistration;

    /// <summary>Login em texto claro registrado no aceite original.</summary>
    public string? LoginSnapshot { get; set; }

    /// <summary>Data de publicação da versão dos Termos. Nulo até existir fonte confiável (Bloco 2).</summary>
    public DateTime? TermsPublishedAtUtc { get; set; }

    /// <summary>Idioma do texto aceito. Nulo até existir fonte confiável (Bloco 2).</summary>
    public string? TermsLanguage { get; set; }

    /// <summary>SHA-256 do texto aceito. Nulo até existir fonte confiável (Bloco 2).</summary>
    public string? TermsContentSha256 { get; set; }

    /// <summary>Motivo do arquivamento.</summary>
    public TermsArchiveReasonType ArchiveReason { get; set; } = TermsArchiveReasonType.AccountDeleted;

    /// <summary>Data e hora (UTC) em que o aceite foi copiado para o arquivo.</summary>
    public DateTime ArchivedAtUtc { get; set; }

    /// <summary>Data e hora (UTC) da exclusão da conta; nulo quando o motivo não é exclusão.</summary>
    public DateTime? AccountDeletedAtUtc { get; set; }
}
