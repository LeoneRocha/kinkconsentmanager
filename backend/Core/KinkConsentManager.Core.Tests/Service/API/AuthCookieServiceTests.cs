using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Options;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Options;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Service.API.Authentication.Cookies;

namespace KinkConsentManager.Core.Tests.Service.API;

[TestFixture]
public sealed class AuthCookieServiceTests
{
    [Test]
    public void SetReadClearCookie_WithDefaultOptions_ShouldEmitHttpOnlySecureSameSiteStrictAndClearWithMatchingAttributes()
    {
        // Cenário: Emissão, leitura e limpeza do cookie HttpOnly de refresh token com configurações padrão da Onda 8.
        // Objetivo: Garantir Set-Cookie com HttpOnly, Secure, SameSite=Strict, Path=/api/v1, Max-Age persistente e remoção idêntica.
        var service = new AuthCookieService(Options.Create<AuthCookieOptions>(new KcmAuthCookieOptions()));
        var httpContext = new DefaultHttpContext();
        var expiresAtUtc = DateTime.UtcNow.AddDays(7);

        service.SetRefreshTokenCookie(httpContext.Response, "opaque-refresh-token", expiresAtUtc);

        var setCookieHeader = httpContext.Response.Headers.SetCookie.ToString();
        using (Assert.EnterMultipleScope())
        {
            service.CookieName.Should().Be("kcm_refresh_token");
            service.ExposeRefreshTokenInBody.Should().BeFalse();
            setCookieHeader.Should().Contain("kcm_refresh_token=opaque-refresh-token");
            setCookieHeader.Should().Contain("httponly");
            setCookieHeader.Should().Contain("secure");
            setCookieHeader.Should().Contain("samesite=strict");
            setCookieHeader.Should().Contain("path=/api/v1");
            setCookieHeader.Should().Contain("max-age=");
        }

        var readContext = new DefaultHttpContext();
        readContext.Request.Headers.Cookie = "other=1; kcm_refresh_token=opaque-refresh-token";
        service.ReadRefreshToken(readContext.Request).Should().Be("opaque-refresh-token");

        var clearContext = new DefaultHttpContext();
        service.ClearRefreshTokenCookie(clearContext.Response);
        var clearHeader = clearContext.Response.Headers.SetCookie.ToString();

        using (Assert.EnterMultipleScope())
        {
            clearHeader.Should().Contain("kcm_refresh_token=");
            clearHeader.Should().Contain("httponly");
            clearHeader.Should().Contain("secure");
            clearHeader.Should().Contain("samesite=strict");
            clearHeader.Should().Contain("path=/api/v1");
            clearHeader.Should().Contain("expires=Thu, 01 Jan 1970");
        }
    }

    [Test]
    public void SanitizeResponses_WhenExposeRefreshTokenInBodyIsFalse_ShouldClearRefreshTokenField()
    {
        var service = new AuthCookieService(Options.Create<AuthCookieOptions>(new KcmAuthCookieOptions { ExposeRefreshTokenInBody = false }));
        var user = new UserKinkDto(1, "alex", true, DateTime.UtcNow, null);
        var login = new LoginResponseDto("access", "secret-refresh", DateTime.UtcNow.AddHours(1), DateTime.UtcNow.AddDays(7), user);
        var external = new ExternalLoginResponseDto("access", "secret-refresh", DateTime.UtcNow.AddHours(1), DateTime.UtcNow.AddDays(7), user, true);

        var sanitizedLogin = service.Sanitize(login);
        var sanitizedExternal = service.Sanitize(external);

        using (Assert.EnterMultipleScope())
        {
            sanitizedLogin.RefreshToken.Should().BeEmpty();
            sanitizedLogin.AccessToken.Should().Be("access");
            sanitizedExternal.RefreshToken.Should().BeEmpty();
            sanitizedExternal.AccessToken.Should().Be("access");
            sanitizedExternal.IsNewAccount.Should().BeTrue();
        }
    }

    [Test]
    public void HttpContextAccessorHelpers_ShouldReadApplyAndClearCookieThroughActiveHttpContext()
    {
        // Cenário: Operações em handlers CQRS usando AuthCookieService acoplado a IHttpContextAccessor.
        // Objetivo: Verificar emissão/sanitização automática em ApplySessionCookieAndSanitize, leitura e limpeza em sucesso.
        var httpContext = new DefaultHttpContext();
        httpContext.Request.Headers.Cookie = "kcm_refresh_token=incoming-cookie-token";
        var accessor = new HttpContextAccessor { HttpContext = httpContext };
        var service = new AuthCookieService(Options.Create<AuthCookieOptions>(new KcmAuthCookieOptions()), accessor);

        service.ReadRefreshToken().Should().Be("incoming-cookie-token");

        var user = new UserKinkDto(1, "alex", true, DateTime.UtcNow, null);
        var response = ServiceResponse<LoginResponseDto>.Ok(
            new LoginResponseDto("access", "issued-refresh", DateTime.UtcNow.AddHours(1), DateTime.UtcNow.AddDays(7), user));

        service.ApplySessionCookieAndSanitize(response);

        response.Data!.RefreshToken.Should().BeEmpty();
        httpContext.Response.Headers.SetCookie.ToString().Should().Contain("kcm_refresh_token=issued-refresh");

        var clearContext = new DefaultHttpContext();
        accessor.HttpContext = clearContext;
        service.ClearRefreshTokenCookieOnSuccess(ServiceResponse<bool>.Ok(true));

        clearContext.Response.Headers.SetCookie.ToString().Should().Contain("expires=Thu, 01 Jan 1970");
    }
}
