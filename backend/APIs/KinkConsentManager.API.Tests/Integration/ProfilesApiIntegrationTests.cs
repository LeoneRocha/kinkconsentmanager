using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.DTOs.Profiles;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Models;
using Microsoft.Extensions.DependencyInjection;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;

namespace KinkConsentManager.API.Tests.Integration;

[TestFixture]
public sealed class ProfilesApiIntegrationTests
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
        var getResponse = await _client.GetAsync("/api/v1/profile");
        var putResponse = await _client.PutAsJsonAsync("/api/v1/profile", CreateValidRequest("Anon"));

        getResponse.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        putResponse.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Test]
    public async Task ProfileLifecycle_RegisterGet404PutGetUpdate_ShouldKeepStableId()
    {
        var suffix = Guid.NewGuid().ToString("N")[..8];
        var tokens = await RegisterAndLoginAsync($"prof_{suffix}", $"prof_{suffix}@example.com", "Str0ng!Password1");

        var initialGet = await SendAuthorizedAsync(HttpMethod.Get, "/api/v1/profile", tokens.AccessToken);
        initialGet.StatusCode.Should().Be(HttpStatusCode.NotFound);
        var initialBody = await initialGet.Content.ReadFromJsonAsync<ServiceResponse<UserKinkProfileDto>>(JsonOptions);
        initialBody!.MessageKey.Should().Be(ProfileMessageKeys.ProfileNotFound);

        var put1 = await SendAuthorizedAsync(
            HttpMethod.Put,
            "/api/v1/profile",
            tokens.AccessToken,
            CreateValidRequest("FirstNick"));
        var put1Body = await put1.Content.ReadFromJsonAsync<ServiceResponse<UserKinkProfileDto>>(JsonOptions);

        put1.StatusCode.Should().Be(HttpStatusCode.OK);
        put1Body!.Success.Should().BeTrue();
        put1Body.MessageKey.Should().Be(ProfileMessageKeys.ProfileSaved);
        put1Body.Data!.DisplayName.Should().Be("FirstNick");
        put1Body.Data.AccountKind.Should().Be(AccountKind.General);
        put1Body.Data.PlanTier.Should().Be(PlanTier.Free);
        put1Body.Data.Roles.Should().Contain("top");
        var createdId = put1Body.Data.Id;

        var getAfterPut = await SendAuthorizedAsync(HttpMethod.Get, "/api/v1/profile", tokens.AccessToken);
        var getBody = await getAfterPut.Content.ReadFromJsonAsync<ServiceResponse<UserKinkProfileDto>>(JsonOptions);

        getAfterPut.StatusCode.Should().Be(HttpStatusCode.OK);
        getBody!.Data!.Id.Should().Be(createdId);
        getBody.Data.DisplayName.Should().Be("FirstNick");
        getBody.MessageKey.Should().Be(ProfileMessageKeys.ProfileRetrieved);

        var put2 = await SendAuthorizedAsync(
            HttpMethod.Put,
            "/api/v1/profile",
            tokens.AccessToken,
            CreateValidRequest("SecondNick"));
        var put2Body = await put2.Content.ReadFromJsonAsync<ServiceResponse<UserKinkProfileDto>>(JsonOptions);

        put2.StatusCode.Should().Be(HttpStatusCode.OK);
        put2Body!.Data!.Id.Should().Be(createdId);
        put2Body.Data.DisplayName.Should().Be("SecondNick");
    }

    [Test]
    public async Task ProfileChecklistDefaults_PutGetPreserveClearAndInvalid_ShouldFollowSemantics()
    {
        // Cenário: Dono grava defaults, relê, reenvia sem o campo (preserva), com dado inválido (422) e com {} (limpa).
        // Objetivo: Validar ponta a ponta a semântica de ChecklistDefaults no PUT/GET do perfil.
        var suffix = Guid.NewGuid().ToString("N")[..8];
        var tokens = await RegisterAndLoginAsync($"profd_{suffix}", $"profd_{suffix}@example.com", "Str0ng!Password1");
        var catalog = _factory.Services.GetRequiredService<IChecklistSchemaCatalog>().GetSchema("2.0")!;
        var textQuestion = catalog.Items.First(i => i.ProfileEligible && i.Type == ChecklistQuestionType.RestrictedText);
        var defaults = new Dictionary<string, ProfileChecklistDefault>
        {
            [textQuestion.QuestionUid] = new() { CustomText = "texto padrao" }
        };

        var put = await PutProfileAsync(tokens.AccessToken, CreateValidRequest("Nick") with { ChecklistDefaults = defaults });
        var getAfterPut = await GetProfileAsync(tokens.AccessToken);
        var putWithoutField = await PutProfileAsync(tokens.AccessToken, CreateValidRequest("Nick2"));
        var getAfterPreserve = await GetProfileAsync(tokens.AccessToken);
        var putInvalid = await SendAuthorizedAsync(
            HttpMethod.Put,
            "/api/v1/profile",
            tokens.AccessToken,
            CreateValidRequest("Nick3") with
            {
                ChecklistDefaults = new Dictionary<string, ProfileChecklistDefault>
                {
                    [catalog.Items.First(i => !i.ProfileEligible).QuestionUid] = new() { CustomText = "x" }
                }
            });
        var putCleared = await PutProfileAsync(
            tokens.AccessToken,
            CreateValidRequest("Nick4") with { ChecklistDefaults = new Dictionary<string, ProfileChecklistDefault>() });
        var getAfterClear = await GetProfileAsync(tokens.AccessToken);

        using (Assert.EnterMultipleScope())
        {
            put.Success.Should().BeTrue();
            getAfterPut.ChecklistDefaults![textQuestion.QuestionUid].CustomText.Should().Be("texto padrao");
            putWithoutField.Success.Should().BeTrue();
            getAfterPreserve.ChecklistDefaults![textQuestion.QuestionUid].CustomText.Should().Be("texto padrao");
            putInvalid.StatusCode.Should().Be((HttpStatusCode)422);
            putCleared.Success.Should().BeTrue();
            getAfterClear.ChecklistDefaults.Should().BeEmpty();
        }
    }

    private async Task<ServiceResponse<UserKinkProfileDto>> PutProfileAsync(string accessToken, UpsertUserKinkProfileRequestDto request)
    {
        var response = await SendAuthorizedAsync(HttpMethod.Put, "/api/v1/profile", accessToken, request);
        return (await response.Content.ReadFromJsonAsync<ServiceResponse<UserKinkProfileDto>>(JsonOptions))!;
    }

    private async Task<UserKinkProfileDto> GetProfileAsync(string accessToken)
    {
        var response = await SendAuthorizedAsync(HttpMethod.Get, "/api/v1/profile", accessToken);
        var body = await response.Content.ReadFromJsonAsync<ServiceResponse<UserKinkProfileDto>>(JsonOptions);
        return body!.Data!;
    }

    private static UpsertUserKinkProfileRequestDto CreateValidRequest(string displayName) =>
        new(
            displayName,
            ["top", "switch"],
            ProfilePainToleranceType.Medium,
            ProfileExperienceLevelType.Years0To3,
            null,
            ProfileExperienceLevelType.Custom,
            4,
            [new ProfileRelationshipType { Kind = ProfileRelationshipTypeKindType.Monogamy }],
            [new ProfileLocation { Kind = ProfileLocationKindType.Private }],
            [new ProfileInterestCategory { Kind = ProfileInterestCategoryKindType.Bondage }]);

    private async Task<LoginResponseDto> RegisterAndLoginAsync(string login, string email, string password)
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
        return body!.Data!;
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
