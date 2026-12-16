using SmartCoreHub.Core.SDK.Service.API.Authentication.Cookies;

namespace KinkConsentManager.Core.Domain.Options;

/// <summary>
/// Opções do cookie de refresh token do KCM sobre o <see cref="AuthCookieOptions"/> do SDK. Mantém o nome
/// <c>kcm_refresh_token</c> (sessões ativas) e continua lendo a chave legada <c>AuthCookie:Secure</c>.
/// </summary>
public sealed class KcmAuthCookieOptions : AuthCookieOptions
{
    /// <summary>Nome do cookie usado pelo KCM.</summary>
    public const string KcmCookieName = "kcm_refresh_token";

    /// <summary>Inicializa as opções com o nome de cookie do KCM.</summary>
    public KcmAuthCookieOptions()
        : base(KcmCookieName)
    {
    }

    /// <summary>
    /// Chave legada de <c>appsettings.json</c>, mantida para compatibilidade. O SDK grava o cookie sempre como
    /// <c>Secure</c> (regra Sonar S2092), que é o valor configurado hoje.
    /// </summary>
    public bool Secure { get; set; } = true;
}
