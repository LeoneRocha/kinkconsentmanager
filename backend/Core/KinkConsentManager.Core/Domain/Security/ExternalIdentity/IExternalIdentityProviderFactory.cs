using System.Diagnostics.CodeAnalysis;

namespace KinkConsentManager.Core.Domain.Security.ExternalIdentity;

/// <summary>
/// Factory que resolve o <see cref="IExternalIdentityProviderAdapter"/> de cada provedor.
/// </summary>
[Obsolete(ExternalIdentitySdkMigration.DomainMessage, DiagnosticId = ExternalIdentitySdkMigration.DiagnosticId)]
public interface IExternalIdentityProviderFactory
{
    /// <summary>Provedores com adapter registrado e habilitados na configuração.</summary>
    IReadOnlyCollection<ExternalIdentityProvider> EnabledProviders { get; }

    /// <summary>Indica se existe adapter registrado para o provedor (habilitado ou não).</summary>
    /// <param name="provider">Provedor consultado.</param>
    bool IsRegistered(ExternalIdentityProvider provider);

    /// <summary>Resolve o adapter de um provedor registrado e habilitado.</summary>
    /// <param name="provider">Provedor desejado.</param>
    /// <param name="adapter">Adapter resolvido.</param>
    /// <returns><see langword="false"/> para <see cref="ExternalIdentityProvider.None"/>, não registrado ou desabilitado.</returns>
    bool TryCreate(
        ExternalIdentityProvider provider,
        [NotNullWhen(true)] out IExternalIdentityProviderAdapter? adapter);
}
