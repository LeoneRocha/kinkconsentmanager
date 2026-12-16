using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Options;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Options;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;

namespace KinkConsentManager.Core.Service.API.Security;

/// <summary>
/// Gerencia o ciclo de vida do cookie <c>HttpOnly</c> de refresh token e a sanitização das respostas JSON.
/// </summary>
/// <remarks>
/// WARNING: MIGRATE TO SmartCoreHub.Core.SDK — Candidato à extração/migração futura para o pacote <c>SmartCoreHub.Core.SDK</c>
/// (junto com <see cref="IAuthCookieService"/> e <see cref="AuthCookieOptions"/>) para reúso transversal em outras APIs.
/// </remarks>
[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (A.1 cookie HttpOnly de refresh token; destino sugerido: SmartCoreHub.Core.SDK.Service.API.Security). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
public sealed class AuthCookieService : IAuthCookieService
{
    private readonly AuthCookieOptions _options;
    private readonly IHttpContextAccessor? _httpContextAccessor;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="AuthCookieService"/>.
    /// </summary>
    /// <param name="options">Opções configuradas para o cookie de refresh token.</param>
    /// <param name="httpContextAccessor">Acessor opcional do contexto HTTP atual para leitura/escrita em handlers de aplicação.</param>
    public AuthCookieService(
        IOptions<AuthCookieOptions> options,
        IHttpContextAccessor? httpContextAccessor = null)
    {
        ArgumentNullException.ThrowIfNull(options);
        _options = options.Value ?? new AuthCookieOptions();
        _httpContextAccessor = httpContextAccessor;
    }

    /// <inheritdoc />
    public string CookieName =>
        string.IsNullOrWhiteSpace(_options.CookieName)
            ? AuthCookieOptions.DefaultCookieName
            : _options.CookieName.Trim();

    /// <inheritdoc />
    public bool ExposeRefreshTokenInBody => _options.ExposeRefreshTokenInBody;

    /// <inheritdoc />
    public void SetRefreshTokenCookie(string refreshToken, DateTime expiresAtUtc)
    {
        var httpResponse = _httpContextAccessor?.HttpContext?.Response;
        if (httpResponse is not null)
        {
            SetRefreshTokenCookie(httpResponse, refreshToken, expiresAtUtc);
        }
    }

    /// <inheritdoc />
    public void SetRefreshTokenCookie(HttpResponse response, string refreshToken, DateTime expiresAtUtc)
    {
        ArgumentNullException.ThrowIfNull(response);

        if (string.IsNullOrWhiteSpace(refreshToken))
        {
            return;
        }

        var utcExpiry = expiresAtUtc.Kind == DateTimeKind.Utc
            ? expiresAtUtc
            : expiresAtUtc.ToUniversalTime();
        var maxAge = utcExpiry - DateTime.UtcNow;
        if (maxAge < TimeSpan.Zero)
        {
            maxAge = TimeSpan.Zero;
        }

        var cookieOptions = BuildBaseCookieOptions();
        cookieOptions.Expires = new DateTimeOffset(utcExpiry, TimeSpan.Zero);
        cookieOptions.MaxAge = maxAge;

        response.Cookies.Append(CookieName, refreshToken.Trim(), cookieOptions);
    }

    /// <inheritdoc />
    public string? ReadRefreshToken()
    {
        var httpRequest = _httpContextAccessor?.HttpContext?.Request;
        return httpRequest is null ? null : ReadRefreshToken(httpRequest);
    }

    /// <inheritdoc />
    public string? ReadRefreshToken(HttpRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);

        if (!request.Cookies.TryGetValue(CookieName, out var rawValue) ||
            string.IsNullOrWhiteSpace(rawValue))
        {
            return null;
        }

        return rawValue.Trim();
    }

    /// <inheritdoc />
    public void ClearRefreshTokenCookie()
    {
        var httpResponse = _httpContextAccessor?.HttpContext?.Response;
        if (httpResponse is not null)
        {
            ClearRefreshTokenCookie(httpResponse);
        }
    }

    /// <inheritdoc />
    public void ClearRefreshTokenCookie(HttpResponse response)
    {
        ArgumentNullException.ThrowIfNull(response);

        response.Cookies.Delete(CookieName, BuildBaseCookieOptions());
    }

    /// <inheritdoc />
    public LoginResponseDto SanitizeLoginResponse(LoginResponseDto dto)
    {
        ArgumentNullException.ThrowIfNull(dto);
        return ExposeRefreshTokenInBody ? dto : dto with { RefreshToken = string.Empty };
    }

    /// <inheritdoc />
    public ExternalLoginResponseDto SanitizeExternalLoginResponse(ExternalLoginResponseDto dto)
    {
        ArgumentNullException.ThrowIfNull(dto);
        return ExposeRefreshTokenInBody ? dto : dto with { RefreshToken = string.Empty };
    }

    /// <inheritdoc />
    public void ApplySessionCookieAndSanitize(ServiceResponse<LoginResponseDto> response)
    {
        ArgumentNullException.ThrowIfNull(response);
        if (!response.Success || response.Data is null)
        {
            return;
        }

        SetRefreshTokenCookie(response.Data.RefreshToken, response.Data.RefreshTokenExpiresAtUtc);
        response.Data = SanitizeLoginResponse(response.Data);
    }

    /// <inheritdoc />
    public void ApplyExternalSessionCookieAndSanitize(ServiceResponse<ExternalLoginResponseDto> response)
    {
        ArgumentNullException.ThrowIfNull(response);
        if (!response.Success || response.Data is null)
        {
            return;
        }

        SetRefreshTokenCookie(response.Data.RefreshToken, response.Data.RefreshTokenExpiresAtUtc);
        response.Data = SanitizeExternalLoginResponse(response.Data);
    }

    /// <inheritdoc />
    public void ClearRefreshTokenCookieOnSuccess<T>(ServiceResponse<T> response)
    {
        ArgumentNullException.ThrowIfNull(response);
        if (response.Success)
        {
            ClearRefreshTokenCookie();
        }
    }

    private CookieOptions BuildBaseCookieOptions()
    {
        var path = string.IsNullOrWhiteSpace(_options.Path)
            ? AuthCookieOptions.DefaultPath
            : _options.Path.Trim();

        var cookieOptions = new CookieOptions
        {
            HttpOnly = true,
            Secure = true,
            SameSite = _options.SameSite,
            Path = path,
            IsEssential = true
        };

        if (!string.IsNullOrWhiteSpace(_options.Domain))
        {
            cookieOptions.Domain = _options.Domain.Trim();
        }

        return cookieOptions;
    }
}
