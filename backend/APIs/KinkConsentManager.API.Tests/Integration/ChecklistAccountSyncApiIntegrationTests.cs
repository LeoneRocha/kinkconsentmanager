using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.Json.Serialization;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;

namespace KinkConsentManager.API.Tests.Integration;

/// <summary>Modo de preenchimento na conta e checklist esvaziado; fixture própria para não dividir o limite global de requisições.</summary>
[TestFixture]
public sealed class ChecklistAccountSyncApiIntegrationTests
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web)
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new JsonStringEnumConverter() }
    };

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
    public async Task EmptiedChecklist_WhenItHasAnActiveShare_ShouldRevokeTheLink()
    {
        // Cenário: Checklist completo compartilhado (link já em cache) e depois um PUT sem nenhuma resposta.
        // Objetivo: O link público deixa de existir e o checklist vazio continua na conta.
        var suffix = Guid.NewGuid().ToString("N")[..8];
        var tokens = await RegisterAndLoginAsync($"empty_{suffix}", $"empty_{suffix}@example.com", StrongPassword);
        await SendAuthorizedAsync(
            HttpMethod.Put,
            ChecklistCurrentUri,
            tokens.AccessToken,
            new UpsertUserKinkChecklistRequestDto(SchemaVersion, "pt-BR", BuildCompleteAnswersJson(), DateTime.UtcNow));
        var share = await SendAuthorizedAsync(
            HttpMethod.Post,
            ChecklistShareUri,
            tokens.AccessToken,
            new GenerateChecklistShareRequestDto(false));
        var token = (await share.Content.ReadFromJsonAsync<ServiceResponse<ChecklistShareDto>>(JsonOptions))!.Data!.ShareToken;
        (await GetPublicAsync(token)).StatusCode.Should().Be(HttpStatusCode.OK);

        var put = await SendAuthorizedAsync(
            HttpMethod.Put,
            ChecklistCurrentUri,
            tokens.AccessToken,
            new UpsertUserKinkChecklistRequestDto(SchemaVersion, "pt-BR", "{\"formatVersion\":3,\"answers\":{}}", DateTime.UtcNow));

        put.StatusCode.Should().Be(HttpStatusCode.OK);
        (await GetPublicAsync(token)).StatusCode.Should().Be(HttpStatusCode.NotFound);
        var current = await GetCurrentAsync(tokens.AccessToken);
        current.IsShareEnabled.Should().BeFalse();
    }

    [Test]
    public async Task ViewMode_WhenSavedInTheAccount_ShouldRoundTripAndStayOutOfThePublicLink()
    {
        // Cenário: PUT com o modo de preenchimento, share, GET público (duas vezes, a segunda do cache) e PUT com modo inválido.
        // Objetivo: GET autenticado devolve o par, o link público nunca o expõe e valor inválido retorna 200 sem perder o salvo.
        var suffix = Guid.NewGuid().ToString("N")[..8];
        var tokens = await RegisterAndLoginAsync($"mode_{suffix}", $"mode_{suffix}@example.com", StrongPassword);
        var first = await SendAuthorizedAsync(
            HttpMethod.Put,
            ChecklistCurrentUri,
            tokens.AccessToken,
            new UpsertUserKinkChecklistRequestDto(SchemaVersion, "pt-BR", BuildCompleteAnswersJson(), DateTime.UtcNow));
        first.StatusCode.Should().Be(HttpStatusCode.OK);
        var root = JsonNode.Parse((await GetCurrentAsync(tokens.AccessToken)).AnswersJson)!.AsObject();
        root["viewMode"] = 0;
        root["viewModeUpdatedAt"] = "2026-12-01T10:00:00.000Z";

        var put = await SendAuthorizedAsync(
            HttpMethod.Put,
            ChecklistCurrentUri,
            tokens.AccessToken,
            new UpsertUserKinkChecklistRequestDto(SchemaVersion, "pt-BR", root.ToJsonString(), DateTime.UtcNow));
        put.StatusCode.Should().Be(HttpStatusCode.OK);
        ((int)JsonNode.Parse((await GetCurrentAsync(tokens.AccessToken)).AnswersJson)!["viewMode"]!).Should().Be(0);

        var share = await SendAuthorizedAsync(
            HttpMethod.Post,
            ChecklistShareUri,
            tokens.AccessToken,
            new GenerateChecklistShareRequestDto(false));
        var token = (await share.Content.ReadFromJsonAsync<ServiceResponse<ChecklistShareDto>>(JsonOptions))!.Data!.ShareToken;
        var publicFirst = (await ReadPublicAsync(await GetPublicAsync(token))).AnswersJson;
        var publicCached = (await ReadPublicAsync(await GetPublicAsync(token))).AnswersJson;
        publicFirst.Should().NotContain("viewMode");
        publicCached.Should().NotContain("viewMode");

        root["viewMode"] = 99;
        var invalid = await SendAuthorizedAsync(
            HttpMethod.Put,
            ChecklistCurrentUri,
            tokens.AccessToken,
            new UpsertUserKinkChecklistRequestDto(SchemaVersion, "pt-BR", root.ToJsonString(), DateTime.UtcNow));
        invalid.StatusCode.Should().Be(HttpStatusCode.OK);
        ((int)JsonNode.Parse((await GetCurrentAsync(tokens.AccessToken)).AnswersJson)!["viewMode"]!).Should().Be(0);
    }

    private async Task<UserKinkChecklistDto> GetCurrentAsync(string accessToken)
    {
        var response = await SendAuthorizedAsync(
            HttpMethod.Get,
            ChecklistCurrentUri,
            accessToken);
        response.StatusCode.Should().Be(HttpStatusCode.OK);
        var body = await response.Content.ReadFromJsonAsync<ServiceResponse<UserKinkChecklistDto>>(JsonOptions);
        return body!.Data!;
    }

    private async Task<HttpResponseMessage> GetPublicAsync(Guid token)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, $"/api/v1/shared-checklists/{token}");
        return await _client.SendAsync(request);
    }

    private static async Task<SharedChecklistPublicDto> ReadPublicAsync(HttpResponseMessage response)
    {
        var body = await response.Content.ReadFromJsonAsync<ServiceResponse<SharedChecklistPublicDto>>(JsonOptions);
        return body!.Data!;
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
        object? payload = null,
        string? acceptLanguage = null)
    {
        using var request = new HttpRequestMessage(method, uri);

        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        if (!string.IsNullOrWhiteSpace(acceptLanguage))
        {
            request.Headers.AcceptLanguage.ParseAdd(acceptLanguage);
        }

        if (payload is not null)
        {
            request.Content = JsonContent.Create(payload);
        }

        return await _client.SendAsync(request);
    }
}
