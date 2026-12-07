namespace KinkConsentManager.Core.Domain.Security.ExternalIdentity;

/// <summary>
/// Motivo de falha na validação de um token de identidade externa.
/// </summary>
[Obsolete(ExternalIdentitySdkMigration.DomainMessage, DiagnosticId = ExternalIdentitySdkMigration.DiagnosticId)]
public enum ExternalIdentityFailureReason
{
    /// <summary>Sem falha.</summary>
    None = 0,

    /// <summary>Token ausente, malformado, expirado, com assinatura, emissor ou audiência inválidos.</summary>
    InvalidToken = 1,

    /// <summary>Metadados OIDC/JWKS do provedor indisponíveis.</summary>
    ProviderUnavailable = 2,

    /// <summary>Provedor registrado, porém desabilitado ou sem <c>ClientIds</c> configurados.</summary>
    ProviderDisabled = 3,

    /// <summary>Provedor desconhecido, <see cref="ExternalIdentityProvider.None"/> ou sem adapter registrado.</summary>
    ProviderNotSupported = 4
}
