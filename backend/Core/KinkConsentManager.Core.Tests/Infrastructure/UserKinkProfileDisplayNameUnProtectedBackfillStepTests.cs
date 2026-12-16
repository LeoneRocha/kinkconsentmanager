using System.Security.Cryptography;
using KinkConsentManager.Core.Domain.DTOs.Compression;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Security;
using KinkConsentManager.Core.Infrastructure.Data;
using SmartCoreHub.Core.SDK.Infrastructure.Data.Migrations.Assistant;
using KinkConsentManager.Core.Infrastructure.Migrations.Assistant.Kcm;
using KinkConsentManager.Core.Service.Security;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Compression;
using SmartCoreHub.Core.SDK.Service.Compression.DI;
using SmartCoreHub.Core.SDK.Domain.Security.Protection;
using SmartCoreHub.Core.SDK.Service.Security.Protection;

namespace KinkConsentManager.Core.Tests.Infrastructure;

[TestFixture]
public sealed class UserKinkProfileDisplayNameUnProtectedBackfillStepTests
{
    private ServiceProvider _compressionProvider = null!;
    private KinkConsentManagerDbContext _dbContext = null!;
    private ProfilePayloadProtector _profileProtector = null!;
    private UserKinkProfileDisplayNameUnProtectedBackfillStep _step = null!;

    [SetUp]
    public void SetUp()
    {
        var dbOptions = new DbContextOptionsBuilder<KinkConsentManagerDbContext>()
            .UseInMemoryDatabase($"DisplayNameUnProtectedBackfill_{Guid.NewGuid():N}")
            .Options;

        var crypto = new CryptoKeyRingOptions
        {
            Pepper = new KeyRingOptions
            {
                CurrentVersion = 1,
                Keys = new Dictionary<string, string> { ["1"] = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)) }
            },
            Kek = new KeyRingOptions
            {
                CurrentVersion = 1,
                Keys = new Dictionary<string, string> { ["1"] = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)) }
            }
        };
        var keyProvider = new ConfigurationVersionedKeyProvider(Options.Create(crypto));
        _compressionProvider = new ServiceCollection().AddCompressionServices().BuildServiceProvider();
        var cipher = new EnvelopePayloadCipher(keyProvider, _compressionProvider.GetRequiredService<ICompressionService>(), KcmCryptoConventions.CreateEnvelopeOptions());
        _profileProtector = new ProfilePayloadProtector(cipher, Options.Create(new ApplicationCompressionOptions()));

        _dbContext = new KinkConsentManagerDbContext(dbOptions);
        _step = new UserKinkProfileDisplayNameUnProtectedBackfillStep(_dbContext, _profileProtector, NullAppLogger.Instance);
    }

    [TearDown]
    public void TearDown()
    {
        _dbContext.Dispose();
        _compressionProvider.Dispose();
    }

    [Test]
    public async Task ExecuteAsync_InMigrateOnlyMode_ShouldDecryptDisplayNameProtectedIntoDisplayNameUnProtected()
    {
        var pending1 = CreateProtectedProfile(1, "Luna Safe", clearUnprotected: true);
        var pending2 = CreateProtectedProfile(2, "Alex Visual", clearUnprotected: true);
        var alreadyMigrated = CreateProtectedProfile(3, "Already Set", clearUnprotected: false);
        alreadyMigrated.DisplayNameUnProtected = "Already Set";

        _dbContext.UserKinkProfiles.AddRange(pending1, pending2, alreadyMigrated);
        await _dbContext.SaveChangesAsync();
        _dbContext.ChangeTracker.Clear();

        var context = new DataMigrationContext(_compressionProvider, DataMigrationRunModeType.MigrateOnly, batchSize: 1, maxBatchesPerRun: 10);
        var result = await _step.ExecuteAsync(context, CancellationToken.None);

        result.Success.Should().BeTrue();
        result.ScannedCount.Should().Be(2);
        result.MigratedCount.Should().Be(2);
        result.FailedCount.Should().Be(0);

        var rows = await _dbContext.UserKinkProfiles.AsNoTracking().OrderBy(p => p.Id).ToListAsync();
        rows.Select(r => r.DisplayNameUnProtected).Should().Equal("Luna Safe", "Alex Visual", "Already Set");
    }

    [Test]
    public async Task ExecuteAsync_InDryRunMode_ShouldCountWithoutPersisting()
    {
        var pending = CreateProtectedProfile(10, "DryRun Name", clearUnprotected: true);
        _dbContext.UserKinkProfiles.Add(pending);
        await _dbContext.SaveChangesAsync();
        _dbContext.ChangeTracker.Clear();

        var context = new DataMigrationContext(_compressionProvider, DataMigrationRunModeType.DryRun, batchSize: 10, maxBatchesPerRun: 5);
        var result = await _step.ExecuteAsync(context, CancellationToken.None);

        result.Success.Should().BeTrue();
        result.ScannedCount.Should().Be(1);
        result.MigratedCount.Should().Be(1);

        var reloaded = await _dbContext.UserKinkProfiles.AsNoTracking().SingleAsync(p => p.Id == pending.Id);
        reloaded.DisplayNameUnProtected.Should().BeNull();
    }

    private UserKinkProfile CreateProtectedProfile(long userId, string displayName, bool clearUnprotected)
    {
        var user = new UserKink
        {
            Id = userId,
            PayloadId = Guid.NewGuid(),
            IsActive = true
        };
        _dbContext.UserKinks.Add(user);

        var context = EnvelopeAadContext.Create(KcmCryptoConventions.DisplayNameKind, user.PayloadId, userId);
        return new UserKinkProfile
        {
            UserKinkId = userId,
            UserKink = user,
            IsActive = true,
            MetadataProtected = "{}",
            DisplayNameProtected = _profileProtector.ProtectText(displayName, context, out _),
            DisplayNameUnProtected = clearUnprotected ? null : displayName
        };
    }
}
