namespace KinkConsentManager.Core.Domain.Options;

/// <summary>
/// Configuração do esquema OpenID Connect da Microsoft (<c>Authentication:Microsoft</c>).
/// Quando <c>ClientId</c> ou <c>ClientSecret</c> não estão preenchidos, o provedor permanece desabilitado sem quebrar o startup.
/// </summary>
[Obsolete(
    "Migrar para SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity.MicrosoftOidcAuthenticationOptions ao publicar a próxima versão do SDK.",
    DiagnosticId = "KCMEXT003")]
public sealed class MicrosoftOidcAuthenticationOptions
{
    /// <summary>Seção de configuração.</summary>
    public const string SectionName = "Authentication:Microsoft";

    /// <summary>Nome do esquema OIDC registrado para a Microsoft.</summary>
    public const string SchemeName = "Microsoft";

    /// <summary>Esquema temporário de cookie usado apenas entre o callback OIDC e a troca pelo código opaco.</summary>
    public const string ExternalCookieScheme = "External.Microsoft";

    /// <summary>Rota padrão de callback do middleware OpenID Connect da Microsoft.</summary>
    public const string DefaultCallbackPath = "/signin-microsoft";

    /// <summary>Permite desabilitar explicitamente mesmo com credenciais presentes.</summary>
    public bool? Enabled { get; set; }

    /// <summary>Application (client) ID do App Registration no Microsoft Entra ID.</summary>
    public string ClientId { get; set; } = string.Empty;

    /// <summary>Client secret gerado no Microsoft Entra ID.</summary>
    public string ClientSecret { get; set; } = string.Empty;

    /// <summary>Caminho relativo de callback (padrão <c>/signin-microsoft</c>).</summary>
    public string CallbackPath { get; set; } = DefaultCallbackPath;

    /// <summary>Indica se o provedor Microsoft está habilitado e possui ClientId e ClientSecret configurados.</summary>
    public bool IsConfigured =>
        Enabled != false &&
        !string.IsNullOrWhiteSpace(ClientId) &&
        !string.IsNullOrWhiteSpace(ClientSecret);
}
