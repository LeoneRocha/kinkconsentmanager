using Microsoft.Extensions.Configuration;
using Npgsql;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Service.API.DI.Performance.Extensions;
using SmartCoreHub.Core.SDK.Infrastructure.Data;

namespace KinkConsentManager.Core.Tests.Infrastructure;

[TestFixture]
public sealed class PostgreSqlConnectionPoolingHelperTests
{
    [Test]
    public void ApplyPostgreSqlPoolingDefaults_WhenEmptyConfig_ShouldApplySupabaseFreeDefaults()
    {
        // Cenário: Connection string Supabase sem parâmetros de pooling e configuração vazia.
        // Objetivo: Garantir aplicação dos defaults recomendados para Plano Free / App Service F1.
        var config = new ConfigurationBuilder().Build();

        var result = ApiPerformanceExtensions.ApplyPostgreSqlPoolingDefaults(
            config,
            "POSTGRESQL",
            "Host=aws-0-sa-east-1.pooler.supabase.com;Port=5432;Database=postgres;Username=postgres.ref;Password=secret");

        var npgsqlBuilder = new NpgsqlConnectionStringBuilder(result);
        npgsqlBuilder.Pooling.Should().BeTrue();
        npgsqlBuilder.MinPoolSize.Should().Be(0);
        npgsqlBuilder.MaxPoolSize.Should().Be(10);
        npgsqlBuilder.ConnectionIdleLifetime.Should().Be(30);
        npgsqlBuilder.ConnectionPruningInterval.Should().Be(10);
        npgsqlBuilder.Timeout.Should().Be(15);
        npgsqlBuilder.CommandTimeout.Should().Be(30);
    }

    [Test]
    public void ApplyPostgreSqlPoolingDefaults_WhenCustomSectionProvided_ShouldApplyConfiguredNpgsqlDefaults()
    {
        // Cenário: Seção PerformanceTuning:PostgreSqlPooling configurada explicitamente.
        // Objetivo: Garantir leitura e aplicação de todos os parâmetros no NpgsqlConnectionStringBuilder.
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["PerformanceTuning:PostgreSqlPooling:MinimumPoolSize"] = "2",
                ["PerformanceTuning:PostgreSqlPooling:MaximumPoolSize"] = "25",
                ["PerformanceTuning:PostgreSqlPooling:ConnectionIdleLifetime"] = "120",
                ["PerformanceTuning:PostgreSqlPooling:ConnectionPruningInterval"] = "15",
                ["PerformanceTuning:PostgreSqlPooling:Timeout"] = "20",
                ["PerformanceTuning:PostgreSqlPooling:CommandTimeout"] = "45",
                ["PerformanceTuning:PostgreSqlPooling:ConnectionLifetimeSeconds"] = "300"
            })
            .Build();

        var result = ApiPerformanceExtensions.ApplyPostgreSqlPoolingDefaults(
            config,
            "POSTGRESQL",
            "Host=localhost;Port=5432;Database=postgres;Username=postgres;Password=secret");

        var npgsqlBuilder = new NpgsqlConnectionStringBuilder(result);
        npgsqlBuilder.Pooling.Should().BeTrue();
        npgsqlBuilder.MinPoolSize.Should().Be(2);
        npgsqlBuilder.MaxPoolSize.Should().Be(25);
        npgsqlBuilder.ConnectionIdleLifetime.Should().Be(120);
        npgsqlBuilder.ConnectionPruningInterval.Should().Be(15);
        npgsqlBuilder.Timeout.Should().Be(20);
        npgsqlBuilder.CommandTimeout.Should().Be(45);
        npgsqlBuilder.ConnectionLifetime.Should().Be(300);
    }

    [Test]
    public void BuildPostgreSqlConnectionStringWithPoolingDefaults_ShouldNotOverwriteExplicitValues()
    {
        // Cenário: Connection string já define parâmetros explícitos de pooling e timeouts.
        // Objetivo: Garantir que valores explícitos da connection string sejam preservados intactos.
        var original = "Host=localhost;Database=app;Pooling=false;Minimum Pool Size=5;Maximum Pool Size=50;Connection Idle Lifetime=90;Connection Pruning Interval=20;Timeout=25;Command Timeout=60";

        var result = PostgreSqlConnectionPoolingHelper.BuildPostgreSqlConnectionStringWithPoolingDefaults(
            original,
            new PostgreSqlPoolingDefaultsOptions
            {
                MinimumPoolSize = 0,
                MaximumPoolSize = 10,
                ConnectionIdleLifetimeSeconds = 30,
                ConnectionPruningIntervalSeconds = 10,
                TimeoutSeconds = 15,
                CommandTimeoutSeconds = 30
            });

        var npgsqlBuilder = new NpgsqlConnectionStringBuilder(result);
        npgsqlBuilder.Pooling.Should().BeFalse();
        npgsqlBuilder.MinPoolSize.Should().Be(5);
        npgsqlBuilder.MaxPoolSize.Should().Be(50);
        npgsqlBuilder.ConnectionIdleLifetime.Should().Be(90);
        npgsqlBuilder.ConnectionPruningInterval.Should().Be(20);
        npgsqlBuilder.Timeout.Should().Be(25);
        npgsqlBuilder.CommandTimeout.Should().Be(60);
    }

    [Test]
    public void ApplyPostgreSqlPoolingDefaults_WhenNonPostgreSqlOrEmpty_ShouldReturnUnchangedOrEmpty()
    {
        // Cenário: Provider diferente de POSTGRESQL ou connection string vazia.
        // Objetivo: Garantir retorno seguro sem modificar connection strings de outros provedores.
        var config = new ConfigurationBuilder().Build();

        var nonPg = ApiPerformanceExtensions.ApplyPostgreSqlPoolingDefaults(config, "MYSQL", "Server=localhost;Database=app;");
        var empty = ApiPerformanceExtensions.ApplyPostgreSqlPoolingDefaults(config, "POSTGRESQL", "   ");

        nonPg.Should().Be("Server=localhost;Database=app;");
        empty.Should().BeEmpty();
    }
}
