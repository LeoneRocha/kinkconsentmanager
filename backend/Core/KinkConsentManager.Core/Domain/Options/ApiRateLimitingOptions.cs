namespace KinkConsentManager.Core.Domain.Options;

/// <summary>
/// Identificadores das políticas nomeadas de rate limiting gerenciadas pela API.
/// </summary>
[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (A.4 rate limiting nomeado por IP; destino sugerido: SmartCoreHub.Core.SDK.Service.API.RateLimiting). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
public enum ApiRateLimitPolicyType
{
    /// <summary>Política aplicada aos endpoints públicos de autenticação e recuperação de conta.</summary>
    Auth = 1,

    /// <summary>Política aplicada à leitura pública de checklists compartilhados por token.</summary>
    SharedPublic = 2
}

/// <summary>
/// Nomes das políticas de rate limiting gerenciadas pela API para uso em atributos <c>[EnableRateLimiting]</c>.
/// </summary>
[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (A.4 rate limiting nomeado por IP; destino sugerido: SmartCoreHub.Core.SDK.Service.API.RateLimiting). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
public static class ApiRateLimitPolicies
{
    /// <summary>Política aplicada aos endpoints públicos de autenticação e recuperação de conta.</summary>
    public const string Auth = "auth";

    /// <summary>Política aplicada à leitura pública de checklists compartilhados por token.</summary>
    public const string SharedPublic = "shared-public";

    /// <summary>
    /// Resolve o nome ASP.NET Core da política correspondente ao valor de <see cref="ApiRateLimitPolicyType"/>.
    /// </summary>
    /// <param name="policy">Tipo enumerado da política.</param>
    /// <returns>Nome da política registrado no <c>RateLimiter</c>.</returns>
    /// <exception cref="ArgumentOutOfRangeException">Lançada quando o tipo informado não é suportado.</exception>
    public static string GetPolicyName(ApiRateLimitPolicyType policy) => policy switch
    {
        ApiRateLimitPolicyType.Auth => Auth,
        ApiRateLimitPolicyType.SharedPublic => SharedPublic,
        _ => throw new ArgumentOutOfRangeException(nameof(policy), policy, "Unsupported rate limit policy.")
    };
}

/// <summary>
/// Configurações das políticas nomeadas de rate limiting (<c>RateLimiting</c>).
/// </summary>
[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (A.4 rate limiting nomeado por IP; destino sugerido: SmartCoreHub.Core.SDK.Service.API.RateLimiting). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
public sealed class ApiRateLimitingOptions
{
    /// <summary>Nome da seção de configuração em <c>appsettings.json</c>.</summary>
    public const string SectionName = "RateLimiting";

    /// <summary>Lista genérica de configurações por política enumerada em <see cref="ApiRateLimitPolicyType"/>.</summary>
    public List<EndpointRateLimitPolicyOptions> Policies { get; set; } = [];
}

/// <summary>
/// Parâmetros de janela fixa para uma política individual de rate limiting.
/// </summary>
[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (A.4 rate limiting nomeado por IP; destino sugerido: SmartCoreHub.Core.SDK.Service.API.RateLimiting). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
public sealed class EndpointRateLimitPolicyOptions
{
    /// <summary>Identificador enumerado da política à qual estes parâmetros se aplicam.</summary>
    public ApiRateLimitPolicyType Policy { get; set; }

    /// <summary>Indica se a política está habilitada.</summary>
    public bool Enabled { get; set; } = true;

    /// <summary>Quantidade máxima de requisições permitidas por janela e por IP.</summary>
    public int PermitLimit { get; set; }

    /// <summary>Duração da janela fixa em segundos.</summary>
    public int WindowSeconds { get; set; } = 60;
}
