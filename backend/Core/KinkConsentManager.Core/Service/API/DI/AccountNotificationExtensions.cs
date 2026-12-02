using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Options;
using KinkConsentManager.Core.Service.Notifications;
using KinkConsentManager.Core.Service.Security;
using KinkConsentManager.Core.Service.Services;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using SmartCoreHub.Core.SDK.Client.Notifications;
using SmartCoreHub.Core.SDK.Client.Notifications.Abstractions;
using SmartCoreHub.Core.SDK.Client.Notifications.Extensions;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Security;

namespace KinkConsentManager.Core.Service.API.DI;

/// <summary>
/// Registra as dependências de ativação de conta, recuperação de senha e despacho de e-mail via SmartCoreHub.
/// </summary>
public static class AccountNotificationExtensions
{
    /// <summary>Caminho da seção do client de despacho do SmartCoreHub.</summary>
    public const string NotificationDispatchSectionPath = "SmartCoreHub:NotificationDispatch";

    /// <summary>
    /// Registra Options, geradores, <see cref="IAccountEmailDispatchService"/> e o client de despacho.
    /// O client real (<c>AddSmartCoreHubNotificationDispatch</c>) só é registrado quando <c>BaseUrl</c> e
    /// <c>ApiKey</c> estão preenchidos; caso contrário usa <see cref="NullNotificationDispatchClient"/>.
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

        var dispatchSection = configuration.GetSection(NotificationDispatchSectionPath);
        if (IsNotificationDispatchConfigured(dispatchSection))
        {
            services.AddSmartCoreHubNotificationDispatch(dispatchSection);

            // Contorno para SmartCoreHub.Core.SDK 20261202.1548.0 (PR 175 — anterior ao PR 176 com [ActivatorUtilitiesConstructor]):
            // NotificationDispatchClient expõe dois construtores públicos (HttpClient, options) e (HttpClient, options, ICryptoService),
            // o que torna ambígua a criação do typed client por ActivatorUtilities ("Multiple constructors accepting all given argument types").
            // Reaproveita o HttpClient nomeado já configurado (BaseAddress/Timeout) pela extensão do SDK e escolhe
            // explicitamente o construtor com ICryptoService (necessário para ApplicationCipher).
            services.AddTransient<INotificationDispatchClient>(sp => new NotificationDispatchClient(
                sp.GetRequiredService<IHttpClientFactory>().CreateClient(nameof(INotificationDispatchClient)),
                sp.GetRequiredService<NotificationDispatchClientOptions>(),
                sp.GetRequiredService<ICryptoService>()));
        }
        else
        {
            services.AddSingleton<INotificationDispatchClient, NullNotificationDispatchClient>();
        }

        services.AddSingleton<IActivationTokenGenerator, ActivationTokenGenerator>();
        services.AddSingleton<ITemporaryPasswordGenerator, TemporaryPasswordGenerator>();
        services.AddScoped<IAccountEmailDispatchService, AccountEmailDispatchService>();
        services.AddScoped<AuthenticationAccountDependencies>();
        services.AddScoped<AuthenticationAccountValidationDependencies>();

        return services;
    }

    private static bool IsNotificationDispatchConfigured(IConfigurationSection section) =>
        !string.IsNullOrWhiteSpace(section["BaseUrl"]) && !string.IsNullOrWhiteSpace(section["ApiKey"]);
}
