using KinkConsentManager.Core.Domain.Security.ExternalIdentity;
using Microsoft.IdentityModel.Protocols;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;

namespace KinkConsentManager.Core.Infrastructure.Security.ExternalIdentity;

/// <summary>
/// Fornece um <see cref="IConfigurationManager{T}"/> (cache de metadados OIDC + JWKS com refresh automático) por provedor.
/// </summary>
[Obsolete(ExternalIdentitySdkMigration.InfrastructureMessage, DiagnosticId = ExternalIdentitySdkMigration.DiagnosticId)]
public interface IOidcConfigurationManagerProvider
{
    /// <summary>Obtém (ou cria e mantém em cache) o gerenciador de configuração do provedor.</summary>
    /// <param name="provider">Provedor.</param>
    /// <param name="options">Opções do provedor (usa <see cref="OidcProviderOptions.MetadataAddress"/>).</param>
    IConfigurationManager<OpenIdConnectConfiguration> GetConfigurationManager(
        ExternalIdentityProvider provider,
        OidcProviderOptions options);
}
