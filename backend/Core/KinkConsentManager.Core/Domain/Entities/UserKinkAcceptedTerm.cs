using KinkConsentManager.Core.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.Entities.Common;

namespace KinkConsentManager.Core.Domain.Entities;

/// <summary>
/// Registro auditável (0..1 por usuário) de aceitação explícita e versionada dos Termos de Uso (Onda 9 LGPD).
/// </summary>
public class UserKinkAcceptedTerm : LongEntityBase
{
    /// <summary>Identificador único do usuário titular da aceitação.</summary>
    public long UserKinkId { get; set; }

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

    /// <summary>SHA-256 do texto canônico aceito (ver <c>TermsDocumentVersions</c>); nulo quando o idioma não foi informado.</summary>
    public string? TermsContentSha256 { get; set; }

    /// <summary>Data de publicação da versão dos Termos aceita; nula enquanto não houver fonte confiável.</summary>
    public DateTime? TermsPublishedAtUtc { get; set; }

    /// <summary>Navegação para o usuário titular.</summary>
    public virtual UserKink? UserKink { get; set; }
}
