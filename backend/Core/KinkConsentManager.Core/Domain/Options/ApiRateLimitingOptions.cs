using SmartCoreHub.Core.SDK.Service.API.DI.Security.Options;

namespace KinkConsentManager.Core.Domain.Options;

/// <summary>Políticas de rate limiting do KCM (valor da chave <c>Policy</c> em <c>RateLimiting:Policies</c>).</summary>
public enum ApiRateLimitPolicyType
{
    /// <summary>Endpoints de autenticação.</summary>
    Auth = 1,

    /// <summary>Endpoints públicos de checklist compartilhado.</summary>
    SharedPublic = 2
}

/// <summary>Nomes das políticas usados em <c>[EnableRateLimiting]</c> e os limites padrão do KCM.</summary>
public static class ApiRateLimitPolicies
{
    /// <summary>Política de autenticação.</summary>
    public const string Auth = "auth";

    /// <summary>Política dos endpoints públicos compartilhados.</summary>
    public const string SharedPublic = "shared-public";

    /// <summary>Limites padrão (10 e 30 requisições por 60 s por IP), sobrescrevíveis por configuração.</summary>
    public static IReadOnlyList<NamedRateLimitPolicyDescriptor> Defaults { get; } =
    [
        new(Auth, 10, 60),
        new(SharedPublic, 30, 60)
    ];

    /// <summary>Converte o tipo configurado no nome da política.</summary>
    /// <param name="policy">Tipo da política.</param>
    /// <returns>Nome registrado no rate limiter.</returns>
    public static string GetPolicyName(ApiRateLimitPolicyType policy) => policy switch
    {
        ApiRateLimitPolicyType.Auth => Auth,
        ApiRateLimitPolicyType.SharedPublic => SharedPublic,
        _ => throw new ArgumentOutOfRangeException(nameof(policy), policy, "Unsupported rate limit policy.")
    };
}

/// <summary>
/// Item de <c>RateLimiting:Policies</c> no formato do KCM. A chave legada <c>Policy</c> (<c>Auth</c>,
/// <c>SharedPublic</c>) preenche o <see cref="NamedRateLimitPolicyOptions.Name"/> usado pelo SDK, sem mudar o
/// <c>appsettings.json</c>.
/// </summary>
public sealed class KcmRateLimitPolicyOptions : NamedRateLimitPolicyOptions
{
    /// <summary>Política configurada (chave legada <c>Policy</c>).</summary>
    public ApiRateLimitPolicyType Policy
    {
        get => Name switch
        {
            ApiRateLimitPolicies.Auth => ApiRateLimitPolicyType.Auth,
            ApiRateLimitPolicies.SharedPublic => ApiRateLimitPolicyType.SharedPublic,
            _ => default
        };
        set => Name = ApiRateLimitPolicies.GetPolicyName(value);
    }
}
