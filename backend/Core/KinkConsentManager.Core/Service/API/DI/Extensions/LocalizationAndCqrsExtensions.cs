using FluentValidation;
using KinkConsentManager.Core.Domain.Validators.Authentication;
using KinkConsentManager.Core.Infrastructure.Data;
using KinkConsentManager.Core.Service.Localization;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using SmartCoreHub.Core.SDK.Application.Cqrs.MediatR;
using SmartCoreHub.Core.SDK.Domain.Interfaces;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Localization;
using SmartCoreHub.Core.SDK.Infrastructure.DependencyInjection;
using SmartCoreHub.Core.SDK.Service.DependenciesCollection.Extensions;

namespace KinkConsentManager.Core.Service.API.DI;

/// <summary>
/// Categoria 3 — Localização de mensagens funcionais, FluentValidation e barramento CQRS (MediatRAdapter).
/// </summary>
public static class LocalizationAndCqrsExtensions
{
    /// <summary>
    /// Registra recursos de localização (<c>pt-BR</c>, <c>en-US</c>, <c>es-ES</c>), serviços de tradução de mensagens/erros,
    /// validadores FluentValidation do assembly e o adaptador CQRS do SmartCoreHub.Core.SDK.
    /// </summary>
    /// <param name="services">Coleção de serviços.</param>
    /// <param name="configuration">Configuração da aplicação.</param>
    /// <returns>A própria coleção <paramref name="services"/>.</returns>
    public static IServiceCollection AddKcmLocalizationValidationAndCqrs(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(services);
        ArgumentNullException.ThrowIfNull(configuration);

        // Localização centralizada de mensagens funcionais (seção Localization:FunctionalMessages)
        services.AddSmartCoreHubFunctionalMessages(
            options => configuration.GetSection("Localization:FunctionalMessages").Bind(options),
            typeof(KinkConsentManagerDbContext).Assembly,
            "KinkConsentManager.Core.Infrastructure.Localization.Resources");
        services.AddScoped<IValidationMessageService, ValidationMessageService>();
        services.AddScoped<IErrorGetLocalizationService>(sp =>
            (ValidationMessageService)sp.GetRequiredService<IValidationMessageService>());

        // Validadores de DTOs (FluentValidation) e dispatcher CQRS (MediatRAdapter do SDK)
        services.AddValidatorsFromAssemblyContaining<RegisterUserKinkRequestValidator>();
        services.AddSmartCoreHubMediatRAdapter(typeof(WebApplicationBuilderServicesConfigure).Assembly);

        return services;
    }
}
