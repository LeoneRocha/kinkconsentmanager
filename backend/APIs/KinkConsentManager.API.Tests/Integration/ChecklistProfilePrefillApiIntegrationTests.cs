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

    private const string AnswersFormatHeader = "X-KCM-Answers-Format";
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
    public async Task StartNew_WithProfileDefaultsAndV2Header_ShouldPrefillKeepCopySemanticsAndHidePrefillFromPublicLink()
    {
        // Cenário: Perfil com defaults -> POST /checklists sem cabeçalho (legado, vazio) e com X-KCM-Answers-Format: 2
        // (prefilled) -> perfil alterado depois (checklist intacto) -> revisão/conclusão -> link público.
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

        // 1. Cliente legado (sem cabeçalho): comportamento atual, answers vazio.
        var legacyStart = await SendAuthorizedAsync(
            HttpMethod.Post,
            StartNewUri,
            tokens.AccessToken,
            new StartNewUserKinkChecklistRequestDto());
        var legacyBody = await legacyStart.Content.ReadFromJsonAsync<ServiceResponse<UserKinkChecklistDto>>(JsonOptions);
        legacyStart.StatusCode.Should().Be(HttpStatusCode.OK);
        legacyBody!.Data!.AnswersJson.Should().Be("{}");

        // 2. Com cabeçalho 2: entradas prefilled.
        var start = await SendAuthorizedAsync(
            HttpMethod.Post,
            StartNewUri,
            tokens.AccessToken,
            new StartNewUserKinkChecklistRequestDto(),
            answersFormat: "2");
        var startBody = await start.Content.ReadFromJsonAsync<ServiceResponse<UserKinkChecklistDto>>(JsonOptions);
        start.StatusCode.Should().Be(HttpStatusCode.OK);
        var startAnswers = JsonNode.Parse(startBody!.Data!.AnswersJson)!["answers"]!.AsObject();
        using (Assert.EnterMultipleScope())
        {
            startAnswers.Select(kv => kv.Key).Should().BeEquivalentTo([text.QuestionUid, multiple.QuestionUid]);
            startAnswers.Select(kv => (string)kv.Value!["reviewStatus"]!).Should().OnlyContain(s => s == "prefilled");
            startAnswers.Select(kv => (string)kv.Value!["origin"]!).Should().OnlyContain(s => s == "base");
            ((string)startAnswers[text.QuestionUid]!["customText"]!).Should().Be(OriginalDefaultText);
        }

        // 3. Editar o perfil depois não altera o checklist já criado (D-14).
        var changeProfile = await SendAuthorizedAsync(
            HttpMethod.Put,
            ProfileUri,
            tokens.AccessToken,
            CreateProfileRequest(new Dictionary<string, ProfileChecklistDefault>
            {
                [text.QuestionUid] = new() { CustomText = "padrao alterado" }
            }));
        changeProfile.StatusCode.Should().Be(HttpStatusCode.OK);
        var getV2 = await GetCurrentAsync(tokens.AccessToken, "2");
        var getAnswers = JsonNode.Parse(getV2.AnswersJson)!["answers"]!.AsObject();
        using (Assert.EnterMultipleScope())
        {
            getV2.Id.Should().Be(startBody.Data.Id);
            getV2.IsComplete.Should().BeFalse();
            getAnswers.Count.Should().Be(2);
            ((string)getAnswers[text.QuestionUid]!["customText"]!).Should().Be(OriginalDefaultText);
            ((string)getAnswers[text.QuestionUid]!["reviewStatus"]!).Should().Be("prefilled");
        }

        // 4. Revisão (reviewed) + demais respostas -> completo -> link público sem origin/reviewStatus.
        var put = await SendAuthorizedAsync(
            HttpMethod.Put,
            ChecklistCurrentUri,
            tokens.AccessToken,
            new UpsertUserKinkChecklistRequestDto(
                "2.0",
                "pt-BR",
                BuildCompleteV2Json(schema, getAnswers),
                DateTime.UtcNow,
                ExpectedVersion: 1),
            answersFormat: "2");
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

        foreach (var format in new string?[] { null, "2" })
        {
            var publicResponse = await GetPublicAsync(shareBody!.Data!.ShareToken, format);
            publicResponse.StatusCode.Should().Be(HttpStatusCode.OK);
            var publicBody = await publicResponse.Content.ReadFromJsonAsync<ServiceResponse<SharedChecklistPublicDto>>(JsonOptions);
            publicBody!.Data!.AnswersJson.Should()
                .NotContain("origin")
                .And.NotContain("reviewStatus")
                .And.Contain(OriginalDefaultText);
        }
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
            ProfilePainTolerance.Medium,
            ProfileExperienceLevel.Years0To3,
            null,
            ProfileExperienceLevel.Custom,
            4,
            [new ProfileRelationshipType { Kind = ProfileRelationshipTypeKind.Monogamy }],
            [new ProfileLocation { Kind = ProfileLocationKind.Private }],
            [new ProfileInterestCategory { Kind = ProfileInterestCategoryKind.Bondage }],
            ChecklistDefaults: defaults);

    /// <summary>Documento v2 completo: entradas pré-preenchidas viram <c>reviewed</c> e as demais perguntas recebem uma resposta válida.</summary>
    private static string BuildCompleteV2Json(ChecklistSchemaDefinition schema, JsonObject prefilledAnswers)
    {
        var answers = new JsonObject();
        foreach (var item in schema.Items)
        {
            if (prefilledAnswers[item.QuestionUid] is JsonObject prefilled)
            {
                var reviewed = (JsonObject)prefilled.DeepClone();
                reviewed["reviewStatus"] = "reviewed";
                answers[item.QuestionUid] = reviewed;
                continue;
            }

            var entry = new JsonObject
            {
                ["questionUid"] = item.QuestionUid,
                ["legacyId"] = item.LegacyId,
                ["origin"] = "base"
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
                    entry["primaryScale"] = "enjoy";
                    break;
            }

            answers[item.QuestionUid] = entry;
        }

        return new JsonObject { ["formatVersion"] = 2, ["answers"] = answers }.ToJsonString();
    }

    private async Task<UserKinkChecklistDto> GetCurrentAsync(string accessToken, string? answersFormat)
    {
        var response = await SendAuthorizedAsync(HttpMethod.Get, ChecklistCurrentUri, accessToken, answersFormat: answersFormat);
        response.StatusCode.Should().Be(HttpStatusCode.OK);
        var body = await response.Content.ReadFromJsonAsync<ServiceResponse<UserKinkChecklistDto>>(JsonOptions);
        return body!.Data!;
    }

    private async Task<HttpResponseMessage> GetPublicAsync(Guid token, string? answersFormat)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, $"/api/v1/shared-checklists/{token}");
        if (answersFormat is not null)
        {
            request.Headers.Add(AnswersFormatHeader, answersFormat);
        }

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
        object? payload = null,
        string? answersFormat = null)
    {
        using var request = new HttpRequestMessage(method, uri);
        if (answersFormat is not null)
        {
            request.Headers.Add(AnswersFormatHeader, answersFormat);
        }

        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        if (payload is not null)
        {
            request.Content = JsonContent.Create(payload, options: JsonOptions);
        }

        return await _client.SendAsync(request);
    }
}
