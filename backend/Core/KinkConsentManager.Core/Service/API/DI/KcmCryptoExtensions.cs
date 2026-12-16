using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Security;
using KinkConsentManager.Core.Service.Security;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using SmartCoreHub.Core.SDK.Domain.Security.Protection;
using SmartCoreHub.Core.SDK.Service.Security.Protection;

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

        // Primitivas do SDK com a seção e o formato de envelope do KCM (KCM1 / kcm): os dados já gravados
        // continuam legíveis. A validação das chaves (fail-fast) acontece no registro.
        services.AddSmartCoreHubDataProtectionKeyRing(
            configuration,
            KcmCryptoConventions.SectionName,
            KcmCryptoConventions.ConfigureEnvelope);
        services.AddSingleton<IProfilePayloadProtector, ProfilePayloadProtector>();
        services.AddSingleton<IChecklistPayloadProtector, ChecklistPayloadProtector>();
        services.AddSingleton<IUserIdentityProtectionService, UserIdentityProtectionService>();

        return services;
    }
}
