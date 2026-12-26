using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Options;
using KinkConsentManager.Core.Domain.Validators.Contact;
using KinkConsentManager.Core.Service.Cqrs.Contact.Commands;
using KinkConsentManager.Core.Service.Notifications;
using KinkConsentManager.Core.Service.Security;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Options;

namespace KinkConsentManager.Core.Service.API.DI;

/// <summary>
/// Categoria — Formulário público de contato e suporte (anti-bot, guarda em memória, sanitização,
/// e despacho de e-mail dedicado em texto simples).
/// </summary>
public static class ContactSupportExtensions
{
    /// <summary>Registra os serviços e validadores do formulário público de contato.</summary>
    /// <param name="services">Coleção de serviços.</param>
    /// <param name="configuration">Configuração da aplicação.</param>
    /// <returns>A própria coleção <paramref name="services"/>.</returns>
    public static IServiceCollection AddKcmContactSupport(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(services);
        ArgumentNullException.ThrowIfNull(configuration);

        services.AddSingleton<IValidateOptions<ContactSupportOptions>, ContactSupportOptionsValidator>();
        services.AddOptions<ContactSupportOptions>()
            .Bind(configuration.GetSection(ContactSupportOptions.SectionName))
            .ValidateOnStart();

        services.TryAddSingleton(TimeProvider.System);

        // Proteção anti-abuso (renderizador e processador de imagem ficam registrados para uso futuro, fora do envio)
        services.TryAddSingleton<IContactSubmissionGuard, ContactSubmissionGuard>();
        services.TryAddScoped<IContactChallengeService, ContactChallengeService>();
        services.TryAddScoped<IContactFingerprintService, ContactFingerprintService>();
        services.TryAddSingleton<IContactMarkdownRenderer, ContactMarkdownRenderer>();

        // Imagens: desativadas no envio; código mantido para religar quando houver anexo no Hub
        services.TryAddSingleton<IContactImageProcessor, ContactImageProcessor>();

        // Despacho de e-mail dedicado (decisão D7)
        services.TryAddScoped<IContactEmailDispatchService, ContactEmailDispatchService>();

        // Validador do DTO reutilizado pelo validador do comando CQRS
        services.TryAddScoped<ContactSubmissionRequestValidator>();
        services.TryAddScoped<ContactSubmissionProtectionDependencies>();

        return services;
    }
}
