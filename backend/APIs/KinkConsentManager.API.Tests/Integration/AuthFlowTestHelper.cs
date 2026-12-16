using System.Net;
using System.Net.Http.Json;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Options;
using SmartCoreHub.Core.SDK.Service.API.Authentication.Cookies;

namespace KinkConsentManager.API.Tests.Integration;

/// <summary>
/// Fluxos compartilhados dos testes de integração: como o cadastro cria contas inativas, o login exige
/// ativação prévia via token capturado pelo <see cref="CapturingNotificationDispatchClient"/>.
/// </summary>
internal static class AuthFlowTestHelper
{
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
