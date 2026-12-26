using System.Net;
using System.Net.Http.Json;
using System.Text;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Options;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.Security;

namespace KinkConsentManager.API.Tests.Integration;

[TestFixture]
public sealed class CorsPipelineIntegrationTests
{
    private const string AllowedOrigin = "http://localhost:4200";
    private const string DisallowedOrigin = "http://evil.example.com";
    private const string LoginRoute = "/api/v1/auth/login";
    private const string ContactRoute = "/api/v1/contact";
    private const string ContactChallengeRoute = "/api/v1/contact/challenge";
    private const string OriginHeader = "Origin";
    private const string AllowOriginHeader = "Access-Control-Allow-Origin";
    private const string AllowCredentialsHeader = "Access-Control-Allow-Credentials";
    private const string ExposeHeadersHeader = "Access-Control-Expose-Headers";
    private const string RetryAfterHeader = "Retry-After";

    [TestCase(AllowedOrigin)]
    [TestCase(DisallowedOrigin)]
    public async Task AuthRateLimiter_WhenRejecting_ShouldApplyCorsOnlyToAllowedOrigin(string origin)
    {
        // Cenário: Política "auth" com limite 1; a segunda chamada é barrada pelo limitador.
        // Objetivo: 429 legível pelo navegador para origem permitida e sem Allow-Origin para as demais.
        using var factory = new CustomWebApplicationFactory(authPermitLimit: 1);
        using var client = CreateClient(factory, origin);
        var payload = new LoginDto { LoginOrEmail = "nobody@example.com", Password = "Wrong!Pass123" };
        await client.PostAsJsonAsync(LoginRoute, payload);

        var response = await client.PostAsJsonAsync(LoginRoute, payload);

        response.StatusCode.Should().Be(HttpStatusCode.TooManyRequests);
        AssertCors(response, origin);
        AssertRetryAfter(response, origin);
    }

    [TestCase(AllowedOrigin)]
    [TestCase(DisallowedOrigin)]
    public async Task ContactSubmitRateLimiter_WhenRejecting_ShouldApplyCorsOnlyToAllowedOrigin(string origin)
    {
        // Cenário: Política "contact-submit" com limite 1; o segundo POST é barrado antes do controller.
        // Objetivo: 429 do limitador com CORS e Retry-After exposto apenas para origem permitida.
        using var factory = CreateContactLimitedFactory(ApiRateLimitPolicyType.ContactSubmit);
        using var client = CreateClient(factory, origin);
        using var firstContent = BuildContactForm();
        using var secondContent = BuildContactForm();
        await client.PostAsync(ContactRoute, firstContent);

        var response = await client.PostAsync(ContactRoute, secondContent);

        response.StatusCode.Should().Be(HttpStatusCode.TooManyRequests);
        AssertCors(response, origin);
        AssertRetryAfter(response, origin);
    }

    [Test]
    public async Task ContactChallengeRateLimiter_WhenRejecting_ShouldExposeRetryAfter()
    {
        // Cenário: Política "contact-challenge" com limite 1 e duas buscas de desafio.
        // Objetivo: 429 do GET com CORS e Retry-After legível.
        using var factory = CreateContactLimitedFactory(ApiRateLimitPolicyType.ContactChallenge);
        using var client = CreateClient(factory, AllowedOrigin);
        await client.GetAsync(ContactChallengeRoute);

        var response = await client.GetAsync(ContactChallengeRoute);

        response.StatusCode.Should().Be(HttpStatusCode.TooManyRequests);
        AssertCors(response, AllowedOrigin);
        AssertRetryAfter(response, AllowedOrigin);
    }

    [TestCase(AllowedOrigin)]
    [TestCase(DisallowedOrigin)]
    public async Task RequestSizeLimit_WhenRejecting_ShouldApplyCorsOnlyToAllowedOrigin(string origin)
    {
        // Cenário: Corpo com Content-Length acima de 1 MB.
        // Objetivo: 413 legível pelo navegador apenas para origem permitida.
        using var factory = new CustomWebApplicationFactory();
        using var client = CreateClient(factory, origin);
        using var content = new StringContent(new string('a', (1024 * 1024) + 128), Encoding.UTF8, "application/json");

        var response = await client.PostAsync(LoginRoute, content);

        response.StatusCode.Should().Be(HttpStatusCode.RequestEntityTooLarge);
        AssertCors(response, origin);
    }

    [TestCase(AllowedOrigin)]
    [TestCase(DisallowedOrigin)]
    public async Task GlobalExceptionHandler_WhenRequestFails_ShouldApplyCorsOnlyToAllowedOrigin(string origin)
    {
        // Cenário: Dependência do contato lança exceção, tratada pelo middleware global de erro.
        // Objetivo: 500 mantém os cabeçalhos CORS para origem permitida.
        using var factory = new CustomWebApplicationFactory(configureExtraServices: services =>
        {
            services.RemoveAll<IContactChallengeService>();
            services.AddScoped<IContactChallengeService>(_ => throw new InvalidOperationException("boom"));
        });
        using var client = CreateClient(factory, origin);

        var response = await client.GetAsync(ContactChallengeRoute);

        response.StatusCode.Should().Be(HttpStatusCode.InternalServerError);
        AssertCors(response, origin);
    }

    [Test]
    public async Task Preflight_WhenRepeatedBeyondLimits_ShouldNotConsumeRateLimitQuota()
    {
        // Cenário: Limite global 2 e política "auth" 1, com 10 preflights antes da requisição real.
        // Objetivo: Nenhum preflight recebe 429 e a cota permanece disponível para a requisição real.
        using var factory = new CustomWebApplicationFactory(
            authPermitLimit: 1,
            configureSettings: settings => settings["PerformanceTuning:RateLimiting:PermitLimit"] = "2");
        using var client = CreateClient(factory, AllowedOrigin);

        for (var i = 0; i < 10; i++)
        {
            using var preflight = BuildPreflight();
            var preflightResponse = await client.SendAsync(preflight);
            preflightResponse.StatusCode.Should().Be(HttpStatusCode.NoContent);
            AssertCors(preflightResponse, AllowedOrigin);
        }

        var response = await client.PostAsJsonAsync(
            LoginRoute,
            new LoginDto { LoginOrEmail = "nobody@example.com", Password = "Wrong!Pass123" });

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Test]
    public async Task Preflight_WhenOriginIsNotAllowed_ShouldNotReturnAllowOrigin()
    {
        // Cenário: Preflight enviado por origem fora de Cors:AllowedOrigins.
        // Objetivo: Manter a resposta sem cabeçalhos de liberação.
        using var factory = new CustomWebApplicationFactory();
        using var client = CreateClient(factory, DisallowedOrigin);
        using var preflight = BuildPreflight();

        var response = await client.SendAsync(preflight);

        AssertCors(response, DisallowedOrigin);
    }

    private static HttpClient CreateClient(CustomWebApplicationFactory factory, string origin)
    {
        var client = factory.CreateClient();
        client.DefaultRequestHeaders.Add(OriginHeader, origin);
        return client;
    }

    private static CustomWebApplicationFactory CreateContactLimitedFactory(ApiRateLimitPolicyType policy) =>
        new(configureSettings: settings =>
        {
            // Índice da mesma política no appsettings.json, para a sobrescrita prevalecer.
            var section = policy == ApiRateLimitPolicyType.ContactSubmit ? "RateLimiting:Policies:2" : "RateLimiting:Policies:3";
            settings["ContactSupport:RecipientEmail"] = "support@kinkconsentmanager.local";
            settings["ContactSupport:ChallengeMaxNumber"] = "50";
            settings[$"{section}:Policy"] = policy.ToString();
            settings[$"{section}:Enabled"] = "true";
            settings[$"{section}:PermitLimit"] = "1";
            settings[$"{section}:WindowSeconds"] = "60";
        });

    private static MultipartFormDataContent BuildContactForm()
    {
        var form = new MultipartFormDataContent();
        form.Add(new StringContent("{}", Encoding.UTF8, "application/json"), "payload");
        return form;
    }

    private static HttpRequestMessage BuildPreflight()
    {
        var request = new HttpRequestMessage(HttpMethod.Options, LoginRoute);
        request.Headers.Add("Access-Control-Request-Method", HttpMethod.Post.Method);
        request.Headers.Add("Access-Control-Request-Headers", "content-type");
        return request;
    }

    private static void AssertCors(HttpResponseMessage response, string origin)
    {
        var hasAllowOrigin = response.Headers.TryGetValues(AllowOriginHeader, out var allowOrigin);
        if (origin != AllowedOrigin)
        {
            hasAllowOrigin.Should().BeFalse();
            return;
        }

        hasAllowOrigin.Should().BeTrue();
        allowOrigin!.Single().Should().Be(AllowedOrigin);
        response.Headers.GetValues(AllowCredentialsHeader).Single().Should().Be("true");
    }

    private static void AssertRetryAfter(HttpResponseMessage response, string origin)
    {
        response.Headers.Contains(RetryAfterHeader).Should().BeTrue();
        if (origin == AllowedOrigin)
        {
            string.Join(",", response.Headers.GetValues(ExposeHeadersHeader)).Should().Contain(RetryAfterHeader);
        }
    }
}
