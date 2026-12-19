using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using KinkConsentManager.Core.Domain.DTOs.Account;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;

namespace KinkConsentManager.API.Tests.Integration;

/// <summary>Base compartilhada pelos testes de vínculo múltiplo (flag alternado por fábrica).</summary>
public abstract class ExternalLinkingApiTestBase
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web)
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new JsonStringEnumConverter() }
    };

    protected CustomWebApplicationFactory Factory { get; private set; } = null!;

    protected HttpClient Client { get; private set; } = null!;

    protected abstract bool MultipleProvidersEnabled { get; }

    [OneTimeSetUp]
    public void OneTimeSetUp()
    {
        Factory = new CustomWebApplicationFactory(multipleProvidersEnabled: MultipleProvidersEnabled);
        Client = Factory.CreateClient();
    }

    [OneTimeTearDown]
    public void OneTimeTearDown()
    {
        Client.Dispose();
        Factory.Dispose();
    }

    protected static string NewSubject() => Guid.NewGuid().ToString("N");

    protected static async Task<ServiceResponse<T>> ReadAsync<T>(HttpResponseMessage response) =>
        (await response.Content.ReadFromJsonAsync<ServiceResponse<T>>(JsonOptions))!;

    protected async Task<ExternalLoginResponseDto> GoogleOnlyAccountAsync(string subject) =>
        (await ReadAsync<ExternalLoginResponseDto>(
            await Client.PostAsJsonAsync("/api/v1/auth/external/google", new ExternalLoginRequestDto(FakeGoogleIdentityAdapter.Valid(subject)))))
        .Data!;

    protected async Task<(LoginResponseDto Data, string RefreshCookie)> PasswordAccountAsync()
    {
        var suffix = Guid.NewGuid().ToString("N")[..8];
        var login = $"mlk_{suffix}";
        const string password = "Str0ng!Password1";
        await AuthFlowTestHelper.RegisterAndActivateAsync(Client, Factory, login, $"{login}@example.com", password);
        var response = await Client.PostAsJsonAsync("/api/v1/auth/login", new LoginDto { LoginOrEmail = login, Password = password });
        response.StatusCode.Should().Be(HttpStatusCode.OK);
        var (cookie, _) = AuthFlowTestHelper.ExtractRefreshCookie(response);
        return ((await ReadAsync<LoginResponseDto>(response)).Data!, cookie);
    }

    protected async Task AddMicrosoftLinkAsync(long userId)
    {
        using var scope = Factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<KinkConsentManagerDbContext>();
        db.UserKinkExternalLogins.Add(new UserKinkExternalLogin
        {
            UserKinkId = userId,
            Provider = ExternalIdentityProvider.Microsoft,
            ProviderSubjectHash = $"test-hash-{Guid.NewGuid():N}",
            ProviderSubjectHashVersion = 1,
            LinkedAtUtc = DateTime.UtcNow
        });
        await db.SaveChangesAsync();
    }

    protected async Task SeedAcceptedTermAsync(long userId, string loginSnapshot)
    {
        using var scope = Factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<KinkConsentManagerDbContext>();
        db.UserKinkAcceptedTerms.Add(new UserKinkAcceptedTerm
        {
            UserKinkId = userId,
            ConsentType = TermsConsentType.TermsOfUse,
            ConsentVersion = TermsConsentVersionType.V1_0_0,
            Accepted = true,
            AcceptedAtUtc = DateTime.UtcNow,
            AcceptedIp = "203.0.113.9",
            Source = TermsAcceptanceSourceType.ExternalLoginPrompt,
            LoginSnapshot = loginSnapshot
        });
        await db.SaveChangesAsync();
    }

    protected async Task<int> CountLinksAsync(long userId)
    {
        using var scope = Factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<KinkConsentManagerDbContext>();
        return await db.UserKinkExternalLogins.CountAsync(l => l.UserKinkId == userId);
    }

    protected async Task<int> CountArchivesAsync(long userId)
    {
        using var scope = Factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<KinkConsentManagerDbContext>();
        return await db.UserKinkAcceptedTerms.CountAsync(a => a.OriginalUserKinkId == userId && a.UserKinkId == null);
    }

    protected async Task<bool> UserExistsAsync(long userId)
    {
        using var scope = Factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<KinkConsentManagerDbContext>();
        return await db.UserKinks.AnyAsync(u => u.Id == userId);
    }

    protected async Task<HttpResponseMessage> SendAsync(
        HttpMethod method,
        string uri,
        string? accessToken,
        object? payload = null,
        string? acceptLanguage = null,
        string? refreshCookie = null)
    {
        using var request = new HttpRequestMessage(method, uri);
        if (accessToken is not null)
        {
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        }

        if (acceptLanguage is not null)
        {
            request.Headers.AcceptLanguage.ParseAdd(acceptLanguage);
        }

        if (refreshCookie is not null)
        {
            request.Headers.Add("Cookie", $"kcm_refresh_token={Uri.EscapeDataString(refreshCookie)}");
        }

        if (payload is not null)
        {
            request.Content = JsonContent.Create(payload, options: JsonOptions);
        }

        return await Client.SendAsync(request);
    }
}

[TestFixture]
public sealed class ExternalLinkingDisabledApiIntegrationTests : ExternalLinkingApiTestBase
{
    protected override bool MultipleProvidersEnabled => false;

    [TestCase("en-US", "Linking more than one sign-in provider is disabled in this environment.")]
    [TestCase("pt-BR", "Vincular mais de um provedor de login está desativado neste ambiente.")]
    [TestCase("es-ES", "Vincular más de un proveedor de inicio de sesión está desactivado en este entorno.")]
    public async Task Link_WhenFlagDisabledAndOtherProviderLinked_ShouldReturn403WithLocalizedMessage(string culture, string expected)
    {
        // Cenário: flag MultipleProvidersEnabled=false (variável de ambiente) e conta já vinculada ao Google tenta vincular Microsoft.
        // Objetivo: 403 com a chave nova, mensagem localizada nos 3 idiomas e nenhum vínculo novo gravado.
        var google = await GoogleOnlyAccountAsync(NewSubject());

        var response = await SendAsync(
            HttpMethod.Post,
            "/api/v1/account/external-logins/microsoft",
            google.AccessToken,
            new LinkExternalLoginRequestDto(FakeMicrosoftIdentityAdapter.Valid(NewSubject())),
            culture);
        var body = await ReadAsync<UserKinkDto>(response);

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(HttpStatusCode.Forbidden);
            body.MessageKey.Should().Be(AuthenticationMessageKeys.ExternalMultipleLinksDisabled);
            body.Message.Should().Be(expected);
            (await CountLinksAsync(google.User.Id)).Should().Be(1);
        }
    }

    [Test]
    public async Task Link_WhenFlagDisabledAndNoLinks_ShouldLinkFirstProviderAndKeepConflictForSameProvider()
    {
        // Cenário: conta com senha sem vínculos vincula Google; depois tenta outra identidade Google.
        // Objetivo: o primeiro vínculo é permitido (200) e o mesmo provedor continua 409, não 403.
        var (tokens, _) = await PasswordAccountAsync();

        var first = await SendAsync(
            HttpMethod.Post,
            "/api/v1/account/external-logins/google",
            tokens.AccessToken,
            new LinkExternalLoginRequestDto(FakeGoogleIdentityAdapter.Valid(NewSubject())));
        var again = await SendAsync(
            HttpMethod.Post,
            "/api/v1/account/external-logins/google",
            tokens.AccessToken,
            new LinkExternalLoginRequestDto(FakeGoogleIdentityAdapter.Valid(NewSubject())));

        using (Assert.EnterMultipleScope())
        {
            first.StatusCode.Should().Be(HttpStatusCode.OK);
            again.StatusCode.Should().Be(HttpStatusCode.Conflict);
            (await ReadAsync<UserKinkDto>(again)).MessageKey.Should().Be(AuthenticationMessageKeys.ExternalProviderAlreadyLinked);
        }
    }

    [Test]
    public async Task Unlink_WhenFlagDisabledAndTwoLinks_ShouldStillAllowAndKeepAccountWithoutPassword()
    {
        // Cenário: conta sem senha com Google e Microsoft (inserido no banco) remove o Google com o flag desligado.
        // Objetivo: desvincular independe do flag; a conta permanece com o outro provedor, sem pedir confirmação.
        var google = await GoogleOnlyAccountAsync(NewSubject());
        await AddMicrosoftLinkAsync(google.User.Id);

        var response = await SendAsync(HttpMethod.Delete, "/api/v1/account/external-logins/google", google.AccessToken);
        var body = await ReadAsync<UserKinkDto>(response);

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(HttpStatusCode.OK);
            body.Data!.LinkedProviders.Should().Equal(ExternalIdentityProvider.Microsoft);
            body.Data.AccountDeleted.Should().BeFalse();
            (await UserExistsAsync(google.User.Id)).Should().BeTrue();
        }
    }

    [Test]
    public async Task UnlinkEndpoints_WithoutBearer_ShouldReturn401()
    {
        // Cenário: chamadas anônimas aos dois endpoints de desvínculo.
        // Objetivo: ambos exigem autenticação.
        var all = await SendAsync(HttpMethod.Delete, "/api/v1/account/external-logins", null);
        var one = await SendAsync(HttpMethod.Delete, "/api/v1/account/external-logins/google", null);

        using (Assert.EnterMultipleScope())
        {
            all.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
            one.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        }
    }

    [Test]
    public async Task UnlinkAll_WithPasswordAndTwoLinks_ShouldRemoveAllKeepAccountAndCurrentSession()
    {
        // Cenário: conta com senha, Google (via API) e Microsoft (banco), "desvincular todos".
        // Objetivo: 0 vínculos, conta e sessão atual preservadas, outras sessões revogadas.
        var (tokens, currentCookie) = await PasswordAccountAsync();
        var subject = NewSubject();
        await SendAsync(
            HttpMethod.Post,
            "/api/v1/account/external-logins/google",
            tokens.AccessToken,
            new LinkExternalLoginRequestDto(FakeGoogleIdentityAdapter.Valid(subject)));
        await AddMicrosoftLinkAsync(tokens.User.Id);
        var otherSignIn = await Client.PostAsJsonAsync("/api/v1/auth/external/google", new ExternalLoginRequestDto(FakeGoogleIdentityAdapter.Valid(subject)));
        var (otherCookie, _) = AuthFlowTestHelper.ExtractRefreshCookie(otherSignIn);

        var response = await SendAsync(HttpMethod.Delete, "/api/v1/account/external-logins", tokens.AccessToken, refreshCookie: currentCookie);
        var body = await ReadAsync<UserKinkDto>(response);
        var currentRefresh = await AuthFlowTestHelper.PostWithRefreshCookieAsync<object>(Client, "/api/v1/auth/refresh", currentCookie);
        var otherRefresh = await AuthFlowTestHelper.PostWithRefreshCookieAsync<object>(Client, "/api/v1/auth/refresh", otherCookie);

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(HttpStatusCode.OK);
            body.MessageKey.Should().Be(AuthenticationMessageKeys.ExternalAllUnlinked);
            body.Data!.LinkedProviders.Should().BeEmpty();
            body.Data.AccountDeleted.Should().BeFalse();
            (await CountLinksAsync(tokens.User.Id)).Should().Be(0);
            (await UserExistsAsync(tokens.User.Id)).Should().BeTrue();
            currentRefresh.StatusCode.Should().Be(HttpStatusCode.OK);
            otherRefresh.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        }
    }

    [Test]
    public async Task UnlinkAll_WithoutPasswordAndWithoutConfirmation_ShouldReturn422AndKeepEverything()
    {
        // Cenário: conta sem senha pede "desvincular todos" sem confirmAccountDeletion.
        // Objetivo: 422 e nada apagado (vínculos e conta intactos).
        var google = await GoogleOnlyAccountAsync(NewSubject());
        await AddMicrosoftLinkAsync(google.User.Id);

        var response = await SendAsync(HttpMethod.Delete, "/api/v1/account/external-logins", google.AccessToken);

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
            (await ReadAsync<UserKinkDto>(response)).MessageKey.Should().Be(AuthenticationMessageKeys.ExternalUnlinkWouldLockAccount);
            (await CountLinksAsync(google.User.Id)).Should().Be(2);
            (await UserExistsAsync(google.User.Id)).Should().BeTrue();
        }
    }

    [Test]
    public async Task UnlinkAll_WithoutPasswordAndConfirmation_ShouldDeleteAccountWithCascadeAndRevokeSessions()
    {
        // Cenário: D-09 — conta sem senha confirma a exclusão com reautenticação Google recente.
        // Objetivo: conta, vínculos e sessões somem (cascade); a resposta indica accountDeleted e o aceite dos Termos permanece no arquivo.
        var subject = NewSubject();
        var google = await GoogleOnlyAccountAsync(subject);
        await AddMicrosoftLinkAsync(google.User.Id);
        await SeedAcceptedTermAsync(google.User.Id, "unlink_all_archive_login");

        var response = await SendAsync(
            HttpMethod.Delete,
            "/api/v1/account/external-logins?confirmAccountDeletion=true",
            google.AccessToken,
            new UnlinkExternalLoginRequestDto(null, ExternalIdentityProvider.Google, FakeGoogleIdentityAdapter.Valid(subject)));
        var body = await ReadAsync<UserKinkDto>(response);

        using var scope = Factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<KinkConsentManagerDbContext>();
        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(HttpStatusCode.OK);
            body.Data!.AccountDeleted.Should().BeTrue();
            (await db.UserKinks.CountAsync(u => u.Id == google.User.Id)).Should().Be(0);
            (await db.UserKinkExternalLogins.CountAsync(l => l.UserKinkId == google.User.Id)).Should().Be(0);
            (await db.UserKinkRefreshTokens.CountAsync(t => t.UserKinkId == google.User.Id)).Should().Be(0);
            (await db.UserKinkAcceptedTerms.CountAsync(a => a.OriginalUserKinkId == google.User.Id && a.UserKinkId == null)).Should().Be(1);
        }
    }

    [Test]
    public async Task UnlinkLastProvider_WithConfirmationButStaleReauth_ShouldRejectAndKeepAccount()
    {
        // Cenário: confirmAccountDeletion=true, porém com ID token antigo (mesmo nível de exigência da exclusão de conta).
        // Objetivo: 401 e a conta e o vínculo permanecem.
        var subject = NewSubject();
        var google = await GoogleOnlyAccountAsync(subject);

        var response = await SendAsync(
            HttpMethod.Delete,
            "/api/v1/account/external-logins/google?confirmAccountDeletion=true",
            google.AccessToken,
            new UnlinkExternalLoginRequestDto(null, ExternalIdentityProvider.Google, FakeGoogleIdentityAdapter.Stale(subject)));

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
            (await ReadAsync<UserKinkDto>(response)).MessageKey.Should().Be(AuthenticationMessageKeys.ExternalReauthExpired);
            (await UserExistsAsync(google.User.Id)).Should().BeTrue();
            (await CountLinksAsync(google.User.Id)).Should().Be(1);
        }
    }

    [Test]
    public async Task UnlinkLastProvider_WithConfirmationAndReauthOfOtherSubject_ShouldRejectAndKeepAccount()
    {
        // Cenário: confirmAccountDeletion=true, porém a reautenticação Google é de outra pessoa (sub diferente do vinculado).
        // Objetivo: 401 ExternalReauthMismatch; a conta e o vínculo permanecem.
        var google = await GoogleOnlyAccountAsync(NewSubject());

        var response = await SendAsync(
            HttpMethod.Delete,
            "/api/v1/account/external-logins/google?confirmAccountDeletion=true",
            google.AccessToken,
            new UnlinkExternalLoginRequestDto(null, ExternalIdentityProvider.Google, FakeGoogleIdentityAdapter.Valid(NewSubject())));

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
            (await ReadAsync<UserKinkDto>(response)).MessageKey.Should().Be(AuthenticationMessageKeys.ExternalReauthMismatch);
            (await UserExistsAsync(google.User.Id)).Should().BeTrue();
            (await CountLinksAsync(google.User.Id)).Should().Be(1);
        }
    }

    [Test]
    public async Task UnlinkAll_WithConfirmationAndReauthOfUnlinkedProvider_ShouldRejectAndKeepAccount()
    {
        // Cenário: "Desvincular todos" com confirmação, mas a reautenticação é Microsoft e a conta só tem Google vinculado.
        // Objetivo: 401 ExternalReauthMismatch; nada é removido.
        var google = await GoogleOnlyAccountAsync(NewSubject());

        var response = await SendAsync(
            HttpMethod.Delete,
            "/api/v1/account/external-logins?confirmAccountDeletion=true",
            google.AccessToken,
            new UnlinkExternalLoginRequestDto(null, ExternalIdentityProvider.Microsoft, FakeMicrosoftIdentityAdapter.Valid(NewSubject())));

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
            (await ReadAsync<UserKinkDto>(response)).MessageKey.Should().Be(AuthenticationMessageKeys.ExternalReauthMismatch);
            (await UserExistsAsync(google.User.Id)).Should().BeTrue();
            (await CountLinksAsync(google.User.Id)).Should().Be(1);
        }
    }

    [Test]
    public async Task UnlinkLastProvider_WithConfirmationAndFreshReauth_ShouldDeleteAccount()
    {
        // Cenário: D-09 pelo botão da linha — último vínculo de conta sem senha, com confirmação e reautenticação.
        // Objetivo: conta e vínculo removidos, accountDeleted=true; o aceite dos Termos permanece no arquivo.
        var subject = NewSubject();
        var google = await GoogleOnlyAccountAsync(subject);
        await SeedAcceptedTermAsync(google.User.Id, "unlink_archive_login");

        var response = await SendAsync(
            HttpMethod.Delete,
            "/api/v1/account/external-logins/google?confirmAccountDeletion=true",
            google.AccessToken,
            new UnlinkExternalLoginRequestDto(null, ExternalIdentityProvider.Google, FakeGoogleIdentityAdapter.Valid(subject)));
        var body = await ReadAsync<UserKinkDto>(response);

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(HttpStatusCode.OK);
            body.Data!.AccountDeleted.Should().BeTrue();
            (await UserExistsAsync(google.User.Id)).Should().BeFalse();
            (await CountLinksAsync(google.User.Id)).Should().Be(0);
            (await CountArchivesAsync(google.User.Id)).Should().Be(1);
        }
    }

    [Test]
    public async Task UnlinkLastProvider_WithPassword_ShouldKeepAccountEvenWithConfirmationFlag()
    {
        // Cenário: conta com senha desvincula o último provedor, mesmo enviando confirmAccountDeletion=true.
        // Objetivo: desvínculo comum; a conta não é excluída.
        var (tokens, _) = await PasswordAccountAsync();
        await SendAsync(
            HttpMethod.Post,
            "/api/v1/account/external-logins/google",
            tokens.AccessToken,
            new LinkExternalLoginRequestDto(FakeGoogleIdentityAdapter.Valid(NewSubject())));

        var response = await SendAsync(HttpMethod.Delete, "/api/v1/account/external-logins/google?confirmAccountDeletion=true", tokens.AccessToken);
        var body = await ReadAsync<UserKinkDto>(response);

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(HttpStatusCode.OK);
            body.Data!.AccountDeleted.Should().BeFalse();
            (await UserExistsAsync(tokens.User.Id)).Should().BeTrue();
        }
    }
}

[TestFixture]
public sealed class ExternalLinkingEnabledApiIntegrationTests : ExternalLinkingApiTestBase
{
    protected override bool MultipleProvidersEnabled => true;

    [Test]
    public async Task Link_WhenFlagEnabledAndOtherProviderLinked_ShouldLinkSecondProvider()
    {
        // Cenário: flag ligado (variável de ambiente) e conta com Google vincula Microsoft.
        // Objetivo: 200 e os dois provedores persistidos.
        var google = await GoogleOnlyAccountAsync(NewSubject());

        var response = await SendAsync(
            HttpMethod.Post,
            "/api/v1/account/external-logins/microsoft",
            google.AccessToken,
            new LinkExternalLoginRequestDto(FakeMicrosoftIdentityAdapter.Valid(NewSubject())));
        var body = await ReadAsync<UserKinkDto>(response);

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(HttpStatusCode.OK);
            body.Data!.LinkedProviders.Should().BeEquivalentTo(
                [ExternalIdentityProvider.Google, ExternalIdentityProvider.Microsoft]);
            (await CountLinksAsync(google.User.Id)).Should().Be(2);
        }
    }

    [Test]
    public async Task Link_WhenConcurrentRequestsForDifferentProviders_ShouldPersistBothWithoutDuplicates()
    {
        // Cenário: BE-2.4 / RK-04 — conta com senha recebe, ao mesmo tempo, o vínculo do Google e o da Microsoft.
        // Objetivo: ambos persistidos uma única vez (índices únicos), sem duplicar nem derrubar a conta.
        var (tokens, _) = await PasswordAccountAsync();

        var results = await Task.WhenAll(
            SendAsync(
                HttpMethod.Post,
                "/api/v1/account/external-logins/google",
                tokens.AccessToken,
                new LinkExternalLoginRequestDto(FakeGoogleIdentityAdapter.Valid(NewSubject()))),
            SendAsync(
                HttpMethod.Post,
                "/api/v1/account/external-logins/microsoft",
                tokens.AccessToken,
                new LinkExternalLoginRequestDto(FakeMicrosoftIdentityAdapter.Valid(NewSubject()))));

        using var scope = Factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<KinkConsentManagerDbContext>();
        var providers = await db.UserKinkExternalLogins
            .Where(l => l.UserKinkId == tokens.User.Id)
            .Select(l => l.Provider)
            .ToListAsync();

        using (Assert.EnterMultipleScope())
        {
            results.Should().OnlyContain(r => r.StatusCode == HttpStatusCode.OK);
            providers.Should().BeEquivalentTo([ExternalIdentityProvider.Google, ExternalIdentityProvider.Microsoft]);
        }
    }
}
