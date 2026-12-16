using System.Security.Cryptography;
using KinkConsentManager.Core.Domain.Security;
using KinkConsentManager.Core.Infrastructure.Data;
using SmartCoreHub.Core.SDK.Infrastructure.Data.Migrations.Assistant;
using KinkConsentManager.Core.Infrastructure.Migrations.Assistant.Kcm;
using KinkConsentManager.Core.Service.API.DI;
using KinkConsentManager.Core.Service.Security;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Moq;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Domain.Security.Protection;
using SmartCoreHub.Core.SDK.Service.Security.Protection;

namespace KinkConsentManager.Core.Tests.Infrastructure.Migrations;

[TestFixture]
public sealed class DataMigrationAssistantTests
{
    private sealed class RecordingStep : IDataMigrationStep
    {
        private readonly List<string> _log;
        private readonly bool _fail;

        public RecordingStep(string name, int order, IReadOnlyCollection<string> dependsOn, List<string> log, bool fail = false)
        {
            Name = name;
            Order = order;
            DependsOn = dependsOn;
            _log = log;
            _fail = fail;
        }

        public string Name { get; }
        public int Order { get; }
        public IReadOnlyCollection<string> DependsOn { get; }

        public Task<DataMigrationStepResult> ExecuteAsync(DataMigrationContext context, CancellationToken cancellationToken)
        {
            _log.Add($"{Name}:{context.Mode}");
            if (_fail)
            {
                return Task.FromResult(new DataMigrationStepResult(Name, false, 1, 0, 1, "Simulated failure"));
            }

            return Task.FromResult(new DataMigrationStepResult(Name, true, 1, context.Mode == DataMigrationRunModeType.DryRun ? 0 : 1, 0));
        }
    }

    private sealed class FixedValidator : IDataMigrationValidator
    {
        public FixedValidator(string name, int order, bool isValid, bool requiredForPurge)
        {
            Name = name;
            Order = order;
            IsValid = isValid;
            RequiredForPurge = requiredForPurge;
        }

        public string Name { get; }
        public int Order { get; }
        public bool IsValid { get; }
        public bool RequiredForPurge { get; }

        public Task<DataMigrationValidationResult> ValidateAsync(DataMigrationContext context, CancellationToken cancellationToken) =>
            Task.FromResult(new DataMigrationValidationResult(Name, IsValid, RequiredForPurge, 1, IsValid ? 1 : 0, IsValid ? 0 : 1, 0));
    }

    [Test]
    public async Task RunAsync_ShouldRespectStepDependenciesAndModesAndComputeReadyForPurge()
    {
        var executionLog = new List<string>();
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["DataMigration:Enabled"] = "false",
                ["DataMigration:RunOnStartup"] = "false",
                ["DataMigration:BatchSize"] = "50",
                ["KcmCrypto:Pepper:CurrentVersion"] = "1",
                ["KcmCrypto:Pepper:Keys:1"] = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)),
                ["KcmCrypto:Kek:CurrentVersion"] = "1",
                ["KcmCrypto:Kek:Keys:1"] = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32))
            })
            .Build();

        var services = new ServiceCollection();
        services.AddSingleton<IConfiguration>(config);
        services.AddSingleton(new Mock<IAppLogger>().Object);
        services.AddDbContext<KinkConsentManagerDbContext>(o => o.UseInMemoryDatabase($"kcm-mig-{Guid.NewGuid():N}"));
        services.AddApplicationCompression(config);
        services.AddKcmCrypto(config);
        services.AddDataMigrationAssistant(config);
        services.AddScoped<IDataMigrationKeyBootstrap, KcmCryptoKeyBootstrap>();
        services.AddScoped<IDataMigrationStep>(_ => new RecordingStep("StepB", 10, ["StepA"], executionLog));
        services.AddScoped<IDataMigrationStep>(_ => new RecordingStep("StepA", 20, Array.Empty<string>(), executionLog));
        services.AddScoped<IDataMigrationValidator>(_ => new FixedValidator("RequiredOk", 10, isValid: true, requiredForPurge: true));
        services.AddScoped<IDataMigrationValidator>(_ => new FixedValidator("OptionalPending", 20, isValid: false, requiredForPurge: false));

        await using var sp = services.BuildServiceProvider();
        var assistant = sp.GetRequiredService<IDataMigrationAssistant>();

        var report = await assistant.RunAsync(DataMigrationRunModeType.MigrateAndValidate);

        report.LockAcquired.Should().BeTrue();
        report.BootstrapResult!.Success.Should().BeTrue();
        executionLog.Should().Equal("StepA:MigrateAndValidate", "StepB:MigrateAndValidate");
        report.ReadyForPurge.Should().BeTrue();

        var validateOnly = await assistant.RunAsync(DataMigrationRunModeType.ValidateOnly);
        validateOnly.StepResults.Should().BeEmpty();
        validateOnly.ValidationResults.Should().HaveCount(2);
        validateOnly.ReadyForPurge.Should().BeTrue();
    }

    [Test]
    public async Task KeyBootstrap_WhenKeysMissing_ShouldReturnFailure()
    {
        var opts = new CryptoKeyRingOptions();
        var keyProvider = new ConfigurationVersionedKeyProvider(Microsoft.Extensions.Options.Options.Create(opts));
        var bootstrap = new KcmCryptoKeyBootstrap(
            keyProvider,
            Microsoft.Extensions.Options.Options.Create(opts),
            Microsoft.Extensions.Options.Options.Create(new DataMigrationOptions()));

        var result = await bootstrap.EnsureReadyAsync(
            new DataMigrationContext(new ServiceCollection().BuildServiceProvider(), DataMigrationRunModeType.MigrateAndValidate, 10, 10),
            CancellationToken.None);

        result.Success.Should().BeFalse();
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
            a => a.RunAsync(It.IsAny<DataMigrationRunModeType>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }
}
