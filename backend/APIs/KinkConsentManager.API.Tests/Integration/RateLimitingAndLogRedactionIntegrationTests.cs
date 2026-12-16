using System.Net;
using System.Net.Http.Json;
using System.Reflection;
using KinkConsentManager.API.Controllers.V1;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Options;
using KinkConsentManager.Core.Infrastructure.Logging;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using NUnit.Framework;
using Serilog;
using Serilog.Core;
using Serilog.Events;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.Security;
using SmartCoreHub.Core.SDK.Service.API.Middleware;
using SmartCoreHub.Core.SDK.Domain.Helpers;

namespace KinkConsentManager.API.Tests.Integration;

[TestFixture]
public sealed class RateLimitingAndLogRedactionIntegrationTests
{
    [TestCase(nameof(AuthController.Register))]
    [TestCase(nameof(AuthController.Login))]
    [TestCase(nameof(AuthController.ResendActivation))]
    [TestCase(nameof(AuthController.ForgotPassword))]
    [TestCase(nameof(AuthController.Refresh))]
    public void AuthController_ProtectedEndpoints_ShouldDeclareAuthRateLimitingPolicy(string actionName)
    {
        // Cenário: Inspeção dos endpoints de entrada/renovação em AuthController.
        // Objetivo: Garantir que os cinco endpoints da Onda 7 tenham a política nomeada "auth".
        var method = typeof(AuthController).GetMethod(actionName);
        var attribute = method?.GetCustomAttribute<EnableRateLimitingAttribute>();

        attribute.Should().NotBeNull();
        attribute!.PolicyName.Should().Be(ApiRateLimitPolicies.Auth);
    }

    [Test]
    public async Task AuthPolicy_WhenLimitExceeded_ShouldReturn429WithRetryAfter()
    {
        // Cenário: Política "auth" configurada com limite 2 e múltiplas chamadas seguidas a /api/v1/auth/login.
        // Objetivo: Comprovar bloqueio com HTTP 429 Too Many Requests e cabeçalho Retry-After numérico positivo.
        using var factory = new CustomWebApplicationFactory(authPermitLimit: 2);
        using var client = factory.CreateClient();
        var payload = new LoginDto
        {
            LoginOrEmail = "nobody@example.com",
            Password = "Wrong!Pass123"
        };

        var first = await client.PostAsJsonAsync("/api/v1/auth/login", payload);
        var second = await client.PostAsJsonAsync("/api/v1/auth/login", payload);
        var third = await client.PostAsJsonAsync("/api/v1/auth/login", payload);

        using (Assert.EnterMultipleScope())
        {
            first.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
            second.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
            third.StatusCode.Should().Be(HttpStatusCode.TooManyRequests);
            third.Headers.TryGetValues("Retry-After", out var retryValues).Should().BeTrue();
            int.TryParse(retryValues?.FirstOrDefault(), out var retrySeconds).Should().BeTrue();
            retrySeconds.Should().BeGreaterThan(0);
        }
    }

    [Test]
    public async Task AuthPolicy_WhenSpoofedXForwardedForSentFromUntrustedProxy_ShouldNotBypassRateLimit()
    {
        // Cenário: Cliente envia cabeçalhos X-Forwarded-For distintos a partir de um IP remoto não listado em KnownProxies/KnownNetworks.
        // Objetivo: Garantir que ForwardedHeaders restrito ignore X-Forwarded-For não confiável (SEC-02/SEC-05).
        using var baseFactory = new CustomWebApplicationFactory(authPermitLimit: 2);
        using var factory = baseFactory.WithWebHostBuilder(builder =>
        {
            builder.ConfigureServices(services =>
            {
                services.Insert(0, ServiceDescriptor.Singleton<IStartupFilter>(
                    new FixedRemoteIpStartupFilter(IPAddress.Parse("198.51.100.10"))));
            });
        });
        using var client = factory.CreateClient();
        var payload = new ForgotPasswordRequestDto("nobody@example.com");

        for (var i = 1; i <= 2; i++)
        {
            using var req = new HttpRequestMessage(HttpMethod.Post, "/api/v1/auth/password/forgot")
            {
                Content = JsonContent.Create(payload)
            };
            req.Headers.TryAddWithoutValidation("X-Forwarded-For", $"203.0.113.{i}");
            var allowed = await client.SendAsync(req);
            allowed.StatusCode.Should().Be(HttpStatusCode.OK);
        }

        using var blockedRequest = new HttpRequestMessage(HttpMethod.Post, "/api/v1/auth/password/forgot")
        {
            Content = JsonContent.Create(payload)
        };
        blockedRequest.Headers.TryAddWithoutValidation("X-Forwarded-For", "203.0.113.99");
        var blocked = await client.SendAsync(blockedRequest);

        blocked.StatusCode.Should().Be(HttpStatusCode.TooManyRequests);
    }

    [Test]
    public async Task AuthPolicy_WhenXForwardedForSentFromKnownProxy_ShouldPartitionByClientIp()
    {
        // Cenário: Proxy confiável configurado em ForwardedHeaders:KnownProxies envia X-Forwarded-For de clientes distintos.
        // Objetivo: Garantir que ForwardedHeaders particione pelo IP real quando o proxy é confiável (SEC-02/SEC-05).
        using var baseFactory = new CustomWebApplicationFactory(authPermitLimit: 2);
        using var factory = baseFactory.WithWebHostBuilder(builder =>
        {
            builder.ConfigureAppConfiguration((_, config) =>
            {
                config.AddInMemoryCollection(new Dictionary<string, string?>
                {
                    ["ForwardedHeaders:KnownProxies:0"] = "10.0.0.5"
                });
            });
            builder.ConfigureServices(services =>
            {
                services.Insert(0, ServiceDescriptor.Singleton<IStartupFilter>(
                    new FixedRemoteIpStartupFilter(IPAddress.Parse("10.0.0.5"))));
            });
        });
        using var client = factory.CreateClient();
        var payload = new ForgotPasswordRequestDto("nobody@example.com");

        for (var i = 1; i <= 3; i++)
        {
            using var req = new HttpRequestMessage(HttpMethod.Post, "/api/v1/auth/password/forgot")
            {
                Content = JsonContent.Create(payload)
            };
            req.Headers.TryAddWithoutValidation("X-Forwarded-For", $"203.0.113.{i}");
            var response = await client.SendAsync(req);
            response.StatusCode.Should().Be(HttpStatusCode.OK);
        }
    }

    [Test]
    public async Task SharedPublicPolicy_WhenLimitExceeded_ShouldReturn429WithRetryAfterAndPublicHeaders()
    {
        // Cenário: Política "shared-public" com limite 2 e 3 consultas consecutivas a /api/v1/shared-checklists/{token}.
        // Objetivo: Garantir 429 + Retry-After e preservação de Cache-Control/Referrer-Policy/X-Robots-Tag mesmo na resposta 429.
        using var factory = new CustomWebApplicationFactory(sharedPublicPermitLimit: 2);
        using var client = factory.CreateClient();

        var first = await client.GetAsync($"/api/v1/shared-checklists/{Guid.NewGuid()}");
        var second = await client.GetAsync($"/api/v1/shared-checklists/{Guid.NewGuid()}");
        var third = await client.GetAsync($"/api/v1/shared-checklists/{Guid.NewGuid()}");

        using (Assert.EnterMultipleScope())
        {
            first.StatusCode.Should().Be(HttpStatusCode.NotFound);
            second.StatusCode.Should().Be(HttpStatusCode.NotFound);
            third.StatusCode.Should().Be(HttpStatusCode.TooManyRequests);
            third.Headers.TryGetValues("Retry-After", out var retryValues).Should().BeTrue();
            int.TryParse(retryValues?.FirstOrDefault(), out var retrySeconds).Should().BeTrue();
            retrySeconds.Should().BeGreaterThan(0);
            third.Headers.CacheControl?.NoStore.Should().BeTrue();
            third.Headers.GetValues("Referrer-Policy").Should().Contain(ApiSecurityHeadersMiddleware.ReferrerPolicyNoReferrerValue);
            third.Headers.GetValues("X-Robots-Tag").Should().Contain(ApiSecurityHeadersMiddleware.RobotsNoIndexValue);
        }
    }

    [Test]
    public async Task SharedPublicRequest_ShouldNotLeakShareTokenInSerilogEvents()
    {
        // Cenário: Requisição HTTP real à rota /api/v1/shared-checklists/{token} com captura dos eventos do Serilog.
        // Objetivo: Comprovar que o pipeline HTTP + SensitiveDataRedactionEnricher mascara o token nos logs emitidos.
        var token = Guid.NewGuid();
        var sink = new CapturingSerilogSink();
        var previousLogger = Log.Logger;

        try
        {
            using var factory = new CustomWebApplicationFactory();
            using var client = factory.CreateClient();

            Log.Logger = new LoggerConfiguration()
                .MinimumLevel.Information()
                .Enrich.FromLogContext()
                .Enrich.With(KcmLogRedaction.CreateEnricher())
                .WriteTo.Sink(sink)
                .CreateLogger();

            var response = await client.GetAsync($"/api/v1/shared-checklists/{token}");
            response.StatusCode.Should().Be(HttpStatusCode.NotFound);

            sink.Events.Should().NotBeEmpty();
            foreach (var logEvent in sink.Events)
            {
                var rendered = logEvent.RenderMessage();
                rendered.Should().NotContain(token.ToString());
                foreach (var property in logEvent.Properties.Values)
                {
                    property.ToString().Should().NotContain(token.ToString());
                }
            }

            sink.Events.Any(e =>
                e.Properties.Values.Any(v => v.ToString().Contains($"/shared-checklists/{SensitiveDataLogSanitizer.RedactedValue}", StringComparison.Ordinal))
                || e.RenderMessage(null).Contains($"/shared-checklists/{SensitiveDataLogSanitizer.RedactedValue}", StringComparison.Ordinal))
                .Should().BeTrue();
        }
        finally
        {
            Log.Logger = previousLogger;
        }
    }

    private sealed class FixedRemoteIpStartupFilter(IPAddress remoteIpAddress) : IStartupFilter
    {
        public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next) =>
            app =>
            {
                app.Use(async (context, middlewareNext) =>
                {
                    context.Connection.RemoteIpAddress = remoteIpAddress;
                    await middlewareNext();
                });
                next(app);
            };
    }

    private sealed class CapturingSerilogSink : ILogEventSink
    {
        public List<LogEvent> Events { get; } = [];

        public void Emit(LogEvent logEvent)
        {
            Events.Add(logEvent);
        }
    }
}
