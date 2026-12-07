namespace KinkConsentManager.Core.Domain.Options;

/// <summary>
/// Configuração da policy de rate limiting dos endpoints de identidade externa (seção <c>RateLimiting:ExternalAuth</c>).
/// </summary>
[Obsolete(
    "Migrar para SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity.ExternalAuthRateLimitOptions ao publicar a próxima versão do SDK.",
    DiagnosticId = "KCMEXT003")]
public sealed class ExternalAuthRateLimitOptions
{
    /// <summary>Nome da seção de configuração.</summary>
    public const string SectionName = "RateLimiting:ExternalAuth";

    /// <summary>Nome da policy aplicada via <c>[EnableRateLimiting]</c>.</summary>
    public const string PolicyName = "external-auth";

    /// <summary>Habilita a policy (desabilitada ⇒ sem limite).</summary>
    public bool Enabled { get; set; } = true;

    /// <summary>Requisições permitidas por janela e por IP.</summary>
    public int PermitLimit { get; set; } = 10;

    /// <summary>Duração da janela fixa em segundos.</summary>
    public int WindowSeconds { get; set; } = 60;
}
