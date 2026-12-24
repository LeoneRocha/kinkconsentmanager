using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Options;
using Microsoft.Extensions.DependencyInjection;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Service.API.Authentication.Cookies;

namespace KinkConsentManager.API.Tests.Integration;

/// <summary>
/// Fluxos compartilhados dos testes de integração: como o cadastro cria contas inativas, o login exige
/// ativação prévia via token capturado pelo <see cref="CapturingNotificationDispatchClient"/>.
/// </summary>
internal static class AuthFlowTestHelper
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web)
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new JsonStringEnumConverter() }
    };

    /// <summary>Extrai o valor e o header bruto do cookie <c>kcm_refresh_token</c> emitido em <c>Set-Cookie</c>.</summary>
    public static (string Value, string RawHeader) ExtractRefreshCookie(
        HttpResponseMessage response,
        string cookieName = KcmAuthCookieOptions.KcmCookieName)
    {
        if (!response.Headers.TryGetValues("Set-Cookie", out var setCookies))
        {
            return (string.Empty, string.Empty);
        }

        var prefix = cookieName + "=";
        foreach (var header in setCookies)
        {
            if (header.StartsWith(prefix, StringComparison.OrdinalIgnoreCase))
            {
                var valuePart = header[prefix.Length..].Split(';', 2)[0];
                return (Uri.UnescapeDataString(valuePart), header);
            }
        }

        return (string.Empty, string.Empty);
    }

    /// <summary>Envia uma requisição HTTP anexando o cookie de refresh token no header <c>Cookie</c>.</summary>
    public static Task<HttpResponseMessage> PostWithRefreshCookieAsync<T>(
        HttpClient client,
        string uri,
        string refreshToken,
        T? payload = default,
        string? bearerAccessToken = null,
        string cookieName = KcmAuthCookieOptions.KcmCookieName)
    {
        var request = new HttpRequestMessage(HttpMethod.Post, uri);
        if (!string.IsNullOrEmpty(refreshToken))
        {
            request.Headers.Add("Cookie", $"{cookieName}={Uri.EscapeDataString(refreshToken)}");
        }

        if (!string.IsNullOrWhiteSpace(bearerAccessToken))
        {
            request.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", bearerAccessToken);
        }

        if (payload is not null)
        {
            request.Content = JsonContent.Create(payload);
        }

        return client.SendAsync(request);
    }

    /// <summary>Cadastra, ativa e faz o login, devolvendo os tokens da sessão.</summary>
    public static async Task<LoginResponseDto> RegisterAndLoginAsync(
        HttpClient client,
        CustomWebApplicationFactory factory,
        string login,
        string email,
        string password)
    {
        await RegisterAndActivateAsync(client, factory, login, email, password);

        var loginResponse = await client.PostAsJsonAsync(
            "/api/v1/auth/login",
            new LoginDto
            {
                LoginOrEmail = login,
                Password = password
            });
        loginResponse.StatusCode.Should().Be(HttpStatusCode.OK);

        var body = await loginResponse.Content.ReadFromJsonAsync<ServiceResponse<LoginResponseDto>>(JsonOptions);
        return body!.Data!;
    }

    /// <summary>Envia uma requisição autenticada com o token Bearer.</summary>
    public static async Task<HttpResponseMessage> SendAuthorizedAsync(
        HttpClient client,
        HttpMethod method,
        string uri,
        string accessToken,
        object? payload = null)
    {
        using var request = new HttpRequestMessage(method, uri);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        if (payload is not null)
        {
            request.Content = JsonContent.Create(payload);
        }

        return await client.SendAsync(request);
    }

    /// <summary>Monta um corpo v1 que responde todas as perguntas do schema 1.0.0.</summary>
    public static string BuildCompleteAnswersJson(CustomWebApplicationFactory factory)
    {
        using var scope = factory.Services.CreateScope();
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

    /// <summary>Cadastra o usuário (201) e ativa a conta usando o token enviado por e-mail (capturado).</summary>
    public static async Task RegisterAndActivateAsync(
        HttpClient client,
        CustomWebApplicationFactory factory,
        string login,
        string email,
        string password)
    {
        var registerResponse = await client.PostAsJsonAsync(
            "/api/v1/auth/register",
            new RegisterUserKinkRequestDto(login, email, password, password, AcceptTerms: true));
        registerResponse.StatusCode.Should().Be(HttpStatusCode.Created);

        await ActivateAsync(client, factory, email);
    }

    /// <summary>Ativa a conta pendente do e-mail informado usando o último token capturado.</summary>
    public static async Task ActivateAsync(HttpClient client, CustomWebApplicationFactory factory, string email)
    {
        var token = factory.Notifications.GetLatestActivationToken(email);
        token.Should().NotBeNullOrWhiteSpace("o cadastro deve enfileirar o e-mail de ativação");

        var activateResponse = await client.PostAsJsonAsync(
            "/api/v1/auth/activate",
            new ActivateAccountRequestDto(token!));
        activateResponse.StatusCode.Should().Be(HttpStatusCode.OK);
    }
}
