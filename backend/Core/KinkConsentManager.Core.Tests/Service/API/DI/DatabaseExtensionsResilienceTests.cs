using KinkConsentManager.Core.Infrastructure.Data;
using KinkConsentManager.Core.Service.API.DI;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Application.Transactions;
using SmartCoreHub.Core.SDK.Domain.Data;
using SmartCoreHub.Core.SDK.EntityFrameworkCore;

namespace KinkConsentManager.Core.Tests.Service.API.DI;

[TestFixture]
public sealed class DatabaseExtensionsResilienceTests
{
    private const string FakePostgreSqlConnection =
        "Host=localhost;Port=5432;Database=kcm_tests;Username=tester;Password=not-a-real-secret";

    [Test]
    public void AddDatabase_WhenPostgreSqlWithDefaultResilience_ShouldEnableRetryingExecutionStrategyWithoutConnecting()
    {
        // Cenário: Registro PostgreSQL sem seção DatabaseResilience (defaults seguros do Core.SDK).
        // Objetivo: Garantir EnableRetryOnFailure ativo sem abrir conexão no registro/resolução do DbContext.
        using var provider = BuildProvider(new Dictionary<string, string?>
        {
            ["DatabaseProvider"] = "PostgreSQL",
            ["ConnectionStrings:DefaultConnection"] = FakePostgreSqlConnection
        });
        using var scope = provider.CreateScope();

        var context = scope.ServiceProvider.GetRequiredService<KinkConsentManagerDbContext>();
        var options = scope.ServiceProvider.GetRequiredService<DatabaseResilienceOptions>();

        using (Assert.EnterMultipleScope())
        {
            Assert.That(context.Database.CreateExecutionStrategy().RetriesOnFailure, Is.True);
            Assert.That(options.EnableRetryOnFailure, Is.True);
            Assert.That(options.MaxRetryCount, Is.EqualTo(5));
            Assert.That(options.MaxRetryDelaySeconds, Is.EqualTo(10));
        }
    }

    [Test]
    public void AddDatabase_WhenRetryOnFailureDisabled_ShouldUseNonRetryingExecutionStrategy()
    {
        // Cenário: DatabaseResilience:EnableRetryOnFailure=false configurado explicitamente.
        // Objetivo: Garantir que a estratégia padrão (sem retentativa) seja preservada.
        using var provider = BuildProvider(new Dictionary<string, string?>
        {
            ["DatabaseProvider"] = "PostgreSQL",
            ["ConnectionStrings:DefaultConnection"] = FakePostgreSqlConnection,
            ["DatabaseResilience:EnableRetryOnFailure"] = "false"
        });
        using var scope = provider.CreateScope();

        var context = scope.ServiceProvider.GetRequiredService<KinkConsentManagerDbContext>();

        Assert.That(context.Database.CreateExecutionStrategy().RetriesOnFailure, Is.False);
    }

    [Test]
    public void AddDatabase_ShouldShareSingleEfTransactionExecutorAcrossTransactionContractsPerScope()
    {
        // Cenário: Resolução dos contratos ITransactionExecutor e IExecutionStrategyTransactionExecutor no mesmo escopo.
        // Objetivo: Garantir a mesma instância EfTransactionExecutor (TransactionBehavior e serviços compartilham a UoW).
        using var provider = BuildProvider(new Dictionary<string, string?>
        {
            ["DatabaseProvider"] = "INMEMORY",
            ["ConnectionStrings:DefaultConnection"] = "kcm-resilience-tests"
        });
        using var scope = provider.CreateScope();

        var strategyExecutor = scope.ServiceProvider.GetRequiredService<IExecutionStrategyTransactionExecutor>();
        var transactionExecutor = scope.ServiceProvider.GetRequiredService<ITransactionExecutor>();

        using (Assert.EnterMultipleScope())
        {
            Assert.That(strategyExecutor, Is.InstanceOf<EfTransactionExecutor>());
            Assert.That(transactionExecutor, Is.SameAs(strategyExecutor));
        }
    }

    private static ServiceProvider BuildProvider(Dictionary<string, string?> settings)
    {
        var configuration = new ConfigurationBuilder().AddInMemoryCollection(settings).Build();
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddSingleton<IConfiguration>(configuration);
        services.AddDatabase(configuration);
        return services.BuildServiceProvider();
    }
}
