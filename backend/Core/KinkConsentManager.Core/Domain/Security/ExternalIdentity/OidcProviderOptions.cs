namespace KinkConsentManager.Core.Domain.Security.ExternalIdentity;

/// <summary>
/// Configuração OIDC de um provedor de identidade externa.
/// </summary>
[Obsolete(ExternalIdentitySdkMigration.DomainMessage, DiagnosticId = ExternalIdentitySdkMigration.DiagnosticId)]
public sealed class OidcProviderOptions
{
    /// <summary>Habilita o provedor. Padrão: desabilitado.</summary>
    public bool Enabled { get; set; }

    /// <summary>Client IDs aceitos como audiência (<c>aud</c>) do ID token.</summary>
    public string[] ClientIds { get; set; } = [];

    /// <summary>Endereço do documento de descoberta OIDC (<c>.well-known/openid-configuration</c>).</summary>
    public string MetadataAddress { get; set; } = string.Empty;

    /// <summary>Emissores (<c>iss</c>) aceitos.</summary>
    public string[] ValidIssuers { get; set; } = [];

    /// <summary>Claim usada como identificador imutável. Padrão: <c>sub</c>.</summary>
    public string SubjectClaimType { get; set; } = "sub";

    /// <summary>Tolerância de relógio na validação de tempo de vida.</summary>
    public TimeSpan ClockSkew { get; set; } = TimeSpan.FromMinutes(2);

    /// <summary>Tamanho máximo aceito do ID token (caracteres), verificado antes do parse.</summary>
    public int MaxTokenLength { get; set; } = 4096;

    /// <summary>Indica se o provedor está habilitado e possui ao menos um Client ID.</summary>
    public bool IsUsable => Enabled && ClientIds.Any(id => !string.IsNullOrWhiteSpace(id));
}
