using KinkConsentManager.Core.Domain.Security.ExternalIdentity;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace KinkConsentManager.Core.Infrastructure.Security.ExternalIdentity;

/// <summary>
/// Builder fluente para registrar provedores de identidade externa (um adapter por provedor).
/// </summary>
[Obsolete(ExternalIdentitySdkMigration.InfrastructureMessage, DiagnosticId = ExternalIdentitySdkMigration.DiagnosticId)]
public sealed class ExternalIdentityBuilder
{
    /// <summary>
    /// Inicializa uma nova instância de <see cref="ExternalIdentityBuilder"/>.
    /// </summary>
    /// <param name="services">Coleção de serviços.</param>
    public ExternalIdentityBuilder(IServiceCollection services)
    {
        Services = services ?? throw new ArgumentNullException(nameof(services));
    }

    /// <summary>Coleção de serviços.</summary>
    public IServiceCollection Services { get; }

    /// <summary>
    /// Registra um adapter para o provedor e, opcionalmente, valores padrão aplicados após o bind da configuração.
    /// </summary>
    /// <typeparam name="TAdapter">Adapter do provedor.</typeparam>
    /// <param name="provider">Provedor atendido.</param>
    /// <param name="configureDefaults">Defaults aplicados às opções do provedor (ex.: metadata e issuers).</param>
    [Obsolete(ExternalIdentitySdkMigration.InfrastructureMessage, DiagnosticId = ExternalIdentitySdkMigration.DiagnosticId)]
    public ExternalIdentityBuilder AddProvider<TAdapter>(
        ExternalIdentityProvider provider,
        Action<OidcProviderOptions>? configureDefaults = null)
        where TAdapter : class, IExternalIdentityProviderAdapter
    {
        if (provider == ExternalIdentityProvider.None)
        {
            throw new ArgumentOutOfRangeException(nameof(provider), provider, "Provider None cannot be registered.");
        }

        Services.TryAddEnumerable(ServiceDescriptor.Singleton<IExternalIdentityProviderAdapter, TAdapter>());

        Services.PostConfigure<ExternalIdentityOptions>(options =>
        {
            if (!options.Providers.TryGetValue(provider, out var providerOptions))
            {
                providerOptions = new OidcProviderOptions();
                options.Providers[provider] = providerOptions;
            }

            configureDefaults?.Invoke(providerOptions);
        });

        return this;
    }

    /// <summary>Registra o Google (<see cref="GoogleIdTokenAdapter"/>) com os defaults de <see cref="GoogleOidcDefaults"/>.</summary>
    /// <param name="configure">Ajustes adicionais após os defaults.</param>
    [Obsolete(ExternalIdentitySdkMigration.InfrastructureMessage, DiagnosticId = ExternalIdentitySdkMigration.DiagnosticId)]
    public ExternalIdentityBuilder AddGoogle(Action<OidcProviderOptions>? configure = null) =>
        AddProvider<GoogleIdTokenAdapter>(ExternalIdentityProvider.Google, options =>
        {
            GoogleOidcDefaults.Apply(options);
            configure?.Invoke(options);
        });
}
