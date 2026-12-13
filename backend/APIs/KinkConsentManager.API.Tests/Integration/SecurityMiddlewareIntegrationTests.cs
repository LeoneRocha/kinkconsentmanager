using System.Net;
using System.Net.Http.Headers;
using System.Text;
using KinkConsentManager.Core.Service.API.Middleware;
using Microsoft.AspNetCore.Hosting;
using NUnit.Framework;

namespace KinkConsentManager.API.Tests.Integration;

[TestFixture]
public sealed class SecurityMiddlewareIntegrationTests
{
    [Test]
    public async Task SecurityHeadersMiddleware_InTestingEnvironment_ShouldEmitAllSecurityHeadersAndHsts()
    {
        // Cenário: Requisição HTTP ao endpoint público /health em ambiente não-Development (Testing).
        // Objetivo: Comprovar que SecurityMiddlewareExtensions + SecurityHeadersMiddleware do Core.SDK estão ativos no pipeline.
        using var factory = new CustomWebApplicationFactory();
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/health");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        response.Headers.GetValues("X-Content-Type-Options").Should().Contain("nosniff");
        response.Headers.GetValues("X-Frame-Options").Should().Contain("DENY");
        response.Headers.GetValues("Referrer-Policy").Should().Contain("no-referrer");
        response.Headers.GetValues("X-XSS-Protection").Should().Contain("1; mode=block");
        response.Headers.GetValues("Strict-Transport-Security").Should().Contain("max-age=31536000; includeSubDomains");
        response.Headers.GetValues("Permissions-Policy").Should().Contain(ApiSecurityHeadersMiddleware.PermissionsPolicyValue);
        response.Headers.GetValues("Content-Security-Policy").Should().Contain(ApiSecurityHeadersMiddleware.ApiContentSecurityPolicyValue);
        response.Headers.Contains("X-Correlation-Id").Should().BeTrue();
    }

    [Test]
    public async Task SharedPublicRoute_ShouldEmitNoStoreNoReferrerNoIndexAndSecurityHeaders()
    {
        // Cenário: Requisição anônima à rota pública de compartilhamento /api/v1/shared-checklists/{token}.
        // Objetivo: Garantir Cache-Control: no-store, Referrer-Policy: no-referrer, X-Robots-Tag: noindex, nofollow,
        // Permissions-Policy e CSP restritiva (SEC-03 e SEC-06).
        using var factory = new CustomWebApplicationFactory();
        using var client = factory.CreateClient();

        var response = await client.GetAsync($"/api/v1/shared-checklists/{Guid.NewGuid()}");

        using (Assert.EnterMultipleScope())
        {
            response.StatusCode.Should().Be(HttpStatusCode.NotFound);
            response.Headers.CacheControl?.NoStore.Should().BeTrue();
            response.Headers.GetValues("Referrer-Policy").Should().Contain(ApiSecurityHeadersMiddleware.ReferrerPolicyNoReferrerValue);
            response.Headers.GetValues("X-Robots-Tag").Should().Contain(ApiSecurityHeadersMiddleware.RobotsNoIndexValue);
            response.Headers.GetValues("Permissions-Policy").Should().Contain(ApiSecurityHeadersMiddleware.PermissionsPolicyValue);
            response.Headers.GetValues("Content-Security-Policy").Should().Contain(ApiSecurityHeadersMiddleware.ApiContentSecurityPolicyValue);
        }
    }

    [Test]
    public async Task SecurityHeadersMiddleware_InDevelopmentEnvironment_ShouldOmitStrictCspOnSwaggerUi()
    {
        // Cenário: Acesso à UI do Swagger em ambiente Development.
        // Objetivo: Preservar o funcionamento da UI do Swagger em Development sem aplicar default-src 'none' nas rotas de docs.
        var previousEnv = Environment.GetEnvironmentVariable("ASPNETCORE_ENVIRONMENT");
        try
        {
            using var baseFactory = new CustomWebApplicationFactory();
            using var devFactory = baseFactory.WithWebHostBuilder(builder =>
            {
                Environment.SetEnvironmentVariable("ASPNETCORE_ENVIRONMENT", "Development");
                builder.UseEnvironment("Development");
            });
            using var client = devFactory.CreateClient();

            var response = await client.GetAsync("/swagger/index.html");

            using (Assert.EnterMultipleScope())
            {
                response.StatusCode.Should().Be(HttpStatusCode.OK);
                response.Headers.GetValues("Permissions-Policy").Should().Contain(ApiSecurityHeadersMiddleware.PermissionsPolicyValue);
                response.Headers.Contains("Content-Security-Policy").Should().BeFalse();
            }
        }
        finally
        {
            Environment.SetEnvironmentVariable("ASPNETCORE_ENVIRONMENT", previousEnv);
        }
    }

    [Test]
    public async Task SecurityHeadersMiddleware_InDevelopmentEnvironment_ShouldOmitHstsHeader()
    {
        // Cenário: Requisição HTTP executada com ASPNETCORE_ENVIRONMENT = Development.
        // Objetivo: Garantir que SecurityHeadersMiddleware preserve os demais headers e omita HSTS apenas em Development.
        using var baseFactory = new CustomWebApplicationFactory();
        using var devFactory = baseFactory.WithWebHostBuilder(builder => builder.UseSetting("Environment", "Development"));
        using var client = devFactory.CreateClient();

        var response = await client.GetAsync("/health");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        response.Headers.GetValues("X-Content-Type-Options").Should().Contain("nosniff");
        response.Headers.GetValues("X-Frame-Options").Should().Contain("DENY");
        response.Headers.Contains("Strict-Transport-Security").Should().BeFalse();
    }

    [Test]
    public async Task RequestSizeLimitMiddleware_WhenPayloadExceedsLimit_ShouldReturn413PayloadTooLarge()
    {
        // Cenário: Requisição POST com Content-Length superior a 1 MB (limite do RequestSizeLimitMiddleware).
        // Objetivo: Garantir bloqueio antecipado com HTTP 413 Payload Too Large antes de alcançar controllers.
        using var factory = new CustomWebApplicationFactory();
        using var client = factory.CreateClient();
        var oversizedBody = new string('a', (1024 * 1024) + 128);
        using var content = new StringContent(oversizedBody, Encoding.UTF8, "application/json");
        content.Headers.ContentType = new MediaTypeHeaderValue("application/json");

        var response = await client.PostAsync("/api/v1/auth/login", content);

        response.StatusCode.Should().Be(HttpStatusCode.RequestEntityTooLarge);
    }
}
