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
        var previousEnv = Environment.GetEnvironmentVariable("ASPNETCORE_ENVIRONMENT");
        try
        {
            using var factory = CreateFactory("Production");
            using var client = factory.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });

            var response = await client.GetAsync(path);

            response.StatusCode.Should().Be(HttpStatusCode.NotFound);
        }
        finally
        {
            Environment.SetEnvironmentVariable("ASPNETCORE_ENVIRONMENT", previousEnv);
        }
    }

    [Test]
    public async Task Production_Root_ShouldNotRedirectToSwagger()
    {
        var previousEnv = Environment.GetEnvironmentVariable("ASPNETCORE_ENVIRONMENT");
        try
        {
            using var factory = CreateFactory("Production");
            using var client = factory.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });

            var response = await client.GetAsync("/");

            using (Assert.EnterMultipleScope())
            {
                response.StatusCode.Should().NotBe(HttpStatusCode.Redirect);
                response.Headers.Location.Should().BeNull();
            }
        }
        finally
        {
            Environment.SetEnvironmentVariable("ASPNETCORE_ENVIRONMENT", previousEnv);
        }
    }

    [TestCase("Testing")]
    [TestCase("Development")]
    public async Task NonProduction_SwaggerDocument_ShouldRemainAvailable(string environment)
    {
        var previousEnv = Environment.GetEnvironmentVariable("ASPNETCORE_ENVIRONMENT");
        try
        {
            using var factory = CreateFactory(environment);
            using var client = factory.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });

            var response = await client.GetAsync("/swagger/v1/swagger.json");

            response.StatusCode.Should().Be(HttpStatusCode.OK);
        }
        finally
        {
            Environment.SetEnvironmentVariable("ASPNETCORE_ENVIRONMENT", previousEnv);
        }
    }

    private static WebApplicationFactory<Program> CreateFactory(string environment)
    {
        var factory = new CustomWebApplicationFactory();
        return factory.WithWebHostBuilder(builder =>
        {
            // A factory base grava ASPNETCORE_ENVIRONMENT=Testing no processo.
            // O host da API lê essa variável na criação do builder, então o teste precisa sobrescrevê-la antes de construir.
            Environment.SetEnvironmentVariable("ASPNETCORE_ENVIRONMENT", environment);
            builder.UseEnvironment(environment);
        });
    }
}
