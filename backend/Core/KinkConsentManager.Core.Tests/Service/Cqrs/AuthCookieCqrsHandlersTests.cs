using CoreAuthService = KinkConsentManager.Core.Domain.Interfaces.Services.IAuthenticationService;
using KinkConsentManager.Core.Domain.DTOs.Account;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Options;
using KinkConsentManager.Core.Service.API.Security;
using KinkConsentManager.Core.Service.Cqrs.Account.Commands;
using KinkConsentManager.Core.Service.Cqrs.Authentication.Commands;
using KinkConsentManager.Core.Service.Cqrs.Authentication.Queries;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Options;
using Moq;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;
using SmartCoreHub.Core.SDK.Infrastructure.Security.ExternalIdentity;

namespace KinkConsentManager.Core.Tests.Service.Cqrs;

[TestFixture]
public sealed class AuthCookieCqrsHandlersTests
{
    private DefaultHttpContext _httpContext = null!;
    private IHttpContextAccessor _httpContextAccessor = null!;
    private IAuthCookieService _authCookieService = null!;

    [SetUp]
    public void SetUp()
    {
        _httpContext = new DefaultHttpContext();
        _httpContextAccessor = new HttpContextAccessor { HttpContext = _httpContext };
        _authCookieService = new AuthCookieService(Options.Create(new AuthCookieOptions()), _httpContextAccessor);
    }

    [Test]
    public async Task LoginCommandHandler_WhenSucceeded_ShouldSetCookieAndSanitizeRefreshToken()
    {
        var authServiceMock = new Mock<CoreAuthService>(MockBehavior.Strict);
        var user = new UserKinkDto(1, "alex", true, DateTime.UtcNow, null);
        var response = ServiceResponse<LoginResponseDto>.Ok(
            new LoginResponseDto("jwt-access", "opaque-refresh", DateTime.UtcNow.AddHours(1), DateTime.UtcNow.AddDays(7), user));

        var loginDto = new LoginDto { LoginOrEmail = "alex", Password = "Str0ng!Password1" };
        authServiceMock
            .Setup(s => s.LoginAsync(loginDto, "127.0.0.1", It.IsAny<CancellationToken>()))
            .ReturnsAsync(response);

        var handler = new LoginCommandHandler(authServiceMock.Object, _authCookieService);
        var result = await handler.HandleAsync(new LoginCommand(loginDto, "127.0.0.1"), CancellationToken.None);

        result.Data!.RefreshToken.Should().BeEmpty();
        _httpContext.Response.Headers.SetCookie.ToString().Should().Contain("kcm_refresh_token=opaque-refresh");
        authServiceMock.VerifyAll();
    }

    [Test]
    public async Task RefreshTokenCommandHandler_WhenCookiePresent_ShouldRotateAndSanitize()
    {
        _httpContext.Request.Headers.Cookie = "kcm_refresh_token=cookie-refresh-token";
        var authServiceMock = new Mock<CoreAuthService>(MockBehavior.Strict);
        var user = new UserKinkDto(1, "alex", true, DateTime.UtcNow, null);
        var response = ServiceResponse<LoginResponseDto>.Ok(
            new LoginResponseDto("new-access", "rotated-refresh", DateTime.UtcNow.AddHours(1), DateTime.UtcNow.AddDays(7), user));

        authServiceMock
            .Setup(s => s.RefreshTokenAsync(
                It.Is<RefreshTokenDto>(r => r.Token == "cookie-refresh-token"),
                "10.0.0.5",
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(response);

        var handler = new RefreshTokenCommandHandler(authServiceMock.Object, _authCookieService);
        var result = await handler.HandleAsync(new RefreshTokenCommand(null, "10.0.0.5"), CancellationToken.None);

        result.Success.Should().BeTrue();
        result.Data!.RefreshToken.Should().BeEmpty();
        _httpContext.Response.Headers.SetCookie.ToString().Should().Contain("kcm_refresh_token=rotated-refresh");
        authServiceMock.VerifyAll();
    }

    [Test]
    public async Task RefreshTokenCommandHandler_WhenNoCookieAndNoBody_ShouldClearCookieAndReturn401()
    {
        var authServiceMock = new Mock<CoreAuthService>(MockBehavior.Strict);
        var handler = new RefreshTokenCommandHandler(authServiceMock.Object, _authCookieService);

        var result = await handler.HandleAsync(new RefreshTokenCommand(null, "10.0.0.5"), CancellationToken.None);

        result.StatusCode.Should().Be(StatusCodes.Status401Unauthorized);
        _httpContext.Response.Headers.SetCookie.ToString().Should().Contain("expires=Thu, 01 Jan 1970");
        authServiceMock.VerifyNoOtherCalls();
    }

    [Test]
    public async Task LogoutCommandHandler_ShouldResolveCookieTokenAndClearCookie()
    {
        _httpContext.Request.Headers.Cookie = "kcm_refresh_token=active-cookie";
        var authServiceMock = new Mock<CoreAuthService>(MockBehavior.Strict);
        authServiceMock
            .Setup(s => s.LogoutAsync(
                42,
                It.Is<LogoutRequestDto>(r => r.RefreshToken == "active-cookie" && !r.RevokeAllSessions),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(ServiceResponse<bool>.Ok(true));

        var handler = new LogoutCommandHandler(authServiceMock.Object, _authCookieService);
        var result = await handler.HandleAsync(new LogoutCommand(42), CancellationToken.None);

        result.Success.Should().BeTrue();
        _httpContext.Response.Headers.SetCookie.ToString().Should().Contain("expires=Thu, 01 Jan 1970");
        authServiceMock.VerifyAll();
    }

    [Test]
    public async Task AccountHandlers_WhenPasswordChangedOrDeletedOrUnlinked_ShouldHandleCookieThroughService()
    {
        var accountServiceMock = new Mock<IAccountService>(MockBehavior.Strict);
        accountServiceMock
            .Setup(s => s.ChangePasswordAsync(7, It.IsAny<ChangePasswordRequestDto>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(ServiceResponse<bool>.Ok(true));
        accountServiceMock
            .Setup(s => s.DeleteAccountAsync(7, It.IsAny<DeleteAccountRequestDto>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(ServiceResponse<bool>.Ok(true));

        var changeHandler = new ChangePasswordCommandHandler(accountServiceMock.Object, _authCookieService);
        await changeHandler.HandleAsync(new ChangePasswordCommand(7, new ChangePasswordRequestDto("a", "b", "b")));
        _httpContext.Response.Headers.SetCookie.ToString().Should().Contain("expires=Thu, 01 Jan 1970");

        var deleteContext = new DefaultHttpContext();
        _httpContextAccessor.HttpContext = deleteContext;
        var deleteHandler = new DeleteAccountCommandHandler(accountServiceMock.Object, _authCookieService);
        await deleteHandler.HandleAsync(new DeleteAccountCommand(7, new DeleteAccountRequestDto("pw", "DELETE")));
        deleteContext.Response.Headers.SetCookie.ToString().Should().Contain("expires=Thu, 01 Jan 1970");

        var unlinkContext = new DefaultHttpContext();
        unlinkContext.Request.Headers.Cookie = "kcm_refresh_token=session-from-cookie";
        _httpContextAccessor.HttpContext = unlinkContext;
        var externalAccountMock = new Mock<IExternalLoginAccountService>(MockBehavior.Strict);
        externalAccountMock
            .Setup(s => s.UnlinkAsync(7, ExternalIdentityProvider.Google, "session-from-cookie", It.IsAny<CancellationToken>()))
            .ReturnsAsync(ServiceResponse<UserKinkDto>.Ok(new UserKinkDto(7, "alex", true, DateTime.UtcNow, null)));

        var unlinkHandler = new UnlinkExternalLoginCommandHandler(externalAccountMock.Object, _authCookieService);
        var unlinkResult = await unlinkHandler.HandleAsync(new UnlinkExternalLoginCommand(7, ExternalIdentityProvider.Google));

        unlinkResult.Success.Should().BeTrue();
        accountServiceMock.VerifyAll();
        externalAccountMock.VerifyAll();
    }

    [Test]
    public async Task ExchangeAndExternalProviderHandlers_ShouldExecuteThroughCqrsWithoutControllerLogic()
    {
        var codeStore = new InMemoryExternalRedirectCodeStore<ExternalLoginResponseDto>();
        var user = new UserKinkDto(5, "alex", true, DateTime.UtcNow, null);
        var code = codeStore.Store(new ExternalLoginResponseDto(
            "jwt-ext", "ext-refresh", DateTime.UtcNow.AddHours(1), DateTime.UtcNow.AddDays(7), user, true));

        var exchangeHandler = new ExchangeExternalCodeCommandHandler(codeStore, _authCookieService);
        var exchangeResult = await exchangeHandler.HandleAsync(
            new ExchangeExternalCodeCommand(new ExternalRedirectExchangeRequestDto(code)));

        exchangeResult.StatusCode.Should().Be(StatusCodes.Status200OK);
        exchangeResult.Data!.RefreshToken.Should().BeEmpty();
        _httpContext.Response.Headers.SetCookie.ToString().Should().Contain("kcm_refresh_token=ext-refresh");

        var optionsMock = new Mock<IOptionsMonitor<ExternalIdentityOptions>>();
        optionsMock.Setup(m => m.CurrentValue).Returns(new ExternalIdentityOptions
        {
            Providers = { [ExternalIdentityProvider.Google] = new OidcProviderOptions { Enabled = true, ClientIds = ["g-id"] } }
        });
        var schemeMock = new Mock<IAuthenticationSchemeProvider>();
        schemeMock
            .Setup(s => s.GetSchemeAsync(MicrosoftOidcAuthenticationOptions.SchemeName))
            .ReturnsAsync((AuthenticationScheme?)null);

        var providersHandler = new GetExternalProvidersQueryHandler(optionsMock.Object, schemeMock.Object);
        var providersResult = await providersHandler.HandleAsync(new GetExternalProvidersQuery());
        providersResult.Data!.Providers.Should().Equal(ExternalIdentityProvider.Google);

        var challengeHandler = new StartExternalLoginChallengeCommandHandler(
            Options.Create(new ApplicationUrlsOptions { FrontendPublicBaseUrl = "http://localhost:4200" }),
            schemeMock.Object);
        var challengeResult = await challengeHandler.HandleAsync(new StartExternalLoginChallengeCommand("microsoft"));
        challengeResult.Data!.ShouldChallenge.Should().BeFalse();
        challengeResult.Data.FallbackRedirectUrl.Should().Be("http://localhost:4200/signin#ext_error=not_supported");
    }
}
