using System.Collections.Concurrent;
using KinkConsentManager.Core.Domain.Security.ExternalIdentity;
using Microsoft.IdentityModel.Protocols;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;

namespace KinkConsentManager.Core.Infrastructure.Security.ExternalIdentity;

/// <summary>
/// Implementação padrão de <see cref="IOidcConfigurationManagerProvider"/>: um
/// <see cref="ConfigurationManager{T}"/> por provedor/endereço de metadados, reutilizado durante toda a vida da aplicação.
/// </summary>
[Obsolete(ExternalIdentitySdkMigration.InfrastructureMessage, DiagnosticId = ExternalIdentitySdkMigration.DiagnosticId)]
public sealed class OidcConfigurationManagerProvider : IOidcConfigurationManagerProvider
{
    /// <summary>Nome do <see cref="HttpClient"/> usado para baixar metadados e JWKS.</summary>
    public const string HttpClientName = "ExternalIdentity.Oidc";

    private readonly IHttpClientFactory _httpClientFactory;
    private readonly ConcurrentDictionary<(ExternalIdentityProvider Provider, string MetadataAddress), IConfigurationManager<OpenIdConnectConfiguration>> _managers = new();

    /// <summary>
    /// Inicializa uma nova instância de <see cref="OidcConfigurationManagerProvider"/>.
    /// </summary>
    /// <param name="httpClientFactory">Factory de <see cref="HttpClient"/>.</param>
    public OidcConfigurationManagerProvider(IHttpClientFactory httpClientFactory)
    {
        _httpClientFactory = httpClientFactory ?? throw new ArgumentNullException(nameof(httpClientFactory));
    }

    /// <inheritdoc />
    public IConfigurationManager<OpenIdConnectConfiguration> GetConfigurationManager(
        ExternalIdentityProvider provider,
        OidcProviderOptions options)
    {
        ArgumentNullException.ThrowIfNull(options);

        if (string.IsNullOrWhiteSpace(options.MetadataAddress))
        {
            throw new InvalidOperationException($"MetadataAddress is not configured for external identity provider '{provider}'.");
        }

        return _managers.GetOrAdd(
            (provider, options.MetadataAddress),
            key => new ConfigurationManager<OpenIdConnectConfiguration>(
                key.MetadataAddress,
                new OpenIdConnectConfigurationRetriever(),
                new HttpDocumentRetriever(_httpClientFactory.CreateClient(HttpClientName)) { RequireHttps = true }));
    }
}
