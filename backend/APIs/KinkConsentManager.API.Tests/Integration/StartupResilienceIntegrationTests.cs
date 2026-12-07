using System.Net;
using KinkConsentManager.Core.Infrastructure.Data;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Options;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.Data;
using SmartCoreHub.Core.SDK.Service.API.DI.Health;
using SmartCoreHub.Core.SDK.Service.API.DI.Hosting.Options;

namespace KinkConsentManager.API.Tests.Integration;

[TestFixture]
public sealed class StartupResilienceIntegrationTests
{
    [Test]
    public void Host_ShouldRegisterStartupResilienceAndBackgroundRecoveryWorker()
    {
        // Cenário: Host completo construído via WebApplicationFactory com a configuração padrão do appsettings.json.
        // Objetivo: Garantir BackgroundServiceExceptionBehavior.Ignore, opções de resiliência e worker de auto-recuperação registrados.
        using var factory = new CustomWebApplicationFactory();
        var services = factory.Services;

        var hostOptions = services.GetRequiredService<IOptions<HostOptions>>().Value;
        var startupOptions = services.GetRequiredService<IOptions<HostStartupResilienceOptions>>().Value;
        var databaseOptions = services.GetRequiredService<DatabaseResilienceOptions>();
        var hostedServices = services.GetServices<IHostedService>();

        using (Assert.EnterMultipleScope())
        {
            Assert.That(hostOptions.BackgroundServiceExceptionBehavior, Is.EqualTo(BackgroundServiceExceptionBehavior.Ignore));
            Assert.That(startupOptions.ContinueOnDatabaseInitializationFailure, Is.True);
            Assert.That(startupOptions.DatabaseMaxRetryAttempts, Is.EqualTo(3));
            Assert.That(databaseOptions.EnableRetryOnFailure, Is.True);
            Assert.That(services.GetService<DatabaseStartupRecoveryState>(), Is.Not.Null);
            Assert.That(
                hostedServices.OfType<DatabaseStartupRecoveryHostedService<KinkConsentManagerDbContext>>(),
                Has.Exactly(1).Items);
        }
    }

    [Test]
    public async Task ReadinessAndLiveness_WhenDatabaseInitializationIsSkipped_ShouldNotReportDegradedMode()
    {
        // Cenário: Ambiente Testing com Database:SkipInitialization=true (inicialização marcada como ignorada).
        // Objetivo: Garantir /health 200 e /ready 200 sem acionar o modo degradado nem a recuperação em segundo plano.
        using var factory = new CustomWebApplicationFactory();
        using var client = factory.CreateClient();

        var healthResponse = await client.GetAsync("/health");
        var readyResponse = await client.GetAsync("/ready");
        var recoveryState = factory.Services.GetRequiredService<DatabaseStartupRecoveryState>();

        using (Assert.EnterMultipleScope())
        {
            Assert.That(healthResponse.StatusCode, Is.EqualTo(HttpStatusCode.OK));
            Assert.That(readyResponse.StatusCode, Is.EqualTo(HttpStatusCode.OK));
            Assert.That(await readyResponse.Content.ReadAsStringAsync(), Does.Contain("\"status\":\"ready\""));
            Assert.That(recoveryState.IsDegraded, Is.False);
            Assert.That(recoveryState.RequiresBackgroundRecovery, Is.False);
        }
    }

    [Test]
    public async Task Readiness_WhenStartupDatabaseInitializationIsDegraded_ShouldReturn503UntilRecoveredWhileLivenessStays200()
    {
        // Cenário: Banco indisponível no cold start (modo degradado) e posterior recuperação pelo worker em segundo plano.
        // Objetivo: Garantir /ready 503 durante a degradação, /health 200 o tempo todo e /ready 200 após a recuperação.
        using var factory = new CustomWebApplicationFactory();
        using var client = factory.CreateClient();
        var recoveryState = factory.Services.GetRequiredService<DatabaseStartupRecoveryState>();

        recoveryState.MarkDegraded(routines: null, new TimeoutException("Simulated cold start timeout"), startupAttempts: 3);
        var degradedReady = await client.GetAsync("/ready");
        var degradedHealth = await client.GetAsync("/health");

        recoveryState.MarkRecoveredInBackground(backgroundAttempt: 1);
        var recoveredReady = await client.GetAsync("/ready");

        using (Assert.EnterMultipleScope())
        {
            Assert.That(degradedReady.StatusCode, Is.EqualTo(HttpStatusCode.ServiceUnavailable));
            Assert.That(degradedHealth.StatusCode, Is.EqualTo(HttpStatusCode.OK));
            Assert.That(recoveredReady.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        }
    }
}
