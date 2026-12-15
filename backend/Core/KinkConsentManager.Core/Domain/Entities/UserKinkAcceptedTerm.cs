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

    /// <summary>Navegação para o usuário titular.</summary>
    public virtual UserKink? UserKink { get; set; }
}
