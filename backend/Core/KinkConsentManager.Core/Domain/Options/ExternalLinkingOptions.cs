namespace KinkConsentManager.Core.Domain.Options;

/// <summary>
/// Opções do vínculo de identidades externas na conta autenticada (seção <c>Authentication:ExternalLinking</c>).
/// Não altera o fluxo de login.
/// </summary>
public sealed class ExternalLinkingOptions
{
    /// <summary>Nome da seção de configuração em <c>appsettings.json</c>.</summary>
    public const string SectionName = "Authentication:ExternalLinking";

    /// <summary>
    /// Quando <c>true</c>, a conta pode vincular mais de um provedor. Padrão <c>false</c>
    /// (variável de ambiente <c>Authentication__ExternalLinking__MultipleProvidersEnabled</c>).
    /// </summary>
    public bool MultipleProvidersEnabled { get; set; }
}
