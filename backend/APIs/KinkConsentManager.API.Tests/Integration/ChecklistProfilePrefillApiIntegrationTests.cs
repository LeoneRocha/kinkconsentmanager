using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.Json.Serialization;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.DTOs.Profiles;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Models;
using Microsoft.Extensions.DependencyInjection;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;

namespace KinkConsentManager.API.Tests.Integration;

/// <summary>
/// Pré-preenchimento do checklist a partir do perfil (D-08/D-14) ponta a ponta. Fixture própria para não
/// dividir a janela do rate limiter global com os demais testes de checklist.
/// </summary>
[TestFixture]
public sealed class ChecklistProfilePrefillApiIntegrationTests
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web)
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new JsonStringEnumConverter() }
    };

    private const string StartNewUri = "/api/v1/checklists";
    private const string ChecklistCurrentUri = "/api/v1/checklists/current";
    private const string ChecklistShareUri = "/api/v1/checklists/current/share";
    private const string ProfileUri = "/api/v1/profile";
    private const string StrongPassword = "Str0ng!Password1";
    private const string OriginalDefaultText = "padrao inicial";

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
    public async Task StartNew_WithProfileDefaultsAndNoHeader_ShouldPrefillKeepCopySemanticsAndExposeAnswersWithoutInternalMetadataInPublicLink()
    {
        // Cenário: Perfil com defaults -> POST /checklists sem nenhum cabeçalho de formato (prefilled, v3)
        // -> perfil alterado depois (checklist intacto) -> revisão/conclusão -> link público.
        // Objetivo: Validar o pré-preenchimento ponta a ponta, a cópia (D-14) e que o link público nunca expõe origin/reviewStatus.
        var suffix = Guid.NewGuid().ToString("N")[..8];
        var tokens = await RegisterAndLoginAsync($"pre_{suffix}", $"pre_{suffix}@example.com");
        var schema = ResolveSchema("2.0");
        var text = schema.Items.First(i => i.ProfileEligible && i.Type == ChecklistQuestionType.RestrictedText);
        var multiple = schema.Items.First(i => i.ProfileEligible && i.Type == ChecklistQuestionType.MultipleChoice);
        var putProfile = await SendAuthorizedAsync(
            HttpMethod.Put,
            ProfileUri,
            tokens.AccessToken,
            CreateProfileRequest(new Dictionary<string, ProfileChecklistDefault>
            {
                [text.QuestionUid] = new() { CustomText = OriginalDefaultText },
                [multiple.QuestionUid] = new() { SelectedOptionUids = [multiple.Options[0].OptionUid] }
            }));
        putProfile.StatusCode.Should().Be(HttpStatusCode.OK);

        // 1. Sem cabeçalho: o pré-preenchimento é sempre tentado e a resposta é v3 (entradas prefilled).
        var start = await SendAuthorizedAsync(
            HttpMethod.Post,
            StartNewUri,
            tokens.AccessToken,
            new StartNewUserKinkChecklistRequestDto());
        var startBody = await start.Content.ReadFromJsonAsync<ServiceResponse<UserKinkChecklistDto>>(JsonOptions);
        start.StatusCode.Should().Be(HttpStatusCode.OK);
        var startAnswers = JsonNode.Parse(startBody!.Data!.AnswersJson)!["answers"]!.AsObject();
        using (Assert.EnterMultipleScope())
        {
            startAnswers.Select(kv => kv.Key).Should().BeEquivalentTo([text.QuestionUid, multiple.QuestionUid]);
            startAnswers.Select(kv => (int)kv.Value!["reviewStatus"]!).Should().OnlyContain(s => s == (int)ChecklistReviewStatusType.Prefilled);
            startAnswers.Select(kv => (int)kv.Value!["origin"]!).Should().OnlyContain(s => s == (int)ChecklistItemOriginType.Base);
            ((string)startAnswers[text.QuestionUid]!["customText"]!).Should().Be(OriginalDefaultText);
        }

        // 2. Editar o perfil depois não altera o checklist já criado (D-14).
        var changeProfile = await SendAuthorizedAsync(
            HttpMethod.Put,
            ProfileUri,
            tokens.AccessToken,
            CreateProfileRequest(new Dictionary<string, ProfileChecklistDefault>
            {
                [text.QuestionUid] = new() { CustomText = "padrao alterado" }
            }));
        changeProfile.StatusCode.Should().Be(HttpStatusCode.OK);
        var getV3 = await GetCurrentAsync(tokens.AccessToken);
        var getAnswers = JsonNode.Parse(getV3.AnswersJson)!["answers"]!.AsObject();
        using (Assert.EnterMultipleScope())
        {
            getV3.Id.Should().Be(startBody.Data.Id);
            getV3.IsComplete.Should().BeFalse();
            getAnswers.Count.Should().Be(2);
            ((string)getAnswers[text.QuestionUid]!["customText"]!).Should().Be(OriginalDefaultText);
            ((int)getAnswers[text.QuestionUid]!["reviewStatus"]!).Should().Be((int)ChecklistReviewStatusType.Prefilled);
        }

        // 3. Revisão (reviewed) + demais respostas -> completo -> link público sem origin/reviewStatus.
        var put = await SendAuthorizedAsync(
            HttpMethod.Put,
            ChecklistCurrentUri,
            tokens.AccessToken,
            new UpsertUserKinkChecklistRequestDto(
                "2.0",
                "pt-BR",
                BuildCompleteV3Json(schema, getAnswers),
                DateTime.UtcNow,
                ExpectedVersion: 1));
        var putBody = await put.Content.ReadFromJsonAsync<ServiceResponse<UserKinkChecklistDto>>(JsonOptions);
        put.StatusCode.Should().Be(HttpStatusCode.OK);
        putBody!.Data!.IsComplete.Should().BeTrue();

        var share = await SendAuthorizedAsync(
            HttpMethod.Post,
            ChecklistShareUri,
            tokens.AccessToken,
            new GenerateChecklistShareRequestDto(false));
        var shareBody = await share.Content.ReadFromJsonAsync<ServiceResponse<ChecklistShareDto>>(JsonOptions);
        share.StatusCode.Should().Be(HttpStatusCode.OK);

        var publicResponse = await GetPublicAsync(shareBody!.Data!.ShareToken);
        publicResponse.StatusCode.Should().Be(HttpStatusCode.OK);
        var publicBody = await publicResponse.Content.ReadFromJsonAsync<ServiceResponse<SharedChecklistPublicDto>>(JsonOptions);
        publicBody!.Data!.AnswersJson.Should()
            .NotContain("origin")
            .And.NotContain("reviewStatus")
            .And.Contain(OriginalDefaultText);
    }

    private ChecklistSchemaDefinition ResolveSchema(string version)
    {
        using var scope = _factory.Services.CreateScope();
        return scope.ServiceProvider.GetRequiredService<IChecklistSchemaCatalog>().GetSchema(version)!;
    }

    private static UpsertUserKinkProfileRequestDto CreateProfileRequest(
        IReadOnlyDictionary<string, ProfileChecklistDefault> defaults) =>
        new(
            "Nick",
            ["top", "switch"],
            ProfilePainToleranceType.Medium,
            ProfileExperienceLevelType.Years0To3,
            null,
            ProfileExperienceLevelType.Custom,
            4,
            [new ProfileRelationshipType { Kind = ProfileRelationshipTypeKindType.Monogamy }],
            [new ProfileLocation { Kind = ProfileLocationKindType.Private }],
            [new ProfileInterestCategory { Kind = ProfileInterestCategoryKindType.Bondage }],
            ChecklistDefaults: defaults);

    /// <summary>Documento v3 completo: entradas pré-preenchidas viram <c>reviewed</c> e as demais perguntas recebem uma resposta válida.</summary>
    private static string BuildCompleteV3Json(ChecklistSchemaDefinition schema, JsonObject prefilledAnswers)
    {
        var answers = new JsonObject();
        foreach (var item in schema.Items)
        {
            if (prefilledAnswers[item.QuestionUid] is JsonObject prefilled)
            {
                var reviewed = (JsonObject)prefilled.DeepClone();
                reviewed["reviewStatus"] = (int)ChecklistReviewStatusType.Reviewed;
                answers[item.QuestionUid] = reviewed;
                continue;
            }

            var entry = new JsonObject
            {
                ["questionUid"] = item.QuestionUid,
                ["legacyId"] = item.LegacyId,
                ["origin"] = (int)ChecklistItemOriginType.Base
            };
            switch (item.Type)
            {
                case ChecklistQuestionType.SingleChoice:
                    entry["selectedOptionUid"] = item.Options[0].OptionUid;
                    entry["selectedOption"] = item.Options[0].LegacyId;
                    break;
                case ChecklistQuestionType.MultipleChoice:
                    entry["selectedOptionUids"] = new JsonArray(item.Options[0].OptionUid);
                    entry["selectedOptions"] = new JsonArray(item.Options[0].LegacyId);
                    break;
                case ChecklistQuestionType.RestrictedText:
                    entry["customText"] = "Safety note";
                    break;
                default:
                    entry["primaryScale"] = (int)ChecklistScaleLevelType.Enjoy;
                    break;
            }

            answers[item.QuestionUid] = entry;
        }

        return new JsonObject { ["formatVersion"] = 3, ["answers"] = answers }.ToJsonString();
    }

    private async Task<UserKinkChecklistDto> GetCurrentAsync(string accessToken)
    {
        var response = await SendAuthorizedAsync(HttpMethod.Get, ChecklistCurrentUri, accessToken);
        response.StatusCode.Should().Be(HttpStatusCode.OK);
        var body = await response.Content.ReadFromJsonAsync<ServiceResponse<UserKinkChecklistDto>>(JsonOptions);
        return body!.Data!;
    }

    private async Task<HttpResponseMessage> GetPublicAsync(Guid token)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, $"/api/v1/shared-checklists/{token}");
        return await _client.SendAsync(request);
    }

    private async Task<LoginResponseDto> RegisterAndLoginAsync(string login, string email)
    {
        await AuthFlowTestHelper.RegisterAndActivateAsync(_client, _factory, login, email, StrongPassword);

        var loginRes = await _client.PostAsJsonAsync(
            "/api/v1/auth/login",
            new LoginDto
            {
                LoginOrEmail = login,
                Password = StrongPassword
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
