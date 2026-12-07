namespace KinkConsentManager.Core.Domain.Security.ExternalIdentity;

/// <summary>
/// Configuração de identidade externa (seção <c>Authentication:ExternalIdentity</c>).
/// </summary>
[Obsolete(ExternalIdentitySdkMigration.DomainMessage, DiagnosticId = ExternalIdentitySdkMigration.DiagnosticId)]
public sealed class ExternalIdentityOptions
{
    /// <summary>Nome da seção de configuração.</summary>
    public const string SectionName = "Authentication:ExternalIdentity";

    /// <summary>Configuração OIDC por provedor (chave = nome do enum, ex.: <c>Google</c>).</summary>
    public Dictionary<ExternalIdentityProvider, OidcProviderOptions> Providers { get; set; } = new();

    /// <summary>Obtém as opções do provedor ou <see langword="null"/> quando ausentes.</summary>
    /// <param name="provider">Provedor consultado.</param>
    public OidcProviderOptions? Get(ExternalIdentityProvider provider) =>
        Providers.TryGetValue(provider, out var options) ? options : null;
}
