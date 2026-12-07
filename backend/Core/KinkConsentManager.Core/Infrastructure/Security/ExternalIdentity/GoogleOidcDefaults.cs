using KinkConsentManager.Core.Domain.Security.ExternalIdentity;

namespace KinkConsentManager.Core.Infrastructure.Security.ExternalIdentity;

/// <summary>
/// Valores padrão do Google Identity (OIDC).
/// </summary>
[Obsolete(ExternalIdentitySdkMigration.InfrastructureMessage, DiagnosticId = ExternalIdentitySdkMigration.DiagnosticId)]
public static class GoogleOidcDefaults
{
    /// <summary>Documento de descoberta OIDC do Google.</summary>
    public const string MetadataAddress = "https://accounts.google.com/.well-known/openid-configuration";

    /// <summary>Emissores aceitos pelo Google (com e sem esquema).</summary>
    public static readonly IReadOnlyList<string> ValidIssuers = ["accounts.google.com", "https://accounts.google.com"];

    /// <summary>Preenche <c>MetadataAddress</c> e <c>ValidIssuers</c> quando ausentes na configuração.</summary>
    /// <param name="options">Opções do provedor.</param>
    public static void Apply(OidcProviderOptions options)
    {
        ArgumentNullException.ThrowIfNull(options);

        if (string.IsNullOrWhiteSpace(options.MetadataAddress))
        {
            options.MetadataAddress = MetadataAddress;
        }

        if (options.ValidIssuers.Length == 0)
        {
            options.ValidIssuers = [.. ValidIssuers];
        }
    }
}
