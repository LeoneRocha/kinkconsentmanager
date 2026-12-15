using System.Net;
using System.Net.Http.Json;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Infrastructure.Data;
using Microsoft.Extensions.DependencyInjection;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;

namespace KinkConsentManager.API.Tests.Integration;

/// <summary>
/// Valida que os usuários de seed (admin e user.kink) autenticam por e-mail, que é o único modo suportado para eles.
/// </summary>
[TestFixture]
public sealed class SeedUsersLoginIntegrationTests
{
    private CustomWebApplicationFactory _factory = null!;
    private HttpClient _client = null!;

    [OneTimeSetUp]
    public void OneTimeSetUp()
    {
        _factory = new CustomWebApplicationFactory();
        _client = _factory.CreateClient();

        // O host de teste ignora a inicialização do banco; EnsureCreated aplica o HasData do seed.
        using var scope = _factory.Services.CreateScope();
        scope.ServiceProvider.GetRequiredService<KinkConsentManagerDbContext>().Database.EnsureCreated();
    }

    [OneTimeTearDown]
    public void OneTimeTearDown()
    {
        _client.Dispose();
        _factory.Dispose();
    }

    [TestCase("admin@kinkconsentmanager.local", "admin1234")]
    [TestCase("user.kink@kinkconsentmanager.local", "user.kink2026")]
    public async Task Login_SeedUserByEmail_ShouldReturn200(string email, string password)
    {
        // Cenário: Login por e-mail dos usuários de seed, resolvidos pelo fallback de EmailHash legado.
        // Objetivo: Garantir 200 OK com a senha documentada do seed.
        var response = await _client.PostAsJsonAsync(
            "/api/v1/auth/login",
            new LoginDto { LoginOrEmail = email, Password = password });

        response.StatusCode.Should().Be(HttpStatusCode.OK);
    }
}
