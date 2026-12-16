using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Options;
using KinkConsentManager.Core.Service.Notifications;
using KinkConsentManager.Core.Service.Security;
using KinkConsentManager.Core.Service.Services;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using SmartCoreHub.Core.SDK.Client.Notifications.Abstractions;
using SmartCoreHub.Core.SDK.Client.Notifications.Extensions;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Resilience;
using SmartCoreHub.Core.SDK.Infrastructure.Resilience;
using SmartCoreHub.Core.SDK.Domain.Security.Protection;
using SmartCoreHub.Core.SDK.Service.Security.Protection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using SmartCoreHub.Core.SDK.Client.Notifications;

namespace KinkConsentManager.Core.Service.API.DI;

/// <summary>
/// Registra as dependências de ativação de conta, recuperação de senha e despacho de e-mail via SmartCoreHub.
/// </summary>
public static class AccountNotificationExtensions
{
    /// <summary>Caminho da seção do client de despacho do SmartCoreHub.</summary>
    public const string NotificationDispatchSectionPath = "SmartCoreHub:NotificationDispatch";

    /// <summary>Caminho da seção de política Polly do SmartCoreHub (<see cref="ResiliencePolicyConfig"/>).</summary>
    public const string ResiliencePolicySectionPath = "ResiliencePolicyConfig";

    /// <summary>
    /// Registra Options, geradores, <see cref="IAccountEmailDispatchService"/> e o client de despacho.
    /// O client real (<c>AddSmartCoreHubNotificationDispatch</c>) só é registrado quando
    /// <c>ServiceEndpointUrl</c> e <c>ApiKey</c> estão preenchidos; caso contrário usa
    /// <see cref="NullNotificationDispatchClient"/>.
    /// </summary>
    /// <param name="services">Coleção de serviços.</param>
    /// <param name="configuration">Configuração da aplicação.</param>
    /// <returns>A própria coleção para encadeamento.</returns>
    public static IServiceCollection AddAccountNotifications(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(services);
        ArgumentNullException.ThrowIfNull(configuration);

        services.Configure<AccountActivationOptions>(configuration.GetSection(AccountActivationOptions.SectionName));
        services.Configure<PasswordRecoveryOptions>(configuration.GetSection(PasswordRecoveryOptions.SectionName));
        services.Configure<ApplicationUrlsOptions>(configuration.GetSection(ApplicationUrlsOptions.SectionName));
        services.Configure<ResiliencePolicyConfig>(configuration.GetSection(ResiliencePolicySectionPath));
        services.AddSingleton<IResiliencePolicyConfig>(sp =>
            sp.GetRequiredService<IOptions<ResiliencePolicyConfig>>().Value);

        var dispatchSection = configuration.GetSection(NotificationDispatchSectionPath);
        if (IsNotificationDispatchConfigured(dispatchSection))
        {
            services.AddSmartCoreHubNotificationDispatch(dispatchSection);
        }
        else
        {
            services.AddSingleton<INotificationDispatchClient, NullNotificationDispatchClient>();
        }

        services.TryAddSingleton<IOpaqueTokenGenerator, OpaqueTokenGenerator>();
        services.TryAddSingleton<IRandomPasswordGenerator, RandomPasswordGenerator>();
        services.AddScoped<IAccountEmailDispatchService, AccountEmailDispatchService>();
        services.AddScoped<AuthenticationAccountDependencies>();
        services.AddScoped<AuthenticationAccountValidationDependencies>();

        return services;
    }

    private static bool IsNotificationDispatchConfigured(IConfigurationSection section) =>
        !string.IsNullOrWhiteSpace(section["ServiceEndpointUrl"]) && !string.IsNullOrWhiteSpace(section["ApiKey"]);
}
