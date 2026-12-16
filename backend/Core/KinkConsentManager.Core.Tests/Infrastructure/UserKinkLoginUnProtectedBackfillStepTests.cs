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
public sealed class UserKinkLoginUnProtectedBackfillStepTests
{
    private ServiceProvider _compressionProvider = null!;
    private KinkConsentManagerDbContext _dbContext = null!;
    private UserIdentityProtectionService _identityProtection = null!;
    private UserKinkLoginUnProtectedBackfillStep _step = null!;

    [SetUp]
    public void SetUp()
    {
        var dbOptions = new DbContextOptionsBuilder<KinkConsentManagerDbContext>()
            .UseInMemoryDatabase($"LoginUnProtectedBackfill_{Guid.NewGuid():N}")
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
        _identityProtection = new UserIdentityProtectionService(
            new IdentifierHasher(keyProvider),
            new ProfilePayloadProtector(cipher, Options.Create(new ApplicationCompressionOptions())));

        _dbContext = new KinkConsentManagerDbContext(dbOptions);
        _step = new UserKinkLoginUnProtectedBackfillStep(_dbContext, _identityProtection, NullAppLogger.Instance);
    }

    [TearDown]
    public void TearDown()
    {
        _dbContext.Dispose();
        _compressionProvider.Dispose();
    }

    [Test]
    public async Task ExecuteAsync_InMigrateOnlyMode_ShouldDecryptLoginProtectedIntoLoginUnProtected()
    {
        var pending1 = CreateProtectedUser("Test_User_One", clearUnprotected: true);
        var pending2 = CreateProtectedUser("Test_User_Two", clearUnprotected: true);
        var alreadyMigrated = CreateProtectedUser("Existing_Visual", clearUnprotected: false);
        alreadyMigrated.LoginUnProtected = "Existing_Visual";

        _dbContext.UserKinks.AddRange(pending1, pending2, alreadyMigrated);
        await _dbContext.SaveChangesAsync();
        _dbContext.ChangeTracker.Clear();

        var context = new DataMigrationContext(_compressionProvider, DataMigrationRunModeType.MigrateOnly, batchSize: 1, maxBatchesPerRun: 10);
        var result = await _step.ExecuteAsync(context, CancellationToken.None);

        result.Success.Should().BeTrue();
        result.ScannedCount.Should().Be(2);
        result.MigratedCount.Should().Be(2);
        result.FailedCount.Should().Be(0);

        var rows = await _dbContext.UserKinks.AsNoTracking().OrderBy(u => u.Id).ToListAsync();
        rows.Select(r => r.LoginUnProtected).Should().Equal("Test_User_One", "Test_User_Two", "Existing_Visual");
    }

    [Test]
    public async Task ExecuteAsync_InDryRunMode_ShouldCountWithoutPersisting()
    {
        var pending = CreateProtectedUser("DryRun_User", clearUnprotected: true);
        _dbContext.UserKinks.Add(pending);
        await _dbContext.SaveChangesAsync();
        _dbContext.ChangeTracker.Clear();

        var context = new DataMigrationContext(_compressionProvider, DataMigrationRunModeType.DryRun, batchSize: 10, maxBatchesPerRun: 5);
        var result = await _step.ExecuteAsync(context, CancellationToken.None);

        result.Success.Should().BeTrue();
        result.ScannedCount.Should().Be(1);
        result.MigratedCount.Should().Be(1);

        var reloaded = await _dbContext.UserKinks.AsNoTracking().SingleAsync(u => u.Id == pending.Id);
        reloaded.LoginUnProtected.Should().BeNull();
    }

    private UserKink CreateProtectedUser(string login, bool clearUnprotected)
    {
        var user = new UserKink { IsActive = true };
        user.SetLogin(login);
        _identityProtection.ApplyLoginProtection(user);
        if (clearUnprotected)
        {
            user.LoginUnProtected = null;
        }
        return user;
    }
}
