using CoreAuthService = KinkConsentManager.Core.Domain.Interfaces.Services.IAuthenticationService;
using KinkConsentManager.Core.Domain.DTOs.Account;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Options;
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
using SmartCoreHub.Core.SDK.Service.API.Authentication.Cookies;

namespace KinkConsentManager.Core.Tests.Service.Cqrs;

[TestFixture]
public sealed class AuthCookieCqrsHandlersTests
{
    private DefaultHttpContext _httpContext = null!;
    private HttpContextAccessor _httpContextAccessor = null!;
    private IAuthCookieService _authCookieService = null!;

    [SetUp]
    public void SetUp()
    {
        _httpContext = new DefaultHttpContext();
        _httpContextAccessor = new HttpContextAccessor { HttpContext = _httpContext };
        _authCookieService = new AuthCookieService(Options.Create<AuthCookieOptions>(new KcmAuthCookieOptions()), _httpContextAccessor);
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
            .Setup(s => s.UnlinkAsync(7, ExternalIdentityProvider.Google, "session-from-cookie", null, It.IsAny<CancellationToken>()))
            .ReturnsAsync(ServiceResponse<UserKinkDto>.Ok(new UserKinkDto(7, "alex", true, DateTime.UtcNow, null)));

        var unlinkHandler = new UnlinkExternalLoginCommandHandler(externalAccountMock.Object, _authCookieService);
        var unlinkResult = await unlinkHandler.HandleAsync(new UnlinkExternalLoginCommand(7, "google"));

        unlinkResult.Success.Should().BeTrue();
        accountServiceMock.VerifyAll();
        externalAccountMock.VerifyAll();
    }

    [Test]
    public async Task UnlinkHandlers_WhenUnlinkDeletesAccount_ShouldClearRefreshCookie()
    {
        // Cenário: desvincular a última forma de login exclui a conta (D-09), pelo botão da linha e por "Desvincular todos".
        // Objetivo: o cookie HttpOnly de refresh é expirado, como na exclusão de conta.
        // Arrange
        var deletedUser = new UserKinkDto(7, "alex", true, DateTime.UtcNow, null) { AccountDeleted = true };
        var externalAccountMock = new Mock<IExternalLoginAccountService>(MockBehavior.Strict);
        externalAccountMock
            .Setup(s => s.UnlinkAsync(7, ExternalIdentityProvider.Google, "session-from-cookie", It.IsAny<AccountDeletionConfirmationDto?>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(ServiceResponse<UserKinkDto>.Ok(deletedUser));
        externalAccountMock
            .Setup(s => s.UnlinkAllAsync(7, "session-from-cookie", It.IsAny<AccountDeletionConfirmationDto?>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(ServiceResponse<UserKinkDto>.Ok(deletedUser));
        var unlinkContext = new DefaultHttpContext();
        unlinkContext.Request.Headers.Cookie = "kcm_refresh_token=session-from-cookie";
        var unlinkAllContext = new DefaultHttpContext();
        unlinkAllContext.Request.Headers.Cookie = "kcm_refresh_token=session-from-cookie";

        // Act
        _httpContextAccessor.HttpContext = unlinkContext;
        await new UnlinkExternalLoginCommandHandler(externalAccountMock.Object, _authCookieService)
            .HandleAsync(new UnlinkExternalLoginCommand(7, "google"));
        _httpContextAccessor.HttpContext = unlinkAllContext;
        await new UnlinkAllExternalLoginsCommandHandler(externalAccountMock.Object, _authCookieService)
            .HandleAsync(new UnlinkAllExternalLoginsCommand(7));

        // Assert
        using (Assert.EnterMultipleScope())
        {
            unlinkContext.Response.Headers.SetCookie.ToString().Should().Contain("expires=Thu, 01 Jan 1970");
            unlinkAllContext.Response.Headers.SetCookie.ToString().Should().Contain("expires=Thu, 01 Jan 1970");
        }

        externalAccountMock.VerifyAll();
    }

    [Test]
    public async Task UnlinkHandler_WhenAccountIsKept_ShouldNotTouchRefreshCookie()
    {
        // Cenário: desvínculo comum (outros métodos de login continuam).
        // Objetivo: a sessão atual segue válida; nenhum Set-Cookie é emitido.
        // Arrange
        var externalAccountMock = new Mock<IExternalLoginAccountService>(MockBehavior.Strict);
        externalAccountMock
            .Setup(s => s.UnlinkAsync(7, ExternalIdentityProvider.Google, "session-from-cookie", null, It.IsAny<CancellationToken>()))
            .ReturnsAsync(ServiceResponse<UserKinkDto>.Ok(new UserKinkDto(7, "alex", true, DateTime.UtcNow, null)));
        _httpContext.Request.Headers.Cookie = "kcm_refresh_token=session-from-cookie";

        // Act
        await new UnlinkExternalLoginCommandHandler(externalAccountMock.Object, _authCookieService)
            .HandleAsync(new UnlinkExternalLoginCommand(7, "google"));

        // Assert
        _httpContext.Response.Headers.SetCookie.ToString().Should().BeEmpty();
        externalAccountMock.VerifyAll();
    }

    [Test]
    public async Task UnlinkHandlers_WithRawRouteAndBody_ShouldResolveProviderSessionAndDeletionConfirmation()
    {
        // Cenário: o controller só repassa rota, corpo e query; os handlers fazem a montagem (sem cookie de sessão).
        // Objetivo: provedor resolvido sem diferenciar maiúsculas, refresh token do corpo e confirmação montada só com a query.
        // Arrange
        var request = new UnlinkExternalLoginRequestDto("body-refresh", ExternalIdentityProvider.Google, "id-token");
        var externalAccountMock = new Mock<IExternalLoginAccountService>(MockBehavior.Strict);
        externalAccountMock
            .Setup(s => s.UnlinkAsync(
                7,
                ExternalIdentityProvider.Google,
                "body-refresh",
                It.Is<AccountDeletionConfirmationDto?>(c =>
                    c != null && c.ExternalProvider == ExternalIdentityProvider.Google && c.ExternalIdToken == "id-token"),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(ServiceResponse<UserKinkDto>.Ok(new UserKinkDto(7, "alex", true, DateTime.UtcNow, null)));
        externalAccountMock
            .Setup(s => s.UnlinkAllAsync(7, "body-refresh", null, It.IsAny<CancellationToken>()))
            .ReturnsAsync(ServiceResponse<UserKinkDto>.Ok(new UserKinkDto(7, "alex", true, DateTime.UtcNow, null)));

        // Act
        var unlinkResult = await new UnlinkExternalLoginCommandHandler(externalAccountMock.Object, _authCookieService)
            .HandleAsync(new UnlinkExternalLoginCommand(7, "GOOGLE", request, ConfirmAccountDeletion: true));
        var unlinkAllResult = await new UnlinkAllExternalLoginsCommandHandler(externalAccountMock.Object, _authCookieService)
            .HandleAsync(new UnlinkAllExternalLoginsCommand(7, request, ConfirmAccountDeletion: false));

        // Assert
        using (Assert.EnterMultipleScope())
        {
            unlinkResult.Success.Should().BeTrue();
            unlinkAllResult.Success.Should().BeTrue();
        }

        externalAccountMock.VerifyAll();
    }

    [Test]
    public async Task LinkAndUnlinkHandlers_WithUnknownProvider_ShouldPassNoneToService()
    {
        // Cenário: rota com provedor inexistente.
        // Objetivo: os handlers repassam None e o serviço decide a recusa (mesmo comportamento de antes no controller).
        // Arrange
        var externalAccountMock = new Mock<IExternalLoginAccountService>(MockBehavior.Strict);
        externalAccountMock
            .Setup(s => s.LinkAsync(7, ExternalIdentityProvider.None, It.IsAny<LinkExternalLoginRequestDto>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(ServiceResponse<UserKinkDto>.Fail("unsupported", 400));
        externalAccountMock
            .Setup(s => s.UnlinkAsync(7, ExternalIdentityProvider.None, null, null, It.IsAny<CancellationToken>()))
            .ReturnsAsync(ServiceResponse<UserKinkDto>.Fail("unsupported", 400));

        // Act
        var linkResult = await new LinkExternalLoginCommandHandler(externalAccountMock.Object)
            .HandleAsync(new LinkExternalLoginCommand(7, "unknown-idp", new LinkExternalLoginRequestDto("token")));
        var unlinkResult = await new UnlinkExternalLoginCommandHandler(externalAccountMock.Object, _authCookieService)
            .HandleAsync(new UnlinkExternalLoginCommand(7, "unknown-idp"));

        // Assert
        using (Assert.EnterMultipleScope())
        {
            linkResult.Success.Should().BeFalse();
            unlinkResult.Success.Should().BeFalse();
        }

        externalAccountMock.VerifyAll();
    }

    [TestCase("google", ExternalIdentityProvider.Google)]
    [TestCase("Microsoft", ExternalIdentityProvider.Microsoft)]
    [TestCase("unknown-idp", ExternalIdentityProvider.None)]
    public async Task ExternalLoginCommandHandler_WithRawRouteProvider_ShouldResolveProviderBeforeCallingService(
        string routeProvider,
        ExternalIdentityProvider expectedProvider)
    {
        // Cenário: o AuthController só repassa o nome do provedor da rota; a conversão acontece no handler.
        // Objetivo: nome reconhecido sem diferenciar maiúsculas; desconhecido vira None e o serviço decide a recusa.
        // Arrange
        var request = new ExternalLoginRequestDto("id-token");
        var serviceMock = new Mock<IExternalAuthenticationService>(MockBehavior.Strict);
        serviceMock
            .Setup(s => s.LoginAsync(expectedProvider, request, "10.0.0.9", It.IsAny<CancellationToken>()))
            .ReturnsAsync(ServiceResponse<ExternalLoginResponseDto>.Fail("unsupported", 400));
        var handler = new ExternalLoginCommandHandler(serviceMock.Object, _authCookieService);

        // Act
        var result = await handler.HandleAsync(new ExternalLoginCommand(routeProvider, request, "10.0.0.9"));

        // Assert
        result.Success.Should().BeFalse();
        serviceMock.VerifyAll();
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
