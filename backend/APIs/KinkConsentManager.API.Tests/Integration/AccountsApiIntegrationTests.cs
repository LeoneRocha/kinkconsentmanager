using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using KinkConsentManager.Core.Domain.DTOs.Account;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.DTOs.Profiles;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Models;
using KinkConsentManager.Core.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;

namespace KinkConsentManager.API.Tests.Integration;

[TestFixture]
public sealed class AccountsApiIntegrationTests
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
    public async Task Endpoints_WhenUnauthenticated_ShouldReturn401Unauthorized()
    {
        var pwdResponse = await _client.PostAsJsonAsync(
            "/api/v1/account/password",
            new ChangePasswordRequestDto("OldStr0ng!1", "NewStr0ng!2", "NewStr0ng!2"));

        using var deleteReq = new HttpRequestMessage(HttpMethod.Delete, "/api/v1/account")
        {
            Content = JsonContent.Create(new DeleteAccountRequestDto("OldStr0ng!1", "DELETE"), options: JsonOptions)
        };
        var deleteResponse = await _client.SendAsync(deleteReq);

        pwdResponse.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        deleteResponse.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Test]
    public async Task AccountLifecycle_ChangePasswordAndLgpdDelete_ShouldRevokeTokensAndLeaveZeroResidualRows()
    {
        // Cenário: Ciclo completo CA-01..CA-04:
        // register -> activate -> login -> change password (erro senha errada + sucesso + refresh antigo falha + login novo OK)
        // -> cria profile + checklist completo + share público -> delete inválido (confirmação/senha erradas) mantém dados
        // -> delete válido remove UserKink + Profile + Checklist + Share + RefreshTokens sem residuais.
        var suffix = Guid.NewGuid().ToString("N")[..8];
        var login = $"acc_{suffix}";
        var email = $"acc_{suffix}@example.com";
        const string initialPassword = "Str0ng!Password1";
        const string updatedPassword = "NewStr0ng!Password2";

        var (initialTokens, initialRefreshCookie) = await RegisterAndLoginWithCookieAsync(login, email, initialPassword);
        var userKinkId = initialTokens.User.Id;

        // 1. Troca de senha com senha atual incorreta -> 401 sem alterar hash
        var wrongPwdRes = await SendAuthorizedAsync(
            HttpMethod.Post,
            "/api/v1/account/password",
            initialTokens.AccessToken,
            new ChangePasswordRequestDto("WrongStr0ng!0", updatedPassword, updatedPassword));
        wrongPwdRes.StatusCode.Should().Be(HttpStatusCode.Unauthorized);

        // 2. Troca de senha válida -> 200 e revoga refresh tokens ativos
        var changePwdRes = await SendAuthorizedAsync(
            HttpMethod.Post,
            "/api/v1/account/password",
            initialTokens.AccessToken,
            new ChangePasswordRequestDto(initialPassword, updatedPassword, updatedPassword));
        var changePwdBody = await changePwdRes.Content.ReadFromJsonAsync<ServiceResponse<bool>>(JsonOptions);

        changePwdRes.StatusCode.Should().Be(HttpStatusCode.OK);
        changePwdBody!.Success.Should().BeTrue();
        changePwdBody.MessageKey.Should().Be(AccountMessageKeys.PasswordChanged);

        // Refresh token antigo deve falhar após a troca de senha
        var staleRefreshRes = await AuthFlowTestHelper.PostWithRefreshCookieAsync<object>(
            _client,
            "/api/v1/auth/refresh",
            initialRefreshCookie);
        staleRefreshRes.StatusCode.Should().Be(HttpStatusCode.Unauthorized);

        // Login com a senha antiga falha; com a nova senha funciona
        var oldLoginRes = await _client.PostAsJsonAsync(
            "/api/v1/auth/login",
            new LoginDto { LoginOrEmail = login, Password = initialPassword });
        oldLoginRes.StatusCode.Should().Be(HttpStatusCode.Unauthorized);

        var newLoginRes = await _client.PostAsJsonAsync(
            "/api/v1/auth/login",
            new LoginDto { LoginOrEmail = login, Password = updatedPassword });
        newLoginRes.StatusCode.Should().Be(HttpStatusCode.OK);
        var activeTokens = (await newLoginRes.Content.ReadFromJsonAsync<ServiceResponse<LoginResponseDto>>(JsonOptions))!.Data!;

        // 3. Popula profile + checklist completo + share público antes da exclusão LGPD
        var profileRes = await SendAuthorizedAsync(
            HttpMethod.Put,
            "/api/v1/profile",
            activeTokens.AccessToken,
            new UpsertUserKinkProfileRequestDto(
                "LgpdNick",
                ["top"],
                ProfilePainToleranceType.Medium,
                ProfileExperienceLevelType.None,
                null,
                ProfileExperienceLevelType.None,
                null,
                [new ProfileRelationshipType { Kind = ProfileRelationshipTypeKindType.Monogamy }],
                [new ProfileLocation { Kind = ProfileLocationKindType.Private }],
                [new ProfileInterestCategory { Kind = ProfileInterestCategoryKindType.Bondage }]));
        profileRes.StatusCode.Should().Be(HttpStatusCode.OK);

        var checklistRes = await SendAuthorizedAsync(
            HttpMethod.Put,
            "/api/v1/checklists/current",
            activeTokens.AccessToken,
            new UpsertUserKinkChecklistRequestDto("1.0.0", "pt-BR", BuildCompleteAnswersJson(), DateTime.UtcNow));
        checklistRes.StatusCode.Should().Be(HttpStatusCode.OK);

        var shareRes = await SendAuthorizedAsync(
            HttpMethod.Post,
            "/api/v1/checklists/current/share",
            activeTokens.AccessToken,
            new GenerateChecklistShareRequestDto(false));
        shareRes.StatusCode.Should().Be(HttpStatusCode.OK);
        var shareToken = (await shareRes.Content.ReadFromJsonAsync<ServiceResponse<ChecklistShareDto>>(JsonOptions))!.Data!.ShareToken;

        // 4. Tentativas inválidas de delete (confirmação errada e senha errada) não removem nada
        var badConfirmRes = await SendAuthorizedAsync(
            HttpMethod.Delete,
            "/api/v1/account",
            activeTokens.AccessToken,
            new DeleteAccountRequestDto(updatedPassword, "WRONG"));
        badConfirmRes.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);

        var badPwdDeleteRes = await SendAuthorizedAsync(
            HttpMethod.Delete,
            "/api/v1/account",
            activeTokens.AccessToken,
            new DeleteAccountRequestDto("WrongStr0ng!99", "DELETE"));
        badPwdDeleteRes.StatusCode.Should().Be(HttpStatusCode.Unauthorized);

        // Dados permanecem acessíveis antes do delete válido
        var stillExistsProfile = await SendAuthorizedAsync(HttpMethod.Get, "/api/v1/profile", activeTokens.AccessToken);
        stillExistsProfile.StatusCode.Should().Be(HttpStatusCode.OK);

        // 5. Delete definitivo válido -> 200 Account.Deleted + 0 residual em todas as tabelas
        var deleteRes = await SendAuthorizedAsync(
            HttpMethod.Delete,
            "/api/v1/account",
            activeTokens.AccessToken,
            new DeleteAccountRequestDto(updatedPassword, "DELETE"));
        var deleteBody = await deleteRes.Content.ReadFromJsonAsync<ServiceResponse<bool>>(JsonOptions);

        deleteRes.StatusCode.Should().Be(HttpStatusCode.OK);
        deleteBody!.Success.Should().BeTrue();
        deleteBody.MessageKey.Should().Be(AccountMessageKeys.Deleted);
        var (_, deleteClearHeader) = AuthFlowTestHelper.ExtractRefreshCookie(deleteRes);
        deleteClearHeader.ToLowerInvariant().Should().Contain("expires=thu, 01 jan 1970");

        // Share público deve retornar 404 (inclusive cache invalidado)
        var publicShareAfterDelete = await _client.GetAsync($"/api/v1/shared-checklists/{shareToken}");
        publicShareAfterDelete.StatusCode.Should().Be(HttpStatusCode.NotFound);

        // Login pós-delete falha
        var loginAfterDelete = await _client.PostAsJsonAsync(
            "/api/v1/auth/login",
            new LoginDto { LoginOrEmail = login, Password = updatedPassword });
        loginAfterDelete.StatusCode.Should().Be(HttpStatusCode.Unauthorized);

        // Verifica diretamente no DbContext que todas as tabelas possuem 0 linhas para userKinkId
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<KinkConsentManagerDbContext>();

        using (Assert.EnterMultipleScope())
        {
            (await db.UserKinks.CountAsync(u => u.Id == userKinkId)).Should().Be(0);
            (await db.UserKinkProfiles.CountAsync(p => p.UserKinkId == userKinkId)).Should().Be(0);
            (await db.UserKinkCheclists.CountAsync(c => c.UserKinkId == userKinkId)).Should().Be(0);
            (await db.UserKinkChecklistShares.CountAsync(s => s.UserKinkId == userKinkId)).Should().Be(0);
            (await db.UserKinkRefreshTokens.CountAsync(t => t.UserKinkId == userKinkId)).Should().Be(0);
            (await db.UserKinkAcceptedTerms.CountAsync(c => c.UserKinkId == userKinkId)).Should().Be(0);

            // Exceção documentada à R-GOV-ACCOUNT-DELETION: a prova do aceite sobrevive na mesma tabela, solta da conta (UserKinkId nulo).
            var archives = await db.UserKinkAcceptedTerms.AsNoTracking()
                .Where(a => a.OriginalUserKinkId == userKinkId)
                .ToListAsync();
            archives.Should().ContainSingle();
            archives[0].ConsentVersion.Should().Be(TermsConsentVersionType.V1_1_0);
            archives[0].LoginSnapshot.Should().Be(login);
            archives[0].ArchiveReason.Should().Be(TermsArchiveReasonType.AccountDeleted);
            archives[0].UserKinkId.Should().BeNull();
        }
    }

    private string BuildCompleteAnswersJson()
    {
        using var scope = _factory.Services.CreateScope();
        var catalog = scope.ServiceProvider.GetRequiredService<IChecklistSchemaCatalog>();
        var schema = catalog.GetSchema("1.0.0")!;
        var map = new Dictionary<string, object>(StringComparer.Ordinal);
        foreach (var item in schema.Items)
        {
            map[item.Id] = item.Type switch
            {
                ChecklistQuestionType.ScaleMatrix => new { primaryScale = "enjoy" },
                ChecklistQuestionType.SingleChoice => new { selectedOption = item.Options[0].LegacyId },
                ChecklistQuestionType.MultipleChoice => new { selectedOptions = new[] { item.Options[0].LegacyId } },
                ChecklistQuestionType.RestrictedText => new { customText = "Safety note" },
                _ => new { primaryScale = "not_applicable" }
            };
        }

        return JsonSerializer.Serialize(map);
    }

    private async Task<(LoginResponseDto Data, string RefreshCookie)> RegisterAndLoginWithCookieAsync(
        string login,
        string email,
        string password)
    {
        await AuthFlowTestHelper.RegisterAndActivateAsync(_client, _factory, login, email, password);

        var loginRes = await _client.PostAsJsonAsync(
            "/api/v1/auth/login",
            new LoginDto
            {
                LoginOrEmail = login,
                Password = password
            });
        loginRes.StatusCode.Should().Be(HttpStatusCode.OK);

        var body = await loginRes.Content.ReadFromJsonAsync<ServiceResponse<LoginResponseDto>>(JsonOptions);
        var (cookie, _) = AuthFlowTestHelper.ExtractRefreshCookie(loginRes);
        return (body!.Data!, cookie);
    }

    private async Task<HttpResponseMessage> SendAuthorizedAsync(
        HttpMethod method,
        string uri,
        string accessToken,
        object? payload = null)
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
