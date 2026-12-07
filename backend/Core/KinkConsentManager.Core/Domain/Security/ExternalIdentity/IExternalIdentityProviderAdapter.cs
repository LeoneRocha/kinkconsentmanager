namespace KinkConsentManager.Core.Domain.Security.ExternalIdentity;

/// <summary>
/// Adapter de um provedor de identidade externa: converte o ID token do provedor no
/// <see cref="ExternalIdentityPrincipal"/> uniforme, descartando qualquer claim de perfil.
/// </summary>
[Obsolete(ExternalIdentitySdkMigration.DomainMessage, DiagnosticId = ExternalIdentitySdkMigration.DiagnosticId)]
public interface IExternalIdentityProviderAdapter
{
    /// <summary>Provedor atendido por este adapter.</summary>
    ExternalIdentityProvider Provider { get; }

    /// <summary>Valida o ID token e extrai apenas o identificador imutável.</summary>
    /// <param name="idToken">ID token emitido pelo provedor.</param>
    /// <param name="cancellationToken">Token de cancelamento.</param>
    Task<ExternalIdentityValidationResult> ValidateIdTokenAsync(
        string idToken,
        CancellationToken cancellationToken = default);
}
