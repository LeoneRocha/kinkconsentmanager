using System.Net;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using NUnit.Framework;

namespace KinkConsentManager.API.Tests.Integration;

[TestFixture]
public sealed class SwaggerProductionAccessIntegrationTests
{
    [TestCase("/swagger/index.html")]
    [TestCase("/swagger/v1/swagger.json")]
    [TestCase("/openapi/v1.json")]
    [TestCase("/scalar/v1")]
    [TestCase("/redoc")]
    [TestCase("/rapidoc")]
    public async Task Production_DocumentationRoutes_ShouldReturnNotFound(string path)
    {
        using var factory = CreateFactory("Production");
        using var client = factory.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });

        var response = await client.GetAsync(path);

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Test]
    public async Task Production_Root_ShouldNotRedirectToSwagger()
    {
        using var factory = CreateFactory("Production");
        using var client = factory.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });

        var response = await client.GetAsync("/");

        response.StatusCode.Should().NotBe(HttpStatusCode.Redirect);
        response.Headers.Location.Should().BeNull();
    }

    [Test]
    public async Task Testing_SwaggerDocument_ShouldRemainAvailable()
    {
        using var factory = CreateFactory("Testing");
        using var client = factory.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });

        var response = await client.GetAsync("/swagger/v1/swagger.json");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
    }

    private static WebApplicationFactory<Program> CreateFactory(string environment)
    {
        var factory = new CustomWebApplicationFactory();
        return factory.WithWebHostBuilder(builder =>
        {
            // A factory base grava ASPNETCORE_ENVIRONMENT=Testing no processo.
            // O host da API lê essa variável na criação do builder, então o teste de Production precisa sobrescrevê-la depois.
            Environment.SetEnvironmentVariable("ASPNETCORE_ENVIRONMENT", environment);
            builder.UseEnvironment(environment);
        });
    }
}
