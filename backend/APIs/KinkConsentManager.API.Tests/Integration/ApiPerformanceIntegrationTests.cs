using System.Net;
using NUnit.Framework;

namespace KinkConsentManager.API.Tests.Integration;

[TestFixture]
public sealed class ApiPerformanceIntegrationTests
{
    [Test]
    public async Task RateLimiter_WhenPermitLimitExceeded_ShouldReturn429TooManyRequests()
    {
        // Cenário: Limite de 2 requisições por janela configurado via PerformanceTuning:RateLimiting.
        // Objetivo: Comprovar que ApiPerformanceExtensions (AddApiPerformance + UseApiPerformance) bloqueia abuso com HTTP 429.
        var previousPermit = Environment.GetEnvironmentVariable("PerformanceTuning__RateLimiting__PermitLimit");
        var previousWindow = Environment.GetEnvironmentVariable("PerformanceTuning__RateLimiting__WindowSeconds");

        try
        {
            Environment.SetEnvironmentVariable("PerformanceTuning__RateLimiting__PermitLimit", "2");
            Environment.SetEnvironmentVariable("PerformanceTuning__RateLimiting__WindowSeconds", "60");

            using var factory = new CustomWebApplicationFactory();
            using var client = factory.CreateClient();

            var first = await client.GetAsync("/health");
            var second = await client.GetAsync("/health");
            var third = await client.GetAsync("/health");

            first.StatusCode.Should().Be(HttpStatusCode.OK);
            second.StatusCode.Should().Be(HttpStatusCode.OK);
            third.StatusCode.Should().Be(HttpStatusCode.TooManyRequests);
        }
        finally
        {
            Environment.SetEnvironmentVariable("PerformanceTuning__RateLimiting__PermitLimit", previousPermit);
            Environment.SetEnvironmentVariable("PerformanceTuning__RateLimiting__WindowSeconds", previousWindow);
        }
    }
}
