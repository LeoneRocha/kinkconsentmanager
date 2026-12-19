using KinkConsentManager.Core.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.Entities.Common;

namespace KinkConsentManager.Core.Domain.Entities;

/// <summary>
/// Registro auditável de aceitação explícita e versionada dos Termos de Uso (Onda 9 LGPD). Tabela única de provas:
/// <list type="bullet">
/// <item><description>Vigente: <see cref="UserKinkId"/> preenchido e <see cref="ArchiveReason"/> nulo (0..1 por usuário).</description></item>
/// <item><description>Arquivado: <see cref="UserKinkId"/> nulo, com <see cref="OriginalUserKinkId"/>, <see cref="ArchiveReason"/> e
/// <see cref="ArchivedAtUtc"/> preenchidos. A linha é solta do usuário (nunca copiada nem apagada) e sobrevive à exclusão da conta.</description></item>
/// </list>
/// </summary>
public class UserKinkAcceptedTerm : LongEntityBase
{
    /// <summary>Usuário titular do aceite vigente; nulo quando a linha foi arquivada.</summary>
    public long? UserKinkId { get; set; }

    /// <summary>
    /// Identificador da conta original, sem integridade referencial (só em linha arquivada). Hoje o <c>Id</c> não é reutilizado,
    /// mas isso não é garantido se a sequência da tabela <c>UserKinks</c> for reiniciada ou reordenada.
    /// </summary>
    public long? OriginalUserKinkId { get; set; }

    /// <summary>Motivo do arquivamento; nulo enquanto o aceite é o vigente.</summary>
    public TermsArchiveReasonType? ArchiveReason { get; set; }

    /// <summary>Data e hora (UTC) em que a linha foi solta do usuário; nula enquanto vigente.</summary>
    public DateTime? ArchivedAtUtc { get; set; }

    /// <summary>Data e hora (UTC) da exclusão da conta; só preenchida quando o motivo é <see cref="TermsArchiveReasonType.AccountDeleted"/>.</summary>
    public DateTime? AccountDeletedAtUtc { get; set; }

    /// <summary>Categoria do consentimento (ex.: <see cref="TermsConsentType.TermsOfUse"/>).</summary>
    public TermsConsentType ConsentType { get; set; } = TermsConsentType.TermsOfUse;

    /// <summary>Versão aceita do documento (ex.: <see cref="TermsConsentVersionType.V1_0_0"/>).</summary>
    public TermsConsentVersionType ConsentVersion { get; set; } = TermsConsentVersionType.V1_0_0;

    /// <summary>Indica se os termos foram aceitos (<see langword="true"/>).</summary>
    public bool Accepted { get; set; } = true;

    /// <summary>Data e hora (UTC) da aceitação.</summary>
    public DateTime AcceptedAtUtc { get; set; }

    /// <summary>Endereço IP de origem registrado no momento da aceitação.</summary>
    public string? AcceptedIp { get; set; }

    /// <summary>Fluxo de origem do registro (<see cref="TermsAcceptanceSourceType"/>).</summary>
    public TermsAcceptanceSourceType Source { get; set; } = TermsAcceptanceSourceType.EmailRegistration;

    /// <summary>
    /// Snapshot do login descriptografado em texto claro no momento do aceite para auditoria e rastreabilidade
    /// (preenchido no cadastro por e-mail e no aceite pós-login).
    /// </summary>
    public string? LoginSnapshot { get; set; }

    /// <summary>Idioma do texto exibido e aceito (<c>pt-BR</c>, <c>en-US</c> ou <c>es-ES</c>); nulo quando não informado ou não suportado.</summary>
    public string? TermsLanguage { get; set; }

    /// <summary>SHA-256 (hex) do documento gravado em <c>Content</c> (Termos + Política vigente); nulo quando o idioma não foi informado ou é inválido.</summary>
    public string? TermsContentSha256 { get; set; }

    /// <summary>Data de publicação da versão dos Termos aceita; nula enquanto não houver fonte confiável.</summary>
    public DateTime? TermsPublishedAtUtc { get; set; }

    /// <summary>
    /// Conteúdo comprimido apresentado no aceite (Termos + Política vigente). Fora do grafo do usuário: só vem com <c>Include</c> explícito.
    /// Nulo em linhas antigas e quando o idioma não foi informado ou é inválido.
    /// </summary>
    public virtual UserKinkAcceptedTermContent? Content { get; set; }

    /// <summary>Navegação para o usuário titular (nula em linha arquivada).</summary>
    public virtual UserKink? UserKink { get; set; }
}
