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
using KinkConsentManager.Core.Domain.Options;
using KinkConsentManager.Core.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;

namespace KinkConsentManager.API.Tests.Integration;

/// <summary>
/// Opção C1 (versão 1.1.0): quem aceitou a 1.0.0 precisa aceitar de novo, uma única vez, e nada grava aceite de versão antiga.
/// </summary>
[TestFixture]
public sealed class TermsReacceptanceApiIntegrationTests
{
    private const string Password = "Str0ng!Password1";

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

    [TearDown]
    public void TearDown() => SetMinimumRequiredVersion("1.0.0");

    [OneTimeTearDown]
    public void OneTimeTearDown()
    {
        _client.Dispose();
        _factory.Dispose();
    }

    [Test]
    public async Task OldAcceptance_ShouldRequireNewAcceptanceOnLoginAndRefresh_ThenReleaseAccessAfterAcceptingCurrentVersion()
    {
        // Cenário: Versão mínima 1.1.0 e conta ativa cujo aceite é da 1.0.0 (a vigente é 1.1.0). Login, refresh, aceite recusado da versão antiga,
        // aceite da vigente, novo login, repetição do aceite e exclusão da conta.
        // Objetivo: Login e refresh devolvem HasAcceptedCurrentTerms=false; versão antiga explícita é recusada sem gravar;
        // aceitar a 1.1.0 libera o acesso e arquiva a 1.0.0 uma única vez; repetir não duplica; a exclusão mantém os dois registros.
        SetMinimumRequiredVersion("1.1.0");
        var (login, email) = NewIdentity();
        await AuthFlowTestHelper.RegisterAndActivateAsync(_client, _factory, login, email, Password);
        var userId = await DowngradeAcceptanceToVersion100Async(login);

        var loginResponse = await LoginAsync(login);
        var (refreshCookie, _) = AuthFlowTestHelper.ExtractRefreshCookie(loginResponse.Response);
        loginResponse.Body.User.HasAcceptedCurrentTerms.Should().BeFalse("o aceite da 1.0.0 não atende a versão mínima 1.1.0");
        loginResponse.Body.User.AcceptedTermsVersion.Should().Be("1.0.0");

        var refreshResponse = await AuthFlowTestHelper.PostWithRefreshCookieAsync<object>(
            _client, "/api/v1/auth/refresh", refreshCookie);
        refreshResponse.StatusCode.Should().Be(HttpStatusCode.OK);
        var refreshed = (await refreshResponse.Content.ReadFromJsonAsync<ServiceResponse<LoginResponseDto>>(JsonOptions))!.Data!;
        refreshed.User.HasAcceptedCurrentTerms.Should().BeFalse();

        var staleAccept = await AcceptAsync(refreshed.AccessToken, new AcceptTermsRequestDto(true, "1.0.0", "pt-BR"));
        staleAccept.StatusCode.Should().NotBe(HttpStatusCode.OK, "versão explícita diferente da vigente é recusada");
        (await ReadTermAsync(userId)).ConsentVersion.Should().Be(TermsConsentVersionType.V1_0_0);
        (await CountArchivesAsync(userId)).Should().Be(0);

        var accept = await AcceptAsync(refreshed.AccessToken, new AcceptTermsRequestDto(true, "1.1.0", "pt-BR"));
        accept.StatusCode.Should().Be(HttpStatusCode.OK);
        var accepted = (await accept.Content.ReadFromJsonAsync<ServiceResponse<UserKinkDto>>(JsonOptions))!.Data!;
        accepted.HasAcceptedCurrentTerms.Should().BeTrue();
        accepted.AcceptedTermsVersion.Should().Be("1.1.0");

        // O aceite grava, comprimido na própria linha, o que foi apresentado (Termos + Política vigentes) e o serviço interno o lê de volta.
        using (var scope = _factory.Services.CreateScope())
        {
            var current = await ReadTermAsync(userId);
            var text = await scope.ServiceProvider.GetRequiredService<ITermsDocumentService>().ReadAcceptedContentAsync(current.Id);
            current.TermsLanguage.Should().Be("pt-BR");
            text.Should().StartWith("# Termos de Uso").And.Contain("# Política de Privacidade");
        }

        var secondLogin = await LoginAsync(login);
        secondLogin.Body.User.HasAcceptedCurrentTerms.Should().BeTrue("depois de aceitar a 1.1.0 não volta à tela de aceite");

        var archives = await ReadArchivesAsync(userId);
        using (Assert.EnterMultipleScope())
        {
            archives.Should().ContainSingle();
            archives[0].ConsentVersion.Should().Be(TermsConsentVersionType.V1_0_0);
            archives[0].ArchiveReason.Should().Be(TermsArchiveReasonType.SupersededByNewVersion);
            archives[0].AccountDeletedAtUtc.Should().BeNull();
            archives[0].LoginSnapshot.Should().Be(login);
        }

        var repeated = await AcceptAsync(secondLogin.Body.AccessToken, new AcceptTermsRequestDto(true, "1.1.0", "pt-BR"));
        repeated.StatusCode.Should().Be(HttpStatusCode.OK);
        (await CountArchivesAsync(userId)).Should().Be(1, "repetir o aceite da mesma versão não gera novo arquivo");

        var delete = await SendAsync(
            HttpMethod.Delete, "/api/v1/account", secondLogin.Body.AccessToken, new DeleteAccountRequestDto(Password, "DELETE"));
        delete.StatusCode.Should().Be(HttpStatusCode.OK);

        var afterDelete = await ReadArchivesAsync(userId);
        using (Assert.EnterMultipleScope())
        {
            afterDelete.Should().HaveCount(2);
            afterDelete.Select(a => (a.ConsentVersion, a.ArchiveReason)).Should().BeEquivalentTo(new[]
            {
                (TermsConsentVersionType.V1_0_0, TermsArchiveReasonType.SupersededByNewVersion),
                (TermsConsentVersionType.V1_1_0, TermsArchiveReasonType.AccountDeleted)
            });
        }
    }

    [Test]
    public async Task OldAcceptance_WhenMinimumIsVersion100_ShouldNotRequireNewAcceptance()
    {
        // Cenário: Configuração versionada (vigente 1.1.0, mínima 1.0.0) e conta que aceitou a 1.0.0.
        // Objetivo: O login libera o acesso sem novo aceite e o registro continua dizendo 1.0.0, sem arquivo.
        var (login, email) = NewIdentity();
        await AuthFlowTestHelper.RegisterAndActivateAsync(_client, _factory, login, email, Password);
        var userId = await DowngradeAcceptanceToVersion100Async(login);

        var loginResponse = await LoginAsync(login);

        var term = await ReadTermAsync(userId);
        var archives = await CountArchivesAsync(userId);
        using (Assert.EnterMultipleScope())
        {
            loginResponse.Body.User.HasAcceptedCurrentTerms.Should().BeTrue();
            loginResponse.Body.User.AcceptedTermsVersion.Should().Be("1.0.0");
            term.ConsentVersion.Should().Be(TermsConsentVersionType.V1_0_0);
            archives.Should().Be(0);
        }
    }

    [Test]
    public async Task Register_WhenExplicitTermsVersionIsOld_ShouldBeRefusedWithoutCreatingAccount()
    {
        // Cenário: Cadastro de um cliente desatualizado que ainda envia termsVersion 1.0.0.
        // Objetivo: Recusa com a mensagem localizada de falha no aceite e não cria a conta (nada de aceite de texto não visto).
        var (login, email) = NewIdentity();
        var usersBefore = await CountUsersAsync();

        var response = await _client.PostAsJsonAsync(
            "/api/v1/auth/register",
            new RegisterUserKinkRequestDto(login, email, Password, Password, AcceptTerms: true, TermsVersion: "1.0.0"));
        var body = await response.Content.ReadFromJsonAsync<ServiceResponse<UserKinkDto>>(JsonOptions);

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().NotBe(HttpStatusCode.Created);
            body!.Success.Should().BeFalse();
            body.Errors.Should().Contain(e => e.MessageKey == AccountMessageKeys.TermsAcceptFailed);
        }

        (await CountUsersAsync()).Should().Be(usersBefore);
    }

    [Test]
    public void Startup_WhenMinimumRequiredVersionIsGreaterThanCurrent_ShouldFailWithThatCause()
    {
        // Cenário: Configuração inválida: CurrentVersion 1.0.0 com MinimumRequiredVersion 1.1.0 (mínima maior que a vigente).
        // Objetivo: A API não sobe (ValidateOnStart), em vez de exigir uma versão que ninguém consegue aceitar.
        const string variable = "TermsOfUse__MinimumRequiredVersion";
        var previous = Environment.GetEnvironmentVariable(variable);
        var previousCurrent = Environment.GetEnvironmentVariable("TermsOfUse__CurrentVersion");
        Environment.SetEnvironmentVariable(variable, "1.1.0");
        Environment.SetEnvironmentVariable("TermsOfUse__CurrentVersion", "1.0.0");
        try
        {
            using var factory = new CustomWebApplicationFactory();

            var act = () => _ = factory.Services;

            // A causa (OptionsValidationException citando MinimumRequiredVersion) é registrada no log de subida; o Program a converte em outra exceção.
            act.Should().Throw<Exception>();

            // A mensagem exata só aparece no log de subida; confere que estas opções falham pela causa esperada.
            var failure = new TermsOfUseOptionsValidator().Validate(
                null, new TermsOfUseOptions { CurrentVersion = "1.0.0", MinimumRequiredVersion = "1.1.0" });
            failure.Failures.Should().ContainSingle(f => f.Contains("MinimumRequiredVersion must not be greater than CurrentVersion"));
        }
        finally
        {
            Environment.SetEnvironmentVariable(variable, previous);
            Environment.SetEnvironmentVariable("TermsOfUse__CurrentVersion", previousCurrent);
        }
    }

    [Test]
    public void Startup_WhenConfigurationIsValid_ShouldExposeCurrentVersion110AndMinimumVersion100()
    {
        // Cenário: Host com o appsettings.json versionado.
        // Objetivo: CurrentVersion vale 1.1.0 e MinimumRequiredVersion vale 1.0.0 (quem já aceitou não aceita de novo).
        var options = _factory.Services.GetRequiredService<IOptions<TermsOfUseOptions>>().Value;

        using (Assert.EnterMultipleScope())
        {
            options.CurrentVersion.Should().Be("1.1.0");
            options.MinimumRequiredVersion.Should().Be("1.0.0");
        }
    }

    private void SetMinimumRequiredVersion(string version) =>
        _factory.Services.GetRequiredService<IOptions<TermsOfUseOptions>>().Value.MinimumRequiredVersion = version;

    private async Task<int> CountUsersAsync()
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<KinkConsentManagerDbContext>();
        return await db.UserKinks.AsNoTracking().CountAsync();
    }

    private static (string Login, string Email) NewIdentity()
    {
        var suffix = Guid.NewGuid().ToString("N")[..8];
        return ($"terms_{suffix}", $"terms_{suffix}@example.com");
    }

    private async Task<long> DowngradeAcceptanceToVersion100Async(string login)
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<KinkConsentManagerDbContext>();
        var term = await db.UserKinkAcceptedTerms.SingleAsync(t => t.LoginSnapshot == login);
        term.ConsentVersion = TermsConsentVersionType.V1_0_0;
        term.AcceptedAtUtc = DateTime.UtcNow.AddDays(-30);
        term.TermsLanguage = "pt-BR";
        term.TermsContentSha256 = new string('1', 64);
        db.AllowAcceptedTermWrites = true;
        await db.SaveChangesAsync();
        return term.UserKinkId!.Value;
    }

    private async Task<(HttpResponseMessage Response, LoginResponseDto Body)> LoginAsync(string login)
    {
        var response = await _client.PostAsJsonAsync(
            "/api/v1/auth/login", new LoginDto { LoginOrEmail = login, Password = Password });
        response.StatusCode.Should().Be(HttpStatusCode.OK);
        var body = (await response.Content.ReadFromJsonAsync<ServiceResponse<LoginResponseDto>>(JsonOptions))!.Data!;
        return (response, body);
    }

    private Task<HttpResponseMessage> AcceptAsync(string accessToken, AcceptTermsRequestDto request) =>
        SendAsync(HttpMethod.Post, "/api/v1/account/terms/accept", accessToken, request);

    private Task<HttpResponseMessage> SendAsync<T>(HttpMethod method, string uri, string accessToken, T payload)
    {
        var request = new HttpRequestMessage(method, uri) { Content = JsonContent.Create(payload, options: JsonOptions) };
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        return _client.SendAsync(request);
    }

    private async Task<KinkConsentManager.Core.Domain.Entities.UserKinkAcceptedTerm> ReadTermAsync(long userId)
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<KinkConsentManagerDbContext>();
        return await db.UserKinkAcceptedTerms.AsNoTracking().SingleAsync(t => t.UserKinkId == userId);
    }

    private async Task<int> CountArchivesAsync(long userId) => (await ReadArchivesAsync(userId)).Count;

    private async Task<List<KinkConsentManager.Core.Domain.Entities.UserKinkAcceptedTerm>> ReadArchivesAsync(long userId)
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<KinkConsentManagerDbContext>();
        return await db.UserKinkAcceptedTerms.AsNoTracking()
            .Where(a => a.OriginalUserKinkId == userId && a.UserKinkId == null)
            .ToListAsync();
    }
}
