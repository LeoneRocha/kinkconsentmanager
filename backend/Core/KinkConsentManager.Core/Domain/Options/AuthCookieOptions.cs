using Microsoft.AspNetCore.Http;

namespace KinkConsentManager.Core.Domain.Options;

/// <summary>
/// Opções de configuração do cookie <c>HttpOnly</c> que armazena o refresh token da sessão autenticada.
/// </summary>
[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (A.1 cookie HttpOnly de refresh token; destino sugerido: SmartCoreHub.Core.SDK.Service.API.Security). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
public sealed class AuthCookieOptions
{
    /// <summary>Nome da seção de configuração em <c>appsettings.json</c>.</summary>
    public const string SectionName = "AuthCookie";

    /// <summary>Nome padrão do cookie de refresh token.</summary>
    public const string DefaultCookieName = "kcm_refresh_token";

    /// <summary>Caminho HTTP padrão em que o navegador envia o cookie de refresh token.</summary>
    public const string DefaultPath = "/api/v1";

    /// <summary>Nome do cookie emitido nas respostas de autenticação e renovação.</summary>
    public string CookieName { get; set; } = DefaultCookieName;

    /// <summary>Caminho do cookie (padrão <c>/api/v1</c>).</summary>
    public string Path { get; set; } = DefaultPath;

    /// <summary>Domínio opcional do cookie (nulo para host-only ou subdomínio explícito).</summary>
    public string? Domain { get; set; }

    /// <summary>Exige transporte HTTPS para envio do cookie (padrão <c>true</c>).</summary>
    public bool Secure { get; set; } = true;

    /// <summary>Política <c>SameSite</c> aplicada ao cookie (padrão <see cref="SameSiteMode.Strict"/>).</summary>
    public SameSiteMode SameSite { get; set; } = SameSiteMode.Strict;

    /// <summary>
    /// Mantém ou omite o refresh token no corpo JSON da resposta (padrão <c>false</c> na Onda 8,
    /// restringindo o refresh token ao cookie <c>HttpOnly</c>).
    /// </summary>
    public bool ExposeRefreshTokenInBody { get; set; }
}
