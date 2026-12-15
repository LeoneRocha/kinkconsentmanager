using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.Json.Serialization;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;

namespace KinkConsentManager.API.Tests.Integration;

/// <summary>
/// A API responde <c>answersJson</c> sempre em v3 (numérico), com ou sem cabeçalho de formato, e lê v1, v2 e v3 pelo <c>formatVersion</c> do corpo.
/// Fixture própria para ter o seu limitador de requisições, separado do de <see cref="ChecklistsApiIntegrationTests"/>.
/// </summary>
[TestFixture]
public sealed class ChecklistAnswersAlwaysV3IntegrationTests
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter() }
    };

    private const string IgnoredLegacyHeader = "X-Legacy-Format-Probe";
    private const string SchemaVersion = "1.0.0";
    private const string ChecklistCurrentUri = "/api/v1/checklists/current";
    private const string ChecklistShareUri = "/api/v1/checklists/current/share";
    private const string StrongPassword = "Str0ng!Password1";
    private const string PrimaryScaleProperty = "primaryScale";
    private const string AnswersProperty = "answers";
    private const string FormatVersionProperty = "formatVersion";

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
    public async Task Answers_WithOrWithoutHeaderAndFromV1OrV2Bodies_ShouldAlwaysRespondV3()
    {
        // Cenário: PUT v1 (corpus) -> GET sem e com cabeçalho qualquer -> PUT v2 (strings) editado -> link público com cabeçalho.
        // Objetivo: Garantir resposta sempre v3 numérica no GET, no PUT e no link público (sem origin e reviewStatus),
        // identificando o formato de entrada só pelo formatVersion do corpo.
        var suffix = Guid.NewGuid().ToString("N")[..8];
        var tokens = await RegisterAndLoginAsync($"v3a_{suffix}", $"v3a_{suffix}@example.com", StrongPassword);
        var corpusJson = await File.ReadAllTextAsync(
            Path.Combine(TestContext.CurrentContext.TestDirectory, "Fixtures", "legacy-answers-v1.json"));
        var put1 = await SendAuthorizedAsync(
            HttpMethod.Put,
            ChecklistCurrentUri,
            tokens.AccessToken,
            new UpsertUserKinkChecklistRequestDto(SchemaVersion, "pt-BR", corpusJson, DateTime.UtcNow));
        put1.StatusCode.Should().Be(HttpStatusCode.OK);

        var withoutHeader = JsonNode.Parse((await GetCurrentAsync(tokens.AccessToken, withHeader: false)).AnswersJson)!.AsObject();
        var withHeader = JsonNode.Parse((await GetCurrentAsync(tokens.AccessToken, withHeader: true)).AnswersJson)!.AsObject();

        AssertV3(withoutHeader);
        AssertV3(withHeader);

        var edited = withoutHeader[AnswersProperty]!.AsObject()
            .First(kv => kv.Value![PrimaryScaleProperty] is not null && (int)kv.Value[PrimaryScaleProperty]! != 0);
        var v2Body = JsonNode.Parse(withoutHeader.ToJsonString())!.AsObject();
        v2Body[FormatVersionProperty] = 2;
        foreach (var (_, entry) in v2Body[AnswersProperty]!.AsObject())
        {
            entry!.AsObject().Remove("origin");
            entry.AsObject().Remove("reviewStatus");
            if (entry[PrimaryScaleProperty] is not null)
            {
                entry[PrimaryScaleProperty] = "enjoy";
            }

            if (entry["secondaryScale"] is not null)
            {
                entry["secondaryScale"] = "enjoy";
            }
        }

        v2Body[AnswersProperty]![edited.Key]![PrimaryScaleProperty] = "favorite";
        var put2 = await SendAuthorizedAsync(
            HttpMethod.Put,
            ChecklistCurrentUri,
            tokens.AccessToken,
            new UpsertUserKinkChecklistRequestDto(SchemaVersion, "pt-BR", v2Body.ToJsonString(), DateTime.UtcNow, ExpectedVersion: 1));
        var put2Body = await put2.Content.ReadFromJsonAsync<ServiceResponse<UserKinkChecklistDto>>(JsonOptions);
        put2.StatusCode.Should().Be(HttpStatusCode.OK);
        var put2Root = JsonNode.Parse(put2Body!.Data!.AnswersJson)!.AsObject();
        AssertV3(put2Root);
        put2Root[AnswersProperty]![edited.Key]![PrimaryScaleProperty]!.GetValueKind().Should().Be(JsonValueKind.Number);

        var share = await SendAuthorizedAsync(
            HttpMethod.Post,
            ChecklistShareUri,
            tokens.AccessToken,
            new GenerateChecklistShareRequestDto(false));
        var shareBody = await share.Content.ReadFromJsonAsync<ServiceResponse<ChecklistShareDto>>(JsonOptions);
        share.StatusCode.Should().Be(HttpStatusCode.OK);
        var publicResponse = await GetPublicAsync(shareBody!.Data!.ShareToken);
        publicResponse.StatusCode.Should().Be(HttpStatusCode.OK);
        var publicAnswers = (await ReadPublicAsync(publicResponse)).AnswersJson;
        publicAnswers.Should().NotContain("origin").And.NotContain("reviewStatus");
        var publicRoot = JsonNode.Parse(publicAnswers)!.AsObject();
        ((int)publicRoot[FormatVersionProperty]!).Should().Be(3);
        publicRoot[AnswersProperty]![edited.Key]![PrimaryScaleProperty]!.GetValueKind().Should().Be(JsonValueKind.Number);
    }

    private static void AssertV3(JsonObject root)
    {
        ((int)root[FormatVersionProperty]!).Should().Be(3);
        root[AnswersProperty]!.AsObject().Select(kv => kv.Value)
            .Where(e => e![PrimaryScaleProperty] is not null)
            .Should().OnlyContain(e => e![PrimaryScaleProperty]!.GetValueKind() == JsonValueKind.Number
                && e["origin"]!.GetValueKind() == JsonValueKind.Number);
    }

    private async Task<UserKinkChecklistDto> GetCurrentAsync(string accessToken, bool withHeader)
    {
        var response = await SendAuthorizedAsync(HttpMethod.Get, ChecklistCurrentUri, accessToken, withHeader: withHeader);
        response.StatusCode.Should().Be(HttpStatusCode.OK);
        var body = await response.Content.ReadFromJsonAsync<ServiceResponse<UserKinkChecklistDto>>(JsonOptions);
        return body!.Data!;
    }

    private async Task<HttpResponseMessage> GetPublicAsync(Guid token)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, $"/api/v1/shared-checklists/{token}");
        request.Headers.Add(IgnoredLegacyHeader, "2");
        return await _client.SendAsync(request);
    }

    private static async Task<SharedChecklistPublicDto> ReadPublicAsync(HttpResponseMessage response)
    {
        var body = await response.Content.ReadFromJsonAsync<ServiceResponse<SharedChecklistPublicDto>>(JsonOptions);
        return body!.Data!;
    }

    private async Task<LoginResponseDto> RegisterAndLoginAsync(string login, string email, string password)
    {
        await AuthFlowTestHelper.RegisterAndActivateAsync(_client, _factory, login, email, password);
        var loginRes = await _client.PostAsJsonAsync(
            "/api/v1/auth/login",
            new LoginDto { LoginOrEmail = login, Password = password });
        loginRes.StatusCode.Should().Be(HttpStatusCode.OK);
        var body = await loginRes.Content.ReadFromJsonAsync<ServiceResponse<LoginResponseDto>>(JsonOptions);
        return body!.Data!;
    }

    private async Task<HttpResponseMessage> SendAuthorizedAsync(
        HttpMethod method,
        string uri,
        string accessToken,
        object? payload = null,
        bool withHeader = false)
    {
        using var request = new HttpRequestMessage(method, uri);
        if (withHeader)
        {
            request.Headers.Add(IgnoredLegacyHeader, "2");
        }

        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        if (payload is not null)
        {
            request.Content = JsonContent.Create(payload);
        }

        return await _client.SendAsync(request);
    }
}
