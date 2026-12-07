using KinkConsentManager.Core.Domain.Security.ExternalIdentity;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace KinkConsentManager.Core.Infrastructure.Security.ExternalIdentity;

/// <summary>
/// Adapter do Google Identity: valida o ID token (GIS) e retorna somente o <c>sub</c>.
/// As claims <c>email</c>, <c>name</c> e <c>picture</c> são ignoradas.
/// </summary>
[Obsolete(ExternalIdentitySdkMigration.InfrastructureMessage, DiagnosticId = ExternalIdentitySdkMigration.DiagnosticId)]
public sealed class GoogleIdTokenAdapter : OidcIdTokenAdapterBase
{
    /// <summary>
    /// Inicializa uma nova instância de <see cref="GoogleIdTokenAdapter"/>.
    /// </summary>
    public GoogleIdTokenAdapter(
        IOptionsMonitor<ExternalIdentityOptions> options,
        IOidcConfigurationManagerProvider configurationManagerProvider,
        ILogger<GoogleIdTokenAdapter> logger)
        : base(options, configurationManagerProvider, logger)
    {
    }

    /// <inheritdoc />
    public override ExternalIdentityProvider Provider => ExternalIdentityProvider.Google;
}
