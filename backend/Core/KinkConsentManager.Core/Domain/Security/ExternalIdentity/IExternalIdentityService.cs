namespace KinkConsentManager.Core.Domain.Security.ExternalIdentity;

/// <summary>
/// Facade de identidade externa: ponto único usado pelos serviços de conta para validar ID tokens de qualquer provedor.
/// </summary>
[Obsolete(ExternalIdentitySdkMigration.DomainMessage, DiagnosticId = ExternalIdentitySdkMigration.DiagnosticId)]
public interface IExternalIdentityService
{
    /// <summary>Provedores disponíveis (registrados e habilitados).</summary>
    IReadOnlyCollection<ExternalIdentityProvider> EnabledProviders { get; }

    /// <summary>Valida o ID token do provedor informado.</summary>
    /// <param name="provider">Provedor emissor.</param>
    /// <param name="idToken">ID token emitido pelo provedor.</param>
    /// <param name="cancellationToken">Token de cancelamento.</param>
    Task<ExternalIdentityValidationResult> ValidateAsync(
        ExternalIdentityProvider provider,
        string idToken,
        CancellationToken cancellationToken = default);
}
