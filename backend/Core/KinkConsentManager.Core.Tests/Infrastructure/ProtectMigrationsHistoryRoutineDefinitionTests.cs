using System.Text.RegularExpressions;
using KinkConsentManager.Core.Infrastructure.Data;
using Microsoft.EntityFrameworkCore.Migrations;
using Microsoft.EntityFrameworkCore.Migrations.Operations;
using Microsoft.Extensions.DependencyInjection;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Infrastructure.Data;
using SmartCoreHub.Core.SDK.Infrastructure.Data.Configurations;
using SmartCoreHub.Core.SDK.Infrastructure.Data.Configurations.Routines;
using SmartCoreHub.Core.SDK.Infrastructure.Data.DependencyInjection;

namespace KinkConsentManager.Core.Tests.Infrastructure;

[TestFixture]
public sealed partial class ProtectMigrationsHistoryRoutineDefinitionTests
{
    [GeneratedRegex(MigrationHistoryProtectionAdapter.MigrationIdRegexPattern)]
    private static partial Regex MigrationIdRegex();

    [Test]
    public void PostgreSqlStatements_ShouldTargetKinkConsentSchemaAndProtectInsertAndUpdate()
    {
        // Cenário: Geração de DDL de proteção para PostgreSQL/Supabase no schema kink_consent.
        // Objetivo: Garantir trigger idempotente BEFORE INSERT OR UPDATE sem chaves {12} que conflitem com ExecuteSqlRaw.
        var routine = new ProtectMigrationsHistoryRoutineDefinition(KcmMigrationHistoryProtection.CreateOptions());

        var up = routine.GetUpStatements(DatabaseProviderType.PostgreSql);
        var down = routine.GetDownStatements(DatabaseProviderType.PostgreSql);

        routine.Id.Should().Be("202611290100_ProtectMigrationsHistory_V1");
        routine.Name.Should().Be("ProtectMigrationsHistory");
        up.Should().HaveCount(3);
        up[0].Should().Contain($"DROP TRIGGER IF EXISTS {MigrationHistoryProtectionAdapter.TriggerName}")
            .And.Contain($"\"{KinkConsentManagerDbContext.DefaultSchema}\".\"{EfMigrationsHistoryHelper.PostgreSqlTable}\"");
        up[1].Should().Contain($"CREATE OR REPLACE FUNCTION \"{KinkConsentManagerDbContext.DefaultSchema}\".{MigrationHistoryProtectionAdapter.PostgreSqlFunctionName}()")
            .And.Contain("SECURITY BLOCKED: MigrationId is invalid or malicious.")
            .And.NotContain("{12}");
        up[2].Should().Contain("BEFORE INSERT OR UPDATE ON")
            .And.Contain($"\"{KinkConsentManagerDbContext.DefaultSchema}\".\"{EfMigrationsHistoryHelper.PostgreSqlTable}\"");

        down.Should().HaveCount(2);
        down[0].Should().Contain("DROP TRIGGER IF EXISTS");
        down[1].Should().Contain("DROP FUNCTION IF EXISTS");
    }

    [TestCase("20261129010106_AddMigrationHistoryProtectionTrigger", true)]
    [TestCase("20261126193756_InitialCreateAuth", true)]
    [TestCase("20261129000059_AddChecklistCompletionAndShare", true)]
    [TestCase("'; DROP TABLE Users; --", false)]
    [TestCase("19991129010106_OldYear", false)]
    [TestCase("20261129_ShortTimestamp", false)]
    [TestCase("20261129010106_Invalid-Dash", false)]
    public void MigrationIdRegexPattern_ShouldValidateExpectedMigrationIds(string candidate, bool expectedValid)
    {
        // Cenário: Validação de MigrationIds legítimos do EF Core vs. payloads maliciosos/injeção.
        // Objetivo: Garantir que a regex usada pela trigger bloqueie qualquer ID fora do padrão.
        var matches = MigrationIdRegex().IsMatch(candidate);

        matches.Should().Be(expectedValid);
    }

    [Test]
    public void AddMigrationHistoryProtectionTrigger_ShouldRegisterAdapterAndRoutineInDi()
    {
        // Cenário: Registro DI via AddMigrationHistoryProtectionTrigger().
        // Objetivo: Garantir resolução de IMigrationHistoryProtectionAdapter e IDatabaseRoutineDefinition.
        var services = new ServiceCollection();
        services.AddMigrationHistoryProtectionTrigger(KcmMigrationHistoryProtection.CreateOptions());

        using var provider = services.BuildServiceProvider();
        var adapter = provider.GetRequiredService<IMigrationHistoryProtectionAdapter>();
        var routines = provider.GetServices<IDatabaseRoutineDefinition>().ToList();

        adapter.Should().BeOfType<MigrationHistoryProtectionAdapter>();
        routines.Should().ContainSingle(r => r is ProtectMigrationsHistoryRoutineDefinition);
    }

    [Test]
    public void MigrationBuilderRoutineExtensions_ApplyAndDropRoutine_ShouldEmitPostgreSqlOperations()
    {
        // Cenário: Reaproveitamento direto de MigrationBuilderRoutineExtensions do SmartCoreHub.Core.SDK.
        // Objetivo: Garantir que ApplyRoutine e DropRoutine gerem SqlOperations válidas para Npgsql.
        var routine = new ProtectMigrationsHistoryRoutineDefinition(KcmMigrationHistoryProtection.CreateOptions());
        var upBuilder = new MigrationBuilder("Npgsql.EntityFrameworkCore.PostgreSQL");
        var downBuilder = new MigrationBuilder("Npgsql.EntityFrameworkCore.PostgreSQL");

        upBuilder.ApplyRoutine(routine);
        downBuilder.DropRoutine(routine);

        upBuilder.Operations.OfType<SqlOperation>().Should().HaveCount(3);
        downBuilder.Operations.OfType<SqlOperation>().Should().HaveCount(2);
    }
}
