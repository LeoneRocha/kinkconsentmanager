using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Security;
using KinkConsentManager.Core.Service.Security;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace KinkConsentManager.Core.Service.API.DI;

/// <summary>Registro da fundação de chaves (<c>KcmCrypto</c>) e das flags <c>KcmProtection</c>.</summary>
public static class KcmCryptoExtensions
{
    /// <summary>
    /// Registra <see cref="IVersionedKeyProvider"/> e <see cref="IIdentifierHasher"/> e vincula as opções.
    /// Falha rápido no startup quando alguma flag <c>KcmProtection</c> exige chaves e a configuração está incompleta;
    /// com todas as flags desligadas (padrão) nada é exigido e o comportamento legado é preservado.
    /// </summary>
    public static IServiceCollection AddKcmCrypto(this IServiceCollection services, IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(services);
        ArgumentNullException.ThrowIfNull(configuration);

        var cryptoSection = configuration.GetSection(KcmCryptoOptions.SectionName);
        var protectionSection = configuration.GetSection(KcmProtectionOptions.SectionName);
        services.Configure<KcmCryptoOptions>(cryptoSection);
        services.Configure<KcmProtectionOptions>(protectionSection);
        services.AddSingleton<IVersionedKeyProvider, ConfigurationVersionedKeyProvider>();
        services.AddSingleton<IIdentifierHasher, IdentifierHasher>();
        services.AddSingleton<EnvelopePayloadCipher>();
        services.AddSingleton<IProfilePayloadProtector, ProfilePayloadProtector>();

        var protection = protectionSection.Get<KcmProtectionOptions>() ?? new KcmProtectionOptions();
        if (protection.RequiresKeys)
        {
            var crypto = cryptoSection.Get<KcmCryptoOptions>() ?? new KcmCryptoOptions();
            new ConfigurationVersionedKeyProvider(Microsoft.Extensions.Options.Options.Create(crypto))
                .ValidateConfiguration();
        }

        return services;
    }
}
