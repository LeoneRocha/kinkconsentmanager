namespace KinkConsentManager.Core.Domain.Options;

/// <summary>
/// Opções de versionamento dos Termos de Uso da plataforma (<c>TermsOfUse</c>).
/// </summary>
public sealed class TermsOfUseOptions
{
    /// <summary>Nome da seção de configuração em <c>appsettings.json</c>.</summary>
    public const string SectionName = "TermsOfUse";

    /// <summary>Versão padrão vigente dos Termos de Uso.</summary>
    public const string DefaultVersion = "1.0.0";

    /// <summary>Indica se o aceite explícito dos Termos de Uso está habilitado globalmente.</summary>
    public bool Enabled { get; set; } = true;

    /// <summary>Versão atual exigida para novas contas e validações de aceite.</summary>
    public string CurrentVersion { get; set; } = DefaultVersion;
}
