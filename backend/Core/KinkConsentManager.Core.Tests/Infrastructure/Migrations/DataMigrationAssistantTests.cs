using System.Security.Cryptography;
using NUnit.Framework;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.DTOs.Compression;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Models;
using KinkConsentManager.Core.Domain.Security;
using KinkConsentManager.Core.Infrastructure.Data;
using KinkConsentManager.Core.Infrastructure.Migrations.Assistant;
using KinkConsentManager.Core.Infrastructure.Migrations.Assistant.Kcm;
using KinkConsentManager.Core.Service.API.DI;
using KinkConsentManager.Core.Service.Security;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Moq;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;
using SmartCoreHub.Core.SDK.Service.DependenciesCollection.Extensions;

namespace KinkConsentManager.Core.Tests.Infrastructure.Migrations;

[TestFixture]
public sealed class DataMigrationAssistantTests
{
    private static ServiceProvider BuildProvider(
        string dbName,
        bool configureValidKeys = true,
        bool enableStartup = false)
    {
        var dict = new Dictionary<string, string?>
        {
            ["DataMigration:Enabled"] = enableStartup ? "true" : "false",
            ["DataMigration:RunOnStartup"] = enableStartup ? "true" : "false",
            ["DataMigration:Mode"] = nameof(DataMigrationRunMode.MigrateAndValidate),
            ["DataMigration:BatchSize"] = "50",
            ["DataMigration:MaxBatchesPerRun"] = "20",
        };

        if (configureValidKeys)
        {
            dict["KcmCrypto:Pepper:CurrentVersion"] = "1";
            dict["KcmCrypto:Pepper:Keys:1"] = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
            dict["KcmCrypto:Kek:CurrentVersion"] = "1";
            dict["KcmCrypto:Kek:Keys:1"] = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
        }

        var config = new ConfigurationBuilder().AddInMemoryCollection(dict).Build();
        var services = new ServiceCollection();
        services.AddSingleton<IConfiguration>(config);
        services.AddSingleton(new Mock<IAppLogger>().Object);
        services.AddDbContext<KinkConsentManagerDbContext>(o => o.UseInMemoryDatabase(dbName));
        services.AddOptions<ApplicationCompressionOptions>();
        services.AddOptions<ChecklistPayloadProtectionOptions>();
        services.AddApplicationCompression(config);
        services.AddCoreCrypto();
        services.AddKcmCrypto(config);
        services.AddSingleton<IChecklistPayloadProtector, ChecklistPayloadProtector>();
        services.AddKcmProtectionMigrationSuite(config);

        return services.BuildServiceProvider();
    }

    [Test]
    public async Task RunAsync_MigrateAndValidate_ShouldMigrateAllWaves1To4WithoutTouchingLegacyAndPassPurgeCheck()
    {
        await using var sp = BuildProvider($"kcm-mig-{Guid.NewGuid():N}");

        await using (var seedScope = sp.CreateAsyncScope())
        {
            var db = seedScope.ServiceProvider.GetRequiredService<KinkConsentManagerDbContext>();
            var user = new UserKink
            {
                IsActive = true,
                EmailHash = EmailHashHelper.ComputeHash("alice@example.com"),
            };
            user.SetLogin("Alice");
            db.UserKinks.Add(user);
            await db.SaveChangesAsync();

            db.UserKinkExternalLogins.Add(new UserKinkExternalLogin
            {
                UserKinkId = user.Id,
                Provider = ExternalIdentityProvider.Google,
                ProviderSubject = "google-sub-001",
                LinkedAtUtc = DateTime.UtcNow,
            });
            db.UserKinkCheclists.Add(new UserKinkCheclist
            {
                UserKinkId = user.Id,
                AnswersJson = "{\"q1\":2}",
                IsCurrent = true,
            });
            db.UserKinkProfiles.Add(new UserKinkProfile
            {
                UserKinkId = user.Id,
                DisplayName = "Alice Display",
                Metadata = new UserKinkProfileMetadata { Roles = ["Switch"] },
            });
            db.UserKinkChecklistShares.Add(new UserKinkChecklistShare
            {
                UserKinkCheclistId = 1,
                UserKinkId = user.Id,
                ShareToken = Guid.NewGuid(),
                Label = "Default",
                IncludeProfile = true,
                ProfileSnapshot = new SharedProfileSnapshot { DisplayName = "Alice Display" },
            });
            await db.SaveChangesAsync();
        }

        var assistant = sp.GetRequiredService<IDataMigrationAssistant>();

        // DryRun não grava
        var dryReport = await assistant.RunAsync(DataMigrationRunMode.DryRun);
        dryReport.LockAcquired.Should().BeTrue();
        dryReport.StepResults.Should().AllSatisfy(r => r.Success.Should().BeTrue());

        await using (var checkDry = sp.CreateAsyncScope())
        {
            var db = checkDry.ServiceProvider.GetRequiredService<KinkConsentManagerDbContext>();
            (await db.UserKinkCheclists.SingleAsync()).MigrationStatus.Should().Be(0);
        }

        // MigrateAndValidate grava novas colunas, preserva legadas intactas e valida ReadyForPurge
        var report = await assistant.RunAsync(DataMigrationRunMode.MigrateAndValidate);
        report.LockAcquired.Should().BeTrue();
        report.BootstrapResult!.Success.Should().BeTrue();
        report.StepResults.Should().HaveCount(4);
        report.StepResults.Should().AllSatisfy(r => r.Success.Should().BeTrue());
        report.ReadyForPurge.Should().BeTrue();

        await using var verifyScope = sp.CreateAsyncScope();
        var verifyDb = verifyScope.ServiceProvider.GetRequiredService<KinkConsentManagerDbContext>();
        var ext = await verifyDb.UserKinkExternalLogins.SingleAsync();
        ext.ProviderSubject.Should().Be("google-sub-001");
        ext.ProviderSubjectHash.Should().NotBeNullOrEmpty();
        ext.MigrationStatus.Should().Be(1);

        var chk = await verifyDb.UserKinkCheclists.SingleAsync();
        chk.AnswersJson.Should().Be("{\"q1\":2}");
        chk.AnswersJsonProtected.Should().Contain("KCM1:");
        chk.MigrationStatus.Should().Be(1);

        var prof = await verifyDb.UserKinkProfiles.SingleAsync();
        prof.DisplayName.Should().Be("Alice Display");
        prof.DisplayNameProtected.Should().StartWith("KCM1:");
        prof.MetadataProtected.Should().Contain("KCM1:");

        var usr = await verifyDb.UserKinks.SingleAsync();
        usr.Login.Should().Be("Alice");
        usr.LoginProtected.Should().StartWith("KCM1:");
        usr.LoginBlindIndex.Should().HaveLength(64);
        usr.LoginMigrationStatus.Should().Be(1);
    }

    [Test]
    public async Task RunAsync_WhenKeysMissing_ShouldFailBootstrapAndNotSetReadyForPurge()
    {
        await using var sp = BuildProvider($"kcm-nokey-{Guid.NewGuid():N}", configureValidKeys: false);
        var assistant = sp.GetRequiredService<IDataMigrationAssistant>();

        var report = await assistant.RunAsync(DataMigrationRunMode.MigrateAndValidate);
        report.BootstrapResult.Should().NotBeNull();
        report.BootstrapResult!.Success.Should().BeFalse();
        report.ReadyForPurge.Should().BeFalse();
    }

    [Test]
    public async Task StartupDataMigrationHostedService_ShouldSkipWhenDisabled()
    {
        var assistantMock = new Mock<IDataMigrationAssistant>();
        var hosted = new StartupDataMigrationHostedService(
            assistantMock.Object,
            Microsoft.Extensions.Options.Options.Create(new DataMigrationOptions { Enabled = false, RunOnStartup = true }),
            new Mock<IAppLogger>().Object);

        await hosted.StartAsync(CancellationToken.None);
        assistantMock.Verify(
            a => a.RunAsync(It.IsAny<DataMigrationRunMode>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }
}
