using System.Security.Cryptography;
using KinkConsentManager.Core.Domain.DTOs.Compression;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Security;
using KinkConsentManager.Core.Infrastructure.Data;
using KinkConsentManager.Core.Infrastructure.Repositories;
using KinkConsentManager.Core.Service.Security;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Compression;
using SmartCoreHub.Core.SDK.Domain.ValueObjects;
using SmartCoreHub.Core.SDK.Service.Compression.DI;

namespace KinkConsentManager.Core.Tests.Infrastructure;

[TestFixture]
public sealed class UserKinkRepositoryTests
{
    private KinkConsentManagerDbContext _dbContext = null!;
    private KinkConsentManagerDbContextScope _dbScope = null!;
    private UserIdentityProtectionService _identityProtection = null!;
    private UserKinkRepository _repository = null!;

    [SetUp]
    public async Task SetUp()
    {
        var options = new DbContextOptionsBuilder<KinkConsentManagerDbContext>()
            .UseInMemoryDatabase($"UserKinkRepoTests_{Guid.NewGuid():N}")
            .Options;

        var crypto = new KcmCryptoOptions
        {
            Pepper = new KcmKeyRingOptions
            {
                CurrentVersion = 1,
                Keys = new Dictionary<string, string> { ["1"] = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)) }
            },
            Kek = new KcmKeyRingOptions
            {
                CurrentVersion = 1,
                Keys = new Dictionary<string, string> { ["1"] = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)) }
            }
        };
        var keyProvider = new ConfigurationVersionedKeyProvider(Options.Create(crypto));
        var hasher = new IdentifierHasher(keyProvider);
        using var sp = new ServiceCollection().AddCompressionServices().BuildServiceProvider();
        var cipher = new EnvelopePayloadCipher(keyProvider, sp.GetRequiredService<ICompressionService>());
        var profileProtector = new ProfilePayloadProtector(cipher, Options.Create(new ApplicationCompressionOptions()));

        _identityProtection = new UserIdentityProtectionService(hasher, profileProtector);

        _dbContext = new KinkConsentManagerDbContext(options);
        _dbScope = new KinkConsentManagerDbContextScope(_dbContext, options: options);
        _repository = new UserKinkRepository(_dbScope, NullAppLogger.Instance);

        var user = new UserKink
        {
            PasswordHash = "$2a$11$hashedpasswordvalue",
            IsActive = true
        };
        user.SetLogin("Alex_Silva");
        _identityProtection.ApplyLoginProtection(user);
        user.SetEmail("Alex.Silva@Example.com");
        _identityProtection.ApplyEmailPepper(user, new Email("Alex.Silva@Example.com"));

        _dbContext.UserKinks.Add(user);
        await _dbContext.SaveChangesAsync();
    }

    [TearDown]
    public void TearDown()
    {
        _dbContext.Dispose();
    }

    [Test]
    public async Task GetByLoginBlindIndexesAsync_WhenMatchingIndexExists_ShouldReturnUserWithoutHydratingLogin()
    {
        var indexes = _identityProtection.ComputeLoginBlindIndexes("alex_silva");

        var found = await _repository.GetByLoginBlindIndexesAsync(indexes);

        found.Should().NotBeNull();
        found!.LoginBlindIndex.Should().HaveLength(64);
        found.LoginProtected.Should().StartWith("KCM1:");
        _identityProtection.ReadLogin(found).Should().Be("Alex_Silva");
    }

    [Test]
    public async Task GetByLoginBlindIndexesAsync_WhenEmpty_ShouldReturnNull()
    {
        var found = await _repository.GetByLoginBlindIndexesAsync(Array.Empty<string>());

        found.Should().BeNull();
    }

    [Test]
    public async Task GetByEmailHashesAsync_WhenPepperedOrLegacyMatches_ShouldReturnUser()
    {
        var email = new Email("ALEX.SILVA@EXAMPLE.COM");
        var peppered = _identityProtection.ComputePepperedEmailHashes(email);
        var legacy = _identityProtection.ComputeLegacyEmailHash(email);

        var foundByPepper = await _repository.GetByEmailHashesAsync(peppered, legacy);
        var foundByLegacyFallback = await _repository.GetByEmailHashesAsync(Array.Empty<string>(), legacy);

        foundByPepper.Should().NotBeNull();
        foundByLegacyFallback.Should().NotBeNull();
        foundByLegacyFallback!.EmailHash.Should().Be(EmailHashHelper.ComputeHash("alex.silva@example.com"));
    }

    [Test]
    public async Task LoginBlindIndexExistsAsync_ShouldReturnExpectedBoolean()
    {
        var existingIndexes = _identityProtection.ComputeLoginBlindIndexes("ALEX_SILVA");
        var missingIndexes = _identityProtection.ComputeLoginBlindIndexes("outro_user");

        var exists = await _repository.LoginBlindIndexExistsAsync(existingIndexes);
        var notExists = await _repository.LoginBlindIndexExistsAsync(missingIndexes);
        var empty = await _repository.LoginBlindIndexExistsAsync(Array.Empty<string>());

        exists.Should().BeTrue();
        notExists.Should().BeFalse();
        empty.Should().BeFalse();
    }

    [Test]
    public async Task EmailHashExistsAsync_ShouldReturnExpectedBoolean()
    {
        var existing = new Email("ALEX.SILVA@EXAMPLE.COM");
        var missing = new Email("novo@example.com");

        var exists = await _repository.EmailHashExistsAsync(
            _identityProtection.ComputePepperedEmailHashes(existing),
            _identityProtection.ComputeLegacyEmailHash(existing));
        var notExists = await _repository.EmailHashExistsAsync(
            _identityProtection.ComputePepperedEmailHashes(missing),
            _identityProtection.ComputeLegacyEmailHash(missing));

        exists.Should().BeTrue();
        notExists.Should().BeFalse();
    }

    [Test]
    public async Task ActiveLoginAndEmailExistsAsync_WhenOnlyPendingUserExists_ShouldReturnFalseWhileGenericExistsReturnTrue()
    {
        var pendingEmail = new Email("pending@example.com");
        var pending = new UserKink { PasswordHash = "$2a$11$pending", IsActive = false };
        pending.SetLogin("Pending_User");
        _identityProtection.ApplyLoginProtection(pending);
        pending.SetEmail(pendingEmail);
        _identityProtection.ApplyEmailPepper(pending, pendingEmail);
        _dbContext.UserKinks.Add(pending);
        await _dbContext.SaveChangesAsync();

        var pendingLoginIndexes = _identityProtection.ComputeLoginBlindIndexes("PENDING_USER");
        var pendingPeppered = _identityProtection.ComputePepperedEmailHashes(pendingEmail);
        var pendingLegacy = _identityProtection.ComputeLegacyEmailHash(pendingEmail);

        (await _repository.ActiveLoginBlindIndexExistsAsync(pendingLoginIndexes)).Should().BeFalse();
        (await _repository.ActiveEmailHashExistsAsync(pendingPeppered, pendingLegacy)).Should().BeFalse();
        (await _repository.LoginBlindIndexExistsAsync(pendingLoginIndexes)).Should().BeTrue();
        (await _repository.EmailHashExistsAsync(pendingPeppered, pendingLegacy)).Should().BeTrue();

        var activeEmail = new Email("ALEX.SILVA@EXAMPLE.COM");
        (await _repository.ActiveLoginBlindIndexExistsAsync(_identityProtection.ComputeLoginBlindIndexes("alex_silva"))).Should().BeTrue();
        (await _repository.ActiveEmailHashExistsAsync(
            _identityProtection.ComputePepperedEmailHashes(activeEmail),
            _identityProtection.ComputeLegacyEmailHash(activeEmail))).Should().BeTrue();
        (await _repository.ActiveLoginBlindIndexExistsAsync(Array.Empty<string>())).Should().BeFalse();
    }

    [Test]
    public async Task GetByActivationTokenHashAsync_ShouldReturnUserOnlyForMatchingHash()
    {
        var pendingEmail = new Email("pending@example.com");
        var pending = new UserKink
        {
            PasswordHash = "$2a$11$pending",
            IsActive = false,
            ActivationTokenHash = "ABC123HASH",
            ActivationTokenExpiresAtUtc = DateTime.UtcNow.AddHours(24)
        };
        pending.SetLogin("Pending_User");
        _identityProtection.ApplyLoginProtection(pending);
        pending.SetEmail(pendingEmail);
        _identityProtection.ApplyEmailPepper(pending, pendingEmail);
        _dbContext.UserKinks.Add(pending);
        await _dbContext.SaveChangesAsync();

        var found = await _repository.GetByActivationTokenHashAsync("ABC123HASH");
        var unknown = await _repository.GetByActivationTokenHashAsync("OTHER");
        var blank = await _repository.GetByActivationTokenHashAsync(" ");

        found.Should().NotBeNull();
        _identityProtection.ReadLogin(found!).Should().Be("Pending_User");
        unknown.Should().BeNull();
        blank.Should().BeNull();
    }

    [Test]
    public async Task GetByEmailHashesAsync_ThenApplyEmailPepperAndUpdateAsync_ShouldPersistPepperedHashAndVersion()
    {
        var legacyEmail = new Email("legacy.migration@example.com");
        var legacyUser = new UserKink
        {
            PasswordHash = "$2a$11$legacy",
            IsActive = true,
            EmailHashPeppered = null,
            EmailHashPepperedVersion = null
        };
        legacyUser.SetLogin("Legacy_Migrator");
        _identityProtection.ApplyLoginProtection(legacyUser);
        legacyUser.SetEmail(legacyEmail);
        _dbContext.UserKinks.Add(legacyUser);
        await _dbContext.SaveChangesAsync();
        var userId = legacyUser.Id;
        _dbContext.ChangeTracker.Clear();

        var loaded = await _repository.GetByEmailHashesAsync(
            _identityProtection.ComputePepperedEmailHashes(legacyEmail),
            _identityProtection.ComputeLegacyEmailHash(legacyEmail));
        loaded.Should().NotBeNull();
        loaded!.EmailHashPeppered.Should().BeNull();

        _identityProtection.ApplyEmailPepper(loaded, legacyEmail).Should().BeTrue();
        loaded.LastLoginAt = DateTime.UtcNow;
        loaded.UpdateTimestamp();
        await _repository.UpdateAsync(loaded);
        _dbContext.ChangeTracker.Clear();

        var persisted = await _dbContext.UserKinks.AsNoTracking().SingleAsync(u => u.Id == userId);
        var (expectedHash, expectedVersion) = _identityProtection.ComputeCurrentPepperedEmailHash(legacyEmail);
        persisted.EmailHashPeppered.Should().Be(expectedHash);
        persisted.EmailHashPepperedVersion.Should().Be(expectedVersion);
    }
}
