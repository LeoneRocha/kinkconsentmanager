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
/// Negociação do formato de <c>answersJson</c> (cabeçalho <c>X-KCM-Answers-Format</c>: ausente = v1, 2 = v2, 3 = v3).
/// Fixture própria para ter o seu limitador de requisições, separado do de <see cref="ChecklistsApiIntegrationTests"/>.
/// </summary>
[TestFixture]
public sealed class ChecklistAnswersFormatNegotiationIntegrationTests
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter() }
    };

    private const string AnswersFormatHeader = "X-KCM-Answers-Format";
    private const string SchemaVersion = "1.0.0";
    private const string ChecklistCurrentUri = "/api/v1/checklists/current";
    private const string ChecklistShareUri = "/api/v1/checklists/current/share";
    private const string StrongPassword = "Str0ng!Password1";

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
    public async Task AnswersFormatNegotiation_V1V2AndV3_ShouldRoundTripThroughNumericStorage()
    {
        // Cenário: PUT v1 (corpus) -> GET sem cabeçalho, 2 e 3 -> PUT v3 com escala 0 -> PUT v2 de cliente antigo (cabeçalho 2)
        // -> GET 3 e GET 2 refletem cada edição -> link público com cabeçalho 3.
        // Objetivo: Garantir que o armazenamento v3 atende os três formatos, que o cliente antigo funciona ponta a ponta
        // e que o link público nunca devolve números, origin nem reviewStatus (D-02).
        var suffix = Guid.NewGuid().ToString("N")[..8];
        var tokens = await RegisterAndLoginAsync($"v3n_{suffix}", $"v3n_{suffix}@example.com", StrongPassword);
        var corpusJson = await File.ReadAllTextAsync(
            Path.Combine(TestContext.CurrentContext.TestDirectory, "Fixtures", "legacy-answers-v1.json"));
        var put1 = await SendAuthorizedAsync(
            HttpMethod.Put,
            ChecklistCurrentUri,
            tokens.AccessToken,
            new UpsertUserKinkChecklistRequestDto(SchemaVersion, "pt-BR", corpusJson, DateTime.UtcNow));
        put1.StatusCode.Should().Be(HttpStatusCode.OK);

        // 1. Cabeçalho ausente -> v1; 2 -> v2 em strings; 3 -> v3 numérico
        var getV1 = await GetCurrentAsync(tokens.AccessToken, null);
        JsonNode.DeepEquals(JsonNode.Parse(getV1.AnswersJson), JsonNode.Parse(corpusJson)).Should().BeTrue();
        var v2Root = JsonNode.Parse((await GetCurrentAsync(tokens.AccessToken, "2")).AnswersJson)!.AsObject();
        ((int)v2Root["formatVersion"]!).Should().Be(2);
        v2Root["answers"]!.AsObject().Select(kv => kv.Value)
            .Where(e => e!["primaryScale"] is not null)
            .Should().OnlyContain(e => e!["primaryScale"]!.GetValueKind() == JsonValueKind.String
                && e["origin"]!.GetValueKind() == JsonValueKind.String);
        var v3Root = JsonNode.Parse((await GetCurrentAsync(tokens.AccessToken, "3")).AnswersJson)!.AsObject();
        ((int)v3Root["formatVersion"]!).Should().Be(3);
        v3Root["answers"]!.AsObject().Select(kv => kv.Value)
            .Where(e => e!["primaryScale"] is not null)
            .Should().OnlyContain(e => e!["primaryScale"]!.GetValueKind() == JsonValueKind.Number
                && e["origin"]!.GetValueKind() == JsonValueKind.Number);

        // 2. PUT v3 com a escala 0 (NotApplicable) em uma pergunta -> GET 3 e GET v1 refletem
        var edited = v3Root["answers"]!.AsObject().First(kv => kv.Value!["primaryScale"] is not null && (int)kv.Value["primaryScale"]! != 0);
        var editedLegacyId = (string)edited.Value!["legacyId"]!;
        edited.Value["primaryScale"] = 0;
        var put2 = await SendAuthorizedAsync(
            HttpMethod.Put,
            ChecklistCurrentUri,
            tokens.AccessToken,
            new UpsertUserKinkChecklistRequestDto(SchemaVersion, "pt-BR", v3Root.ToJsonString(), DateTime.UtcNow, ExpectedVersion: 1),
            answersFormat: "3");
        put2.StatusCode.Should().Be(HttpStatusCode.OK);
        var afterV3 = JsonNode.Parse((await GetCurrentAsync(tokens.AccessToken, "3")).AnswersJson)!.AsObject();
        ((int)afterV3["answers"]![edited.Key]!["primaryScale"]!).Should().Be(0);
        JsonNode.Parse((await GetCurrentAsync(tokens.AccessToken, null)).AnswersJson)![editedLegacyId]!["primaryScale"]!
            .GetValue<string>().Should().Be("not_applicable");

        // 3. Cliente antigo: PUT v2 (strings) com cabeçalho 2 -> resposta v2 e GET 3 numérico
        var oldClientRoot = JsonNode.Parse((await GetCurrentAsync(tokens.AccessToken, "2")).AnswersJson)!.AsObject();
        oldClientRoot["answers"]![edited.Key]!["primaryScale"] = "favorite";
        var put3 = await SendAuthorizedAsync(
            HttpMethod.Put,
            ChecklistCurrentUri,
            tokens.AccessToken,
            new UpsertUserKinkChecklistRequestDto(SchemaVersion, "pt-BR", oldClientRoot.ToJsonString(), DateTime.UtcNow, ExpectedVersion: 2),
            answersFormat: "2");
        var put3Body = await put3.Content.ReadFromJsonAsync<ServiceResponse<UserKinkChecklistDto>>(JsonOptions);
        put3.StatusCode.Should().Be(HttpStatusCode.OK);
        JsonNode.Parse(put3Body!.Data!.AnswersJson)!["formatVersion"]!.GetValue<int>().Should().Be(2);
        var afterV2 = JsonNode.Parse((await GetCurrentAsync(tokens.AccessToken, "3")).AnswersJson)!.AsObject();
        afterV2["answers"]![edited.Key]!["primaryScale"]!.GetValueKind().Should().Be(JsonValueKind.Number);
        ((int)afterV2["answers"]![edited.Key]!["primaryScale"]!).Should().NotBe(0);
        JsonNode.Parse((await GetCurrentAsync(tokens.AccessToken, "2")).AnswersJson)!["answers"]![edited.Key]!["primaryScale"]!
            .GetValue<string>().Should().Be("favorite");

        // 4. Link público com cabeçalho 3: strings, sem origin e reviewStatus
        var share = await SendAuthorizedAsync(
            HttpMethod.Post,
            ChecklistShareUri,
            tokens.AccessToken,
            new GenerateChecklistShareRequestDto(false));
        var shareBody = await share.Content.ReadFromJsonAsync<ServiceResponse<ChecklistShareDto>>(JsonOptions);
        share.StatusCode.Should().Be(HttpStatusCode.OK);
        var publicResponse = await GetPublicAsync(shareBody!.Data!.ShareToken, "3");
        publicResponse.StatusCode.Should().Be(HttpStatusCode.OK);
        var publicAnswers = (await ReadPublicAsync(publicResponse)).AnswersJson;
        publicAnswers.Should().NotContain("origin").And.NotContain("reviewStatus");
        var publicRoot = JsonNode.Parse(publicAnswers)!.AsObject();
        ((int)publicRoot["formatVersion"]!).Should().Be(2);
        publicRoot["answers"]![edited.Key]!["primaryScale"]!.GetValue<string>().Should().Be("favorite");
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
            request.Content = JsonContent.Create(payload);
        }

        return await _client.SendAsync(request);
    }
}
