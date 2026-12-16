using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using KinkConsentManager.Core.Domain.DTOs.Account;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;
using SmartCoreHub.Core.SDK.Infrastructure.Security.ExternalIdentity;
using KinkConsentManager.Core.Infrastructure.Data;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;

namespace KinkConsentManager.API.Tests.Integration;

[TestFixture]
public sealed class ExternalAuthApiIntegrationTests
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web)
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new JsonStringEnumConverter() }
    };

    private CustomWebApplicationFactory _factory = null!;
    private HttpClient _client = null!;

    [OneTimeSetUp]
    public void OneTimeSetUp()
    {
        _factory = new CustomWebApplicationFactory();
        _client = _factory.CreateClient();
    }

    [OneTimeTearDown]
    public void OneTimeTearDown()
    {
        _client.Dispose();
        _factory.Dispose();
    }

    [Test]
    public async Task ExternalLogin_FirstAndSecondSignIn_ShouldCreateEmailLessAccountThenReuseIt()
    {
        // Cenário: GA-INT — primeiro login cria conta sem e-mail/senha; segundo login reutiliza a mesma conta.
        // Objetivo: RN-EX-01/02/03 e RNF-EX-01 (somente provider + sub persistidos; resposta sem sub).
        var subject = NewSubject();

        var first = await ExternalLoginAsync(FakeGoogleIdentityAdapter.Valid(subject));
        var firstBody = await ReadAsync<ExternalLoginResponseDto>(first);
        var second = await ExternalLoginAsync(FakeGoogleIdentityAdapter.Valid(subject));
        var secondBody = await ReadAsync<ExternalLoginResponseDto>(second);
        var rawFirst = await first.Content.ReadAsStringAsync();

        using (Assert.EnterMultipleScope())
        {
            first.StatusCode.Should().Be(HttpStatusCode.OK);
            firstBody.MessageKey.Should().Be(AuthenticationMessageKeys.ExternalAccountCreated);
            firstBody.Data!.IsNewAccount.Should().BeTrue();
            firstBody.Data.User.Login.Should().MatchRegex(GeneratedLoginFactory.Pattern);
            firstBody.Data.User.HasPassword.Should().BeFalse();
            firstBody.Data.User.HasEmail.Should().BeFalse();
            firstBody.Data.User.LinkedProviders.Should().Equal(ExternalIdentityProvider.Google);
            rawFirst.Should().NotContain(subject);

            second.StatusCode.Should().Be(HttpStatusCode.OK);
            secondBody.MessageKey.Should().Be(AuthenticationMessageKeys.ExternalLoginSucceeded);
            secondBody.Data!.IsNewAccount.Should().BeFalse();
            secondBody.Data.User.Id.Should().Be(firstBody.Data.User.Id);
        }

        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<KinkConsentManagerDbContext>();
        var user = await db.UserKinks.Include(u => u.ExternalLogins).SingleAsync(u => u.Id == firstBody.Data.User.Id);
        using (Assert.EnterMultipleScope())
        {
            user.EmailHash.Should().BeNull();
            user.PasswordHash.Should().BeNull();
            user.IsActive.Should().BeTrue();
            user.ExternalLogins.Should().ContainSingle();
            var externalLogin = user.ExternalLogins.Single();
            externalLogin.Provider.Should().Be(ExternalIdentityProvider.Google);
            externalLogin.ProviderSubjectHash.Should().NotBeNullOrWhiteSpace();
            externalLogin.ProviderSubjectHashVersion.Should().Be(1);
        }
    }

    [Test]
    public async Task ExternalLogin_ThenMe_ShouldExposeFlagsAndPasswordLoginShouldFail()
    {
        var tokens = (await ReadAsync<ExternalLoginResponseDto>(await ExternalLoginAsync(FakeGoogleIdentityAdapter.Valid(NewSubject())))).Data!;

        var me = await SendAuthorizedAsync(HttpMethod.Get, "/api/v1/auth/me", tokens.AccessToken);
        var meBody = await ReadAsync<UserKinkDto>(me);
        var passwordLogin = await _client.PostAsJsonAsync(
            "/api/v1/auth/login",
            new LoginDto { LoginOrEmail = tokens.User.Login, Password = "AnyStr0ng!Pass1" });

        using (Assert.EnterMultipleScope())
        {
            me.StatusCode.Should().Be(HttpStatusCode.OK);
            meBody.Data!.HasPassword.Should().BeFalse();
            meBody.Data.HasEmail.Should().BeFalse();
            meBody.Data.LinkedProviders.Should().Equal(ExternalIdentityProvider.Google);
            passwordLogin.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        }
    }

    [TestCase("facebook")]
    [TestCase("none")]
    [TestCase("123")]
    public async Task ExternalLogin_WhenProviderUnknown_ShouldReturn404(string provider)
    {
        var response = await _client.PostAsJsonAsync(
            $"/api/v1/auth/external/{provider}",
            new ExternalLoginRequestDto(FakeGoogleIdentityAdapter.Valid(NewSubject())));
        var body = await ReadAsync<ExternalLoginResponseDto>(response);

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
        body.MessageKey.Should().Be(AuthenticationMessageKeys.ExternalProviderNotSupported);
    }

    [Test]
    public async Task ExternalLogin_WhenProviderUnknownWithEmptyToken_ShouldStillReturn404()
    {
        var response = await _client.PostAsJsonAsync(
            "/api/v1/auth/external/facebook",
            new ExternalLoginRequestDto(string.Empty));

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await ReadAsync<ExternalLoginResponseDto>(response)).MessageKey.Should().Be(AuthenticationMessageKeys.ExternalProviderNotSupported);
    }

    [Test]
    public async Task EmailRecoveryFlows_WithExternalOnlyAccountsInDb_ShouldSendZeroEmails()
    {
        // Cenário: CA-08 — contas externas sem EmailHash nunca recebem e-mails em forgot/resend.
        await ExternalLoginAsync(FakeGoogleIdentityAdapter.Valid(NewSubject()));
        var beforeCount = _factory.Notifications.Calls.Count;

        var forgot = await _client.PostAsJsonAsync("/api/v1/auth/password/forgot", new ForgotPasswordRequestDto("unknown-ext@example.com"));
        var resend = await _client.PostAsJsonAsync("/api/v1/auth/activate/resend", new ResendActivationRequestDto("unknown-ext@example.com"));

        using (Assert.EnterMultipleScope())
        {
            forgot.StatusCode.Should().Be(HttpStatusCode.OK);
            resend.StatusCode.Should().Be(HttpStatusCode.OK);
            _factory.Notifications.Calls.Count.Should().Be(beforeCount);
        }
    }

    [Test]
    public async Task ExternalLogin_WhenTokenInvalidOrProviderDown_ShouldMapStatus()
    {
        var invalid = await ExternalLoginAsync("garbage");
        var unavailable = await ExternalLoginAsync("unavailable");
        var empty = await ExternalLoginAsync(string.Empty);

        using (Assert.EnterMultipleScope())
        {
            invalid.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
            (await ReadAsync<ExternalLoginResponseDto>(invalid)).MessageKey.Should().Be(AuthenticationMessageKeys.ExternalTokenInvalid);
            unavailable.StatusCode.Should().Be(HttpStatusCode.ServiceUnavailable);
            empty.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        }
    }

    [Test]
    public async Task LinkAndUnlink_ForPasswordAccount_ShouldLinkThenAllowSignInThenUnlinkKeepingCurrentSession()
    {
        // Cenário: conta com senha vincula Google no perfil, entra via Google e depois desvincula.
        var suffix = Guid.NewGuid().ToString("N")[..8];
        var (tokens, currentRefreshCookie) = await RegisterAndLoginWithCookieAsync($"lnk_{suffix}", $"lnk_{suffix}@example.com", "Str0ng!Password1");
        var subject = NewSubject();

        var link = await SendAuthorizedAsync(
            HttpMethod.Post,
            "/api/v1/account/external-logins/google",
            tokens.AccessToken,
            new LinkExternalLoginRequestDto(FakeGoogleIdentityAdapter.Valid(subject)));
        var linkBody = await ReadAsync<UserKinkDto>(link);

        var passwordLoginAfterLink = await _client.PostAsJsonAsync(
            "/api/v1/auth/login",
            new LoginDto { LoginOrEmail = $"lnk_{suffix}", Password = "Str0ng!Password1" });
        var passwordLoginBody = await ReadAsync<LoginResponseDto>(passwordLoginAfterLink);

        var googleSignInRes = await ExternalLoginAsync(FakeGoogleIdentityAdapter.Valid(subject));
        var googleSignIn = await ReadAsync<ExternalLoginResponseDto>(googleSignInRes);
        var (googleCookie, _) = AuthFlowTestHelper.ExtractRefreshCookie(googleSignInRes);
        var refreshedGoogle = await AuthFlowTestHelper.PostWithRefreshCookieAsync<object>(
            _client,
            "/api/v1/auth/refresh",
            googleCookie);
        var refreshedGoogleBody = await ReadAsync<LoginResponseDto>(refreshedGoogle);
        var (refreshedGoogleCookie, _) = AuthFlowTestHelper.ExtractRefreshCookie(refreshedGoogle);

        using var unlinkRequest = new HttpRequestMessage(HttpMethod.Delete, "/api/v1/account/external-logins/google");
        unlinkRequest.Headers.Authorization = new AuthenticationHeaderValue("Bearer", tokens.AccessToken);
        unlinkRequest.Headers.Add("Cookie", $"kcm_refresh_token={Uri.EscapeDataString(currentRefreshCookie)}");
        var unlink = await _client.SendAsync(unlinkRequest);
        var unlinkBody = await ReadAsync<UserKinkDto>(unlink);

        var currentRefresh = await AuthFlowTestHelper.PostWithRefreshCookieAsync<object>(_client, "/api/v1/auth/refresh", currentRefreshCookie);
        var googleSessionRefresh = await AuthFlowTestHelper.PostWithRefreshCookieAsync<object>(_client, "/api/v1/auth/refresh", refreshedGoogleCookie);
        var unlinkAgain = await SendAuthorizedAsync(HttpMethod.Delete, "/api/v1/account/external-logins/google", tokens.AccessToken);

        using (Assert.EnterMultipleScope())
        {
            link.StatusCode.Should().Be(HttpStatusCode.OK);
            linkBody.MessageKey.Should().Be(AuthenticationMessageKeys.ExternalLinked);
            linkBody.Data!.LinkedProviders.Should().Equal(ExternalIdentityProvider.Google);
            passwordLoginAfterLink.StatusCode.Should().Be(HttpStatusCode.OK);
            passwordLoginBody.Data!.User.LinkedProviders.Should().Equal(ExternalIdentityProvider.Google);
            refreshedGoogle.StatusCode.Should().Be(HttpStatusCode.OK);
            refreshedGoogleBody.Data!.User.LinkedProviders.Should().Equal(ExternalIdentityProvider.Google);
            googleSignIn.Data!.IsNewAccount.Should().BeFalse();
            googleSignIn.Data.User.Id.Should().Be(tokens.User.Id);

            unlink.StatusCode.Should().Be(HttpStatusCode.OK);
            unlinkBody.Data!.LinkedProviders.Should().BeEmpty();
            currentRefresh.StatusCode.Should().Be(HttpStatusCode.OK);
            googleSessionRefresh.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
            unlinkAgain.StatusCode.Should().Be(HttpStatusCode.NotFound);
        }
    }

    [Test]
    public async Task Link_WhenIdentityBelongsToAnotherAccount_ShouldReturn409()
    {
        var subject = NewSubject();
        await ExternalLoginAsync(FakeGoogleIdentityAdapter.Valid(subject));
        var suffix = Guid.NewGuid().ToString("N")[..8];
        var tokens = await RegisterAndLoginAsync($"cfl_{suffix}", $"cfl_{suffix}@example.com", "Str0ng!Password1");

        var link = await SendAuthorizedAsync(
            HttpMethod.Post,
            "/api/v1/account/external-logins/google",
            tokens.AccessToken,
            new LinkExternalLoginRequestDto(FakeGoogleIdentityAdapter.Valid(subject)));

        link.StatusCode.Should().Be(HttpStatusCode.Conflict);
        (await ReadAsync<UserKinkDto>(link)).MessageKey.Should().Be(AuthenticationMessageKeys.ExternalAlreadyLinkedToAnotherAccount);
    }

    [Test]
    public async Task ExternalOnlyAccount_UnlinkLastMethodAndChangePassword_ShouldBeRejected()
    {
        var tokens = (await ReadAsync<ExternalLoginResponseDto>(await ExternalLoginAsync(FakeGoogleIdentityAdapter.Valid(NewSubject())))).Data!;

        var unlink = await SendAuthorizedAsync(HttpMethod.Delete, "/api/v1/account/external-logins/google", tokens.AccessToken);
        var changePassword = await SendAuthorizedAsync(
            HttpMethod.Post,
            "/api/v1/account/password",
            tokens.AccessToken,
            new ChangePasswordRequestDto("Whatever1!", "NewStr0ng!Pass2", "NewStr0ng!Pass2"));

        using (Assert.EnterMultipleScope())
        {
            unlink.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
            (await ReadAsync<UserKinkDto>(unlink)).MessageKey.Should().Be(AuthenticationMessageKeys.ExternalUnlinkWouldLockAccount);
            changePassword.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
            (await ReadAsync<bool>(changePassword)).MessageKey.Should().Be(AccountMessageKeys.PasswordNotSet);
        }
    }

    [Test]
    public async Task ChangeLogin_ShouldRenameAndRejectTakenOrInvalidLogins()
    {
        var first = (await ReadAsync<ExternalLoginResponseDto>(await ExternalLoginAsync(FakeGoogleIdentityAdapter.Valid(NewSubject())))).Data!;
        var second = (await ReadAsync<ExternalLoginResponseDto>(await ExternalLoginAsync(FakeGoogleIdentityAdapter.Valid(NewSubject())))).Data!;
        var newLogin = $"Renamed_{Guid.NewGuid().ToString("N")[..6]}";

        var rename = await SendAuthorizedAsync(HttpMethod.Patch, "/api/v1/account/login", first.AccessToken, new ChangeLoginRequestDto(newLogin));
        var taken = await SendAuthorizedAsync(HttpMethod.Patch, "/api/v1/account/login", second.AccessToken, new ChangeLoginRequestDto(newLogin.ToLowerInvariant()));
        var invalid = await SendAuthorizedAsync(HttpMethod.Patch, "/api/v1/account/login", second.AccessToken, new ChangeLoginRequestDto("a b"));
        var me = await ReadAsync<UserKinkDto>(await SendAuthorizedAsync(HttpMethod.Get, "/api/v1/auth/me", first.AccessToken));

        using (Assert.EnterMultipleScope())
        {
            rename.StatusCode.Should().Be(HttpStatusCode.OK);
            (await ReadAsync<UserKinkDto>(rename)).MessageKey.Should().Be(AccountMessageKeys.LoginChanged);
            me.Data!.Login.Should().Be(newLogin);
            taken.StatusCode.Should().Be(HttpStatusCode.Conflict);
            invalid.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
        }
    }

    [Test]
    public async Task ChangeLogin_WithOneLink_ShouldKeepExternalLogin()
    {
        // Cenário: D-05 — conta só com Google troca o login.
        // Objetivo: o vínculo persiste no banco e a resposta o devolve.
        var tokens = (await ReadAsync<ExternalLoginResponseDto>(await ExternalLoginAsync(FakeGoogleIdentityAdapter.Valid(NewSubject())))).Data!;
        var newLogin = $"Keep_{Guid.NewGuid().ToString("N")[..6]}";

        var rename = await SendAuthorizedAsync(HttpMethod.Patch, "/api/v1/account/login", tokens.AccessToken, new ChangeLoginRequestDto(newLogin));
        var body = await ReadAsync<UserKinkDto>(rename);

        using (Assert.EnterMultipleScope())
        {
            rename.StatusCode.Should().Be(HttpStatusCode.OK);
            body.Data!.LinkedProviders.Should().Equal(ExternalIdentityProvider.Google);
        }

        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<KinkConsentManagerDbContext>();
        (await db.UserKinkExternalLogins.CountAsync(l => l.UserKinkId == tokens.User.Id)).Should().Be(1);
    }

    [Test]
    public async Task ChangeLogin_WithTwoLinks_ShouldKeepAllExternalLogins()
    {
        // Cenário: D-05 — conta com Google e um vínculo Microsoft inserido direto no banco troca o login.
        // Objetivo: os dois vínculos permanecem e a resposta lista os dois provedores.
        var tokens = (await ReadAsync<ExternalLoginResponseDto>(await ExternalLoginAsync(FakeGoogleIdentityAdapter.Valid(NewSubject())))).Data!;
        await AddMicrosoftLinkAsync(tokens.User.Id);
        var newLogin = $"Keep2_{Guid.NewGuid().ToString("N")[..6]}";

        var rename = await SendAuthorizedAsync(HttpMethod.Patch, "/api/v1/account/login", tokens.AccessToken, new ChangeLoginRequestDto(newLogin));
        var body = await ReadAsync<UserKinkDto>(rename);

        using (Assert.EnterMultipleScope())
        {
            rename.StatusCode.Should().Be(HttpStatusCode.OK);
            body.Data!.LinkedProviders.Should().BeEquivalentTo(
                new[] { ExternalIdentityProvider.Google, ExternalIdentityProvider.Microsoft });
        }

        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<KinkConsentManagerDbContext>();
        (await db.UserKinkExternalLogins.CountAsync(l => l.UserKinkId == tokens.User.Id)).Should().Be(2);
    }

    [Test]
    public async Task ChangeLogin_WithoutPasswordAndOneLink_ShouldStillSignInWithExternalProvider()
    {
        // Cenário: D-05 — conta sem senha troca o login e depois entra de novo pelo Google.
        // Objetivo: o login externo resolve a mesma conta pelo hash, sem criar conta nova.
        var subject = NewSubject();
        var tokens = (await ReadAsync<ExternalLoginResponseDto>(await ExternalLoginAsync(FakeGoogleIdentityAdapter.Valid(subject)))).Data!;
        var newLogin = $"Again_{Guid.NewGuid().ToString("N")[..6]}";

        var rename = await SendAuthorizedAsync(HttpMethod.Patch, "/api/v1/account/login", tokens.AccessToken, new ChangeLoginRequestDto(newLogin));
        var signInAgain = await ReadAsync<ExternalLoginResponseDto>(await ExternalLoginAsync(FakeGoogleIdentityAdapter.Valid(subject)));

        using (Assert.EnterMultipleScope())
        {
            rename.StatusCode.Should().Be(HttpStatusCode.OK);
            signInAgain.Data!.IsNewAccount.Should().BeFalse();
            signInAgain.Data.User.Id.Should().Be(tokens.User.Id);
            signInAgain.Data.User.Login.Should().Be(newLogin);
        }
    }

    [Test]
    public async Task DeleteAccount_WithTwoLinks_ShouldRemoveAllExternalLogins()
    {
        // Cenário: R-GOV-ACCOUNT-DELETION — conta com 2 vínculos é excluída com reautenticação Google.
        // Objetivo: a exclusão em cascata remove todos os vínculos da conta.
        var subject = NewSubject();
        var tokens = (await ReadAsync<ExternalLoginResponseDto>(await ExternalLoginAsync(FakeGoogleIdentityAdapter.Valid(subject)))).Data!;
        await AddMicrosoftLinkAsync(tokens.User.Id);

        var ok = await DeleteAsync(tokens.AccessToken, new DeleteAccountRequestDto(null, "DELETE", ExternalIdentityProvider.Google, FakeGoogleIdentityAdapter.Valid(subject)));

        ok.StatusCode.Should().Be(HttpStatusCode.OK);
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<KinkConsentManagerDbContext>();
        using (Assert.EnterMultipleScope())
        {
            (await db.UserKinks.CountAsync(u => u.Id == tokens.User.Id)).Should().Be(0);
            (await db.UserKinkExternalLogins.CountAsync(l => l.UserKinkId == tokens.User.Id)).Should().Be(0);
        }
    }

    [Test]
    public async Task DeleteExternalOnlyAccount_ShouldRequireFreshMatchingReauthAndRemoveEverything()
    {
        // Cenário: RN-EX-09 — exclusão de conta sem senha exige reautenticação recente com a mesma identidade.
        var subject = NewSubject();
        var tokens = (await ReadAsync<ExternalLoginResponseDto>(await ExternalLoginAsync(FakeGoogleIdentityAdapter.Valid(subject)))).Data!;
        var userId = tokens.User.Id;

        var withPassword = await DeleteAsync(tokens.AccessToken, new DeleteAccountRequestDto("Str0ng!Password1", "DELETE"));
        var mismatch = await DeleteAsync(tokens.AccessToken, new DeleteAccountRequestDto(null, "DELETE", ExternalIdentityProvider.Google, FakeGoogleIdentityAdapter.Valid(NewSubject())));
        var stale = await DeleteAsync(tokens.AccessToken, new DeleteAccountRequestDto(null, "DELETE", ExternalIdentityProvider.Google, FakeGoogleIdentityAdapter.Stale(subject)));
        var ok = await DeleteAsync(tokens.AccessToken, new DeleteAccountRequestDto(null, "DELETE", ExternalIdentityProvider.Google, FakeGoogleIdentityAdapter.Valid(subject)));

        using (Assert.EnterMultipleScope())
        {
            withPassword.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
            mismatch.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
            (await ReadAsync<bool>(mismatch)).MessageKey.Should().Be(AuthenticationMessageKeys.ExternalReauthMismatch);
            stale.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
            (await ReadAsync<bool>(stale)).MessageKey.Should().Be(AuthenticationMessageKeys.ExternalReauthExpired);
            ok.StatusCode.Should().Be(HttpStatusCode.OK);
        }

        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<KinkConsentManagerDbContext>();
        (await db.UserKinks.CountAsync(u => u.Id == userId)).Should().Be(0);
        (await db.UserKinkExternalLogins.CountAsync(l => l.UserKinkId == userId)).Should().Be(0);
        (await db.UserKinkRefreshTokens.CountAsync(t => t.UserKinkId == userId)).Should().Be(0);

        var signInAgain = await ReadAsync<ExternalLoginResponseDto>(await ExternalLoginAsync(FakeGoogleIdentityAdapter.Valid(subject)));
        signInAgain.Data!.IsNewAccount.Should().BeTrue();
    }

    [Test]
    public void DependencyInjection_ShouldResolveExternalIdentityGraph()
    {
        using var scope = _factory.Services.CreateScope();
        var services = scope.ServiceProvider;

        using (Assert.EnterMultipleScope())
        {
            services.GetRequiredService<IExternalAuthenticationService>().Should().NotBeNull();
            services.GetRequiredService<IExternalLoginAccountService>().Should().NotBeNull();
            services.GetRequiredService<IExternalRedirectCodeStore<ExternalLoginResponseDto>>().Should().NotBeNull();
            services.GetRequiredService<IExternalIdentityService>().EnabledProviders.Should().Equal(
                ExternalIdentityProvider.Google,
                ExternalIdentityProvider.Microsoft);
            services.GetRequiredService<IExternalIdentityProviderFactory>().IsRegistered(ExternalIdentityProvider.Google).Should().BeTrue();
            services.GetRequiredService<IExternalIdentityProviderFactory>().IsRegistered(ExternalIdentityProvider.Microsoft).Should().BeTrue();
        }
    }

    [Test]
    public async Task ExternalCallback_WhenCredentialValid_ShouldRedirectWithOneTimeCodeAndExchangeOnce()
    {
        using var noRedirectClient = _factory.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        var subject = NewSubject();

        using var formContent = new FormUrlEncodedContent(new Dictionary<string, string>
        {
            ["credential"] = FakeGoogleIdentityAdapter.Valid(subject),
            ["g_csrf_token"] = "csrf-123"
        });
        var callbackResponse = await noRedirectClient.PostAsync("/api/v1/auth/external/google/callback", formContent);

        callbackResponse.StatusCode.Should().Be(HttpStatusCode.Redirect);
        var location = callbackResponse.Headers.Location?.ToString();
        location.Should().NotBeNull();
        location.Should().StartWith("http://localhost:4200/signin#ext_code=");

        var code = Uri.UnescapeDataString(location!.Split("#ext_code=", 2)[1]);
        var exchangeResponse = await _client.PostAsJsonAsync("/api/v1/auth/external/exchange", new ExternalRedirectExchangeRequestDto(code));
        var exchangeBody = await ReadAsync<ExternalLoginResponseDto>(exchangeResponse);
        var (exchangeCookie, _) = AuthFlowTestHelper.ExtractRefreshCookie(exchangeResponse);
        var replayResponse = await _client.PostAsJsonAsync("/api/v1/auth/external/exchange", new ExternalRedirectExchangeRequestDto(code));

        using (Assert.EnterMultipleScope())
        {
            exchangeResponse.StatusCode.Should().Be(HttpStatusCode.OK);
            exchangeBody.Data!.IsNewAccount.Should().BeTrue();
            exchangeBody.Data.RefreshToken.Should().BeEmpty();
            exchangeCookie.Should().NotBeNullOrWhiteSpace();
            exchangeBody.Data.User.Login.Should().MatchRegex(GeneratedLoginFactory.Pattern);
            exchangeBody.Data.User.LinkedProviders.Should().Equal(ExternalIdentityProvider.Google);
            replayResponse.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        }
    }

    [Test]
    public async Task ExternalCallback_WhenCredentialMissing_ShouldRedirectWithError()
    {
        using var noRedirectClient = _factory.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });

        using var formContent = new FormUrlEncodedContent(new Dictionary<string, string>());
        var callbackResponse = await noRedirectClient.PostAsync("/api/v1/auth/external/google/callback", formContent);

        callbackResponse.StatusCode.Should().Be(HttpStatusCode.Redirect);
        callbackResponse.Headers.Location?.ToString().Should().Be("http://localhost:4200/signin#ext_error=invalid_token");
    }

    [Test]
    public async Task MicrosoftExternalLogin_FirstAndSecondSignIn_ShouldCreateEmailLessAccountThenReuseIt()
    {
        // Cenário: Primeiro login Microsoft cria conta sem e-mail/senha; segundo login reutiliza a mesma conta.
        // Objetivo: Persistir exclusivamente (Provider = Microsoft, ProviderSubject = sub) sem armazenar e-mail ou nome.
        var subject = NewSubject();

        var first = await _client.PostAsJsonAsync(
            "/api/v1/auth/external/microsoft",
            new ExternalLoginRequestDto(FakeMicrosoftIdentityAdapter.Valid(subject)));
        var firstBody = await ReadAsync<ExternalLoginResponseDto>(first);

        var second = await _client.PostAsJsonAsync(
            "/api/v1/auth/external/microsoft",
            new ExternalLoginRequestDto(FakeMicrosoftIdentityAdapter.Valid(subject)));
        var secondBody = await ReadAsync<ExternalLoginResponseDto>(second);

        using (Assert.EnterMultipleScope())
        {
            first.StatusCode.Should().Be(HttpStatusCode.OK);
            firstBody.Data!.IsNewAccount.Should().BeTrue();
            firstBody.Data.User.HasEmail.Should().BeFalse();
            firstBody.Data.User.HasPassword.Should().BeFalse();
            firstBody.Data.User.LinkedProviders.Should().Equal(ExternalIdentityProvider.Microsoft);

            second.StatusCode.Should().Be(HttpStatusCode.OK);
            secondBody.Data!.IsNewAccount.Should().BeFalse();
            secondBody.Data.User.Id.Should().Be(firstBody.Data.User.Id);
        }
    }

    [Test]
    public async Task GetExternalProviders_AndChallengeWhenOidcNotConfigured_ShouldBehaveSafely()
    {
        using var noRedirectClient = _factory.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });

        var providersResponse = await _client.GetAsync("/api/v1/auth/external/providers");
        var providersBody = await ReadAsync<ExternalProvidersResponseDto>(providersResponse);

        var challengeResponse = await noRedirectClient.GetAsync("/api/v1/auth/external/microsoft/challenge");

        using (Assert.EnterMultipleScope())
        {
            providersResponse.StatusCode.Should().Be(HttpStatusCode.OK);
            providersBody.Data!.Providers.Should().Contain(ExternalIdentityProvider.Google);
            providersBody.Data.Providers.Should().Contain(ExternalIdentityProvider.Microsoft);
            challengeResponse.StatusCode.Should().Be(HttpStatusCode.Redirect);
            challengeResponse.Headers.Location?.ToString().Should().Be("http://localhost:4200/signin#ext_error=not_supported");
        }
    }

    [Test]
    public async Task ExternalLogin_TermsAcceptanceFlow_ShouldStartFalseAndPersistWithoutSnapshotsThenReturnTrueOnNextLogins()
    {
        // Cenário: Novo usuário via Google entra sem aceite prévio, tenta aceitar inválido (422), depois aceita válido (200) e faz novo login.
        // Objetivo: Garantir HasAcceptedCurrentTerms=false no início, registro com LoginSnapshot descriptografado ao aceitar, e HasAcceptedCurrentTerms=true nos logins seguintes.
        var subject = NewSubject();

        var firstResponse = await ExternalLoginAsync(FakeGoogleIdentityAdapter.Valid(subject));
        var firstBody = await ReadAsync<ExternalLoginResponseDto>(firstResponse);

        firstResponse.StatusCode.Should().Be(HttpStatusCode.OK);
        firstBody.Data!.User.HasAcceptedCurrentTerms.Should().BeFalse();

        var invalidAcceptResponse = await SendAuthorizedAsync(
            HttpMethod.Post,
            "/api/v1/account/terms/accept",
            firstBody.Data.AccessToken,
            new AcceptTermsRequestDto(false));
        invalidAcceptResponse.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);

        var acceptResponse = await SendAuthorizedAsync(
            HttpMethod.Post,
            "/api/v1/account/terms/accept",
            firstBody.Data.AccessToken,
            new AcceptTermsRequestDto(true));
        var acceptBody = await ReadAsync<UserKinkDto>(acceptResponse);

        acceptResponse.StatusCode.Should().Be(HttpStatusCode.OK);
        acceptBody.Data!.HasAcceptedCurrentTerms.Should().BeTrue();
        acceptBody.Data.AcceptedTermsVersion.Should().Be("1.0.0");

        var secondResponse = await ExternalLoginAsync(FakeGoogleIdentityAdapter.Valid(subject));
        var secondBody = await ReadAsync<ExternalLoginResponseDto>(secondResponse);
        secondResponse.StatusCode.Should().Be(HttpStatusCode.OK);
        secondBody.Data!.User.HasAcceptedCurrentTerms.Should().BeTrue();

        var meResponse = await SendAuthorizedAsync(HttpMethod.Get, "/api/v1/auth/me", secondBody.Data.AccessToken);
        var meBody = await ReadAsync<UserKinkDto>(meResponse);
        meBody.Data!.HasAcceptedCurrentTerms.Should().BeTrue();

        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<KinkConsentManagerDbContext>();
        var acceptedTerm = await db.UserKinkAcceptedTerms.SingleAsync(t => t.UserKinkId == firstBody.Data.User.Id);
        using (Assert.EnterMultipleScope())
        {
            acceptedTerm.Accepted.Should().BeTrue();
            acceptedTerm.ConsentType.Should().Be(TermsConsentType.TermsOfUse);
            acceptedTerm.ConsentVersion.Should().Be(TermsConsentVersionType.V1_0_0);
            acceptedTerm.Source.Should().Be(TermsAcceptanceSourceType.ExternalLoginPrompt);
            acceptedTerm.LoginSnapshot.Should().Be(firstBody.Data.User.Login);
            acceptedTerm.AcceptedAtUtc.Should().BeCloseTo(DateTime.UtcNow, TimeSpan.FromMinutes(2));
        }
    }

    private async Task<HttpResponseMessage> ExternalLoginAsync(string idToken) =>
        await _client.PostAsJsonAsync("/api/v1/auth/external/google", new ExternalLoginRequestDto(idToken));

    private async Task AddMicrosoftLinkAsync(long userId)
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<KinkConsentManagerDbContext>();
        db.UserKinkExternalLogins.Add(new KinkConsentManager.Core.Domain.Entities.UserKinkExternalLogin
        {
            UserKinkId = userId,
            Provider = ExternalIdentityProvider.Microsoft,
            ProviderSubjectHash = $"test-hash-{Guid.NewGuid():N}",
            ProviderSubjectHashVersion = 1,
            LinkedAtUtc = DateTime.UtcNow
        });
        await db.SaveChangesAsync();
    }

    private async Task<HttpResponseMessage> DeleteAsync(string accessToken, DeleteAccountRequestDto request) =>
        await SendAuthorizedAsync(HttpMethod.Delete, "/api/v1/account", accessToken, request);

    private static async Task<ServiceResponse<T>> ReadAsync<T>(HttpResponseMessage response) =>
        (await response.Content.ReadFromJsonAsync<ServiceResponse<T>>(JsonOptions))!;

    private static string NewSubject() => Guid.NewGuid().ToString("N");

    private async Task<LoginResponseDto> RegisterAndLoginAsync(string login, string email, string password)
    {
        var (data, _) = await RegisterAndLoginWithCookieAsync(login, email, password);
        return data;
    }

    private async Task<(LoginResponseDto Data, string RefreshCookie)> RegisterAndLoginWithCookieAsync(string login, string email, string password)
    {
        await AuthFlowTestHelper.RegisterAndActivateAsync(_client, _factory, login, email, password);
        var response = await _client.PostAsJsonAsync("/api/v1/auth/login", new LoginDto { LoginOrEmail = login, Password = password });
        response.StatusCode.Should().Be(HttpStatusCode.OK);
        var (cookie, _) = AuthFlowTestHelper.ExtractRefreshCookie(response);
        return ((await ReadAsync<LoginResponseDto>(response)).Data!, cookie);
    }

    private async Task<HttpResponseMessage> SendAuthorizedAsync(HttpMethod method, string uri, string accessToken, object? payload = null)
    {
        using var request = new HttpRequestMessage(method, uri);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        if (payload is not null)
        {
            request.Content = JsonContent.Create(payload, options: JsonOptions);
        }

        return await _client.SendAsync(request);
    }
}

[TestFixture]
public sealed class ExternalAuthRateLimitIntegrationTests
{
    [Test]
    public async Task ExternalLogin_WhenPermitLimitExceeded_ShouldReturn429()
    {
        using var factory = new CustomWebApplicationFactory(externalAuthPermitLimit: 2);
        using var client = factory.CreateClient();

        var statuses = new List<HttpStatusCode>();
        for (var i = 0; i < 3; i++)
        {
            var response = await client.PostAsJsonAsync("/api/v1/auth/external/google", new ExternalLoginRequestDto("garbage"));
            statuses.Add(response.StatusCode);
        }

        statuses.Should().Equal(HttpStatusCode.Unauthorized, HttpStatusCode.Unauthorized, HttpStatusCode.TooManyRequests);
    }
}
