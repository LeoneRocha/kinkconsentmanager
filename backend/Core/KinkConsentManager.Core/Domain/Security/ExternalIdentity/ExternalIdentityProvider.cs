namespace KinkConsentManager.Core.Domain.Security.ExternalIdentity;

/// <summary>
/// Provedores de identidade externa (OIDC) suportados.
/// </summary>
/// <remarks>
/// Os valores numéricos são persistidos (<c>smallint</c>) e devem ser idênticos aos do <c>SmartCoreHub.Core.SDK</c>:
/// nunca renumerar; novos provedores recebem novos valores ao final.
/// </remarks>
[Obsolete(ExternalIdentitySdkMigration.DomainMessage, DiagnosticId = ExternalIdentitySdkMigration.DiagnosticId)]
public enum ExternalIdentityProvider : short
{
    /// <summary>Valor inválido/não informado (nunca persistido nem aceito).</summary>
    None = 0,

    /// <summary>Google (OIDC, issuer <c>accounts.google.com</c>).</summary>
    Google = 1,

    /// <summary>Microsoft Entra ID / contas Microsoft (reservado).</summary>
    Microsoft = 2,

    /// <summary>Sign in with Apple (reservado).</summary>
    Apple = 3
}
