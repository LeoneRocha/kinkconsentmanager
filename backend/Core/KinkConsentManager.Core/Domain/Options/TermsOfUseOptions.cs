using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Models;

namespace KinkConsentManager.Core.Domain.Options;

/// <summary>
/// Opções de versionamento dos Termos de Uso da plataforma (<c>TermsOfUse</c>).
/// </summary>
public sealed class TermsOfUseOptions
{
    /// <summary>Nome da seção de configuração em <c>appsettings.json</c>.</summary>
    public const string SectionName = "TermsOfUse";

    /// <summary>Versão padrão vigente dos Termos de Uso.</summary>
    public const string DefaultVersion = "1.1.0";

    /// <summary>Indica se o aceite explícito dos Termos de Uso está habilitado globalmente.</summary>
    public bool Enabled { get; set; } = true;

    /// <summary>Versão vigente: a única que novos aceites e cadastros podem gravar.</summary>
    public string CurrentVersion { get; set; } = DefaultVersion;

    /// <summary>
    /// Versão mínima exigida: quem aceitou uma versão igual ou superior segue sem novo aceite.
    /// Ausente, vale a <see cref="CurrentVersion"/> (todos precisam aceitar a vigente).
    /// </summary>
    public string? MinimumRequiredVersion { get; set; }

    /// <summary>Versão vigente resolvida; <see cref="TermsConsentVersionType.None"/> se inválida.</summary>
    public TermsConsentVersionType ResolveCurrentVersion() =>
        TermsVersions.TryParse(CurrentVersion, out var version) ? version : TermsConsentVersionType.None;

    /// <summary>Versão mínima exigida resolvida (a vigente quando não configurada); <see cref="TermsConsentVersionType.None"/> se inválida.</summary>
    public TermsConsentVersionType ResolveMinimumRequiredVersion()
    {
        if (string.IsNullOrWhiteSpace(MinimumRequiredVersion))
        {
            return ResolveCurrentVersion();
        }

        return TermsVersions.TryParse(MinimumRequiredVersion, out var version) ? version : TermsConsentVersionType.None;
    }
}
