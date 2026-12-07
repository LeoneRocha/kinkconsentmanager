using KinkConsentManager.Core.Domain.Security.ExternalIdentity;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace KinkConsentManager.Core.Infrastructure.Security.ExternalIdentity;

/// <summary>
/// Registro do módulo de identidade externa (OIDC) no contêiner de DI.
/// </summary>
[Obsolete(ExternalIdentitySdkMigration.InfrastructureMessage, DiagnosticId = ExternalIdentitySdkMigration.DiagnosticId)]
public static class ExternalIdentityServiceCollectionExtensions
{
    /// <summary>
    /// Registra opções (<see cref="ExternalIdentityOptions.SectionName"/>), cache de metadados OIDC, factory e facade.
    /// Encadeie <see cref="ExternalIdentityBuilder.AddGoogle"/> (ou <see cref="ExternalIdentityBuilder.AddProvider{TAdapter}"/>)
    /// para habilitar provedores.
    /// </summary>
    /// <param name="services">Coleção de serviços.</param>
    /// <param name="configuration">Configuração da aplicação.</param>
    [Obsolete(
        "Migrado para SmartCoreHub.Core.SDK: use services.AddSmartCoreHubExternalIdentity(configuration).AddGoogle() "
        + "(SmartCoreHub.Core.SDK.Infrastructure.Security.ExternalIdentity).",
        DiagnosticId = ExternalIdentitySdkMigration.DiagnosticId)]
    public static ExternalIdentityBuilder AddKcmExternalIdentity(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(services);
        ArgumentNullException.ThrowIfNull(configuration);

        services.AddOptions<ExternalIdentityOptions>()
            .Bind(configuration.GetSection(ExternalIdentityOptions.SectionName));

        services.AddHttpClient(OidcConfigurationManagerProvider.HttpClientName, client =>
            client.Timeout = TimeSpan.FromSeconds(10));

        services.TryAddSingleton<IOidcConfigurationManagerProvider, OidcConfigurationManagerProvider>();
        services.TryAddSingleton<IExternalIdentityProviderFactory, ExternalIdentityProviderFactory>();
        services.TryAddSingleton<IExternalIdentityService, ExternalIdentityService>();

        return new ExternalIdentityBuilder(services);
    }
}
