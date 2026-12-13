using System.Net;
using System.Net.Http.Json;
using KinkConsentManager.Core.Domain.DTOs.Authentication;

namespace KinkConsentManager.API.Tests.Integration;

/// <summary>
/// Fluxos compartilhados dos testes de integração: como o cadastro cria contas inativas, o login exige
/// ativação prévia via token capturado pelo <see cref="CapturingNotificationDispatchClient"/>.
/// </summary>
internal static class AuthFlowTestHelper
{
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
