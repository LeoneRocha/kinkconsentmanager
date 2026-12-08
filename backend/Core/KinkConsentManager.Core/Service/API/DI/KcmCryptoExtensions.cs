using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Security;
using KinkConsentManager.Core.Service.Security;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace KinkConsentManager.Core.Service.API.DI;

/// <summary>Registro da fundação de chaves (<c>KcmCrypto</c>) e dos protetores de payload <c>KCM1</c>.</summary>
public static class KcmCryptoExtensions
{
    /// <summary>
    /// Registra <see cref="IVersionedKeyProvider"/>, <see cref="IIdentifierHasher"/>,
    /// <see cref="IProfilePayloadProtector"/>, <see cref="IChecklistPayloadProtector"/> e
    /// <see cref="IUserIdentityProtectionService"/>, e valida as chaves <c>KcmCrypto</c> no startup (fail-fast).
    /// </summary>
    public static IServiceCollection AddKcmCrypto(this IServiceCollection services, IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(services);
        ArgumentNullException.ThrowIfNull(configuration);

        var cryptoSection = configuration.GetSection(KcmCryptoOptions.SectionName);
        services.Configure<KcmCryptoOptions>(cryptoSection);
        services.AddSingleton<IVersionedKeyProvider, ConfigurationVersionedKeyProvider>();
        services.AddSingleton<IIdentifierHasher, IdentifierHasher>();
        services.AddSingleton<EnvelopePayloadCipher>();
        services.AddSingleton<IProfilePayloadProtector, ProfilePayloadProtector>();
        services.AddSingleton<IChecklistPayloadProtector, ChecklistPayloadProtector>();
        services.AddSingleton<IUserIdentityProtectionService, UserIdentityProtectionService>();

        var crypto = cryptoSection.Get<KcmCryptoOptions>() ?? new KcmCryptoOptions();
        new ConfigurationVersionedKeyProvider(Microsoft.Extensions.Options.Options.Create(crypto))
            .ValidateConfiguration();

        return services;
    }
}
