using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Infrastructure.Data;
using KinkConsentManager.Core.Infrastructure.Repositories;
using Microsoft.EntityFrameworkCore;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;

namespace KinkConsentManager.Core.Tests.Infrastructure;

[TestFixture]
public sealed class UserKinkRefreshTokenRepositoryTests
{
    private KinkConsentManagerDbContext _context = null!;
    private UserKinkRefreshTokenRepository _sut = null!;

    [SetUp]
    public void SetUp()
    {
        var dbOptions = new DbContextOptionsBuilder<KinkConsentManagerDbContext>()
            .UseInMemoryDatabase($"RefreshTokenCleanupRepo-{Guid.NewGuid():N}")
            .Options;

        _context = new KinkConsentManagerDbContext(dbOptions);
        var dbScope = new KinkConsentManagerDbContextScope(_context, options: dbOptions);
        _sut = new UserKinkRefreshTokenRepository(dbScope, NullAppLogger.Instance);
    }

    [TearDown]
    public void TearDown() => _context.Dispose();

    [Test]
    public async Task DeleteInactiveAndExcessAsync_ShouldPurgeExpiredOldRevokedExcessRevokedAndExcessActive()
    {
        var now = DateTime.UtcNow;
        var user = new UserKink { Id = 8, IsActive = true };
        user.SetLogin("user_eight");
        _context.UserKinks.Add(user);

        _context.UserKinkRefreshTokens.AddRange(
            new UserKinkRefreshToken { Id = 1, UserKinkId = 8, TokenHash = "exp", ExpiresAtUtc = now.AddMinutes(-5) },
            new UserKinkRefreshToken { Id = 2, UserKinkId = 8, TokenHash = "rev-old", ExpiresAtUtc = now.AddDays(5), RevokedAtUtc = now.AddHours(-25), IsActive = false },
            new UserKinkRefreshToken { Id = 3, UserKinkId = 8, TokenHash = "rev-1", ExpiresAtUtc = now.AddDays(6), RevokedAtUtc = now.AddHours(-10), IsActive = false },
            new UserKinkRefreshToken { Id = 4, UserKinkId = 8, TokenHash = "rev-2", ExpiresAtUtc = now.AddDays(6), RevokedAtUtc = now.AddHours(-6), IsActive = false },
            new UserKinkRefreshToken { Id = 5, UserKinkId = 8, TokenHash = "rev-3", ExpiresAtUtc = now.AddDays(6), RevokedAtUtc = now.AddHours(-2), IsActive = false },
            new UserKinkRefreshToken { Id = 6, UserKinkId = 8, TokenHash = "act-1", ExpiresAtUtc = now.AddDays(7), CreatedAt = now.AddHours(-12), IsActive = true },
            new UserKinkRefreshToken { Id = 7, UserKinkId = 8, TokenHash = "act-2", ExpiresAtUtc = now.AddDays(7), CreatedAt = now.AddHours(-8), IsActive = true },
            new UserKinkRefreshToken { Id = 8, UserKinkId = 8, TokenHash = "act-3", ExpiresAtUtc = now.AddDays(7), CreatedAt = now.AddHours(-4), IsActive = true },
            new UserKinkRefreshToken { Id = 9, UserKinkId = 8, TokenHash = "act-4", ExpiresAtUtc = now.AddDays(7), CreatedAt = now.AddHours(-1), IsActive = true });
        await _context.SaveChangesAsync();

        var deleted = await _sut.DeleteInactiveAndExcessAsync(
            expiredCutoffUtc: now,
            revokedCutoffUtc: now.AddHours(-24),
            maxRetainedRevokedPerUser: 2,
            maxActiveTokensPerUser: 3,
            batchSize: 500);

        var remainingIds = await _context.UserKinkRefreshTokens
            .Select(t => t.Id)
            .OrderBy(id => id)
            .ToListAsync();

        using (Assert.EnterMultipleScope())
        {
            // Mantém apenas os 2 revogados mais recentes (4, 5) e os 3 ativos mais recentes (7, 8, 9).
            deleted.Should().Be(4);
            remainingIds.Should().Equal(4L, 5L, 7L, 8L, 9L);
        }
    }

    [Test]
    public async Task TrimExcessActiveByUserAsync_ShouldKeepOnlyNewestActiveValidTokens()
    {
        var now = DateTime.UtcNow;
        var user = new UserKink { Id = 11, IsActive = true };
        user.SetLogin("user_eleven");
        _context.UserKinks.Add(user);

        _context.UserKinkRefreshTokens.AddRange(
            new UserKinkRefreshToken { Id = 10, UserKinkId = 11, TokenHash = "a1", ExpiresAtUtc = now.AddDays(7), CreatedAt = now.AddMinutes(-30), IsActive = true },
            new UserKinkRefreshToken { Id = 11, UserKinkId = 11, TokenHash = "a2", ExpiresAtUtc = now.AddDays(7), CreatedAt = now.AddMinutes(-20), IsActive = true },
            new UserKinkRefreshToken { Id = 12, UserKinkId = 11, TokenHash = "a3", ExpiresAtUtc = now.AddDays(7), CreatedAt = now.AddMinutes(-10), IsActive = true },
            new UserKinkRefreshToken { Id = 13, UserKinkId = 11, TokenHash = "a4", ExpiresAtUtc = now.AddDays(7), CreatedAt = now.AddMinutes(-1), IsActive = true });
        await _context.SaveChangesAsync();

        var deleted = await _sut.TrimExcessActiveByUserAsync(userKinkId: 11, maxActiveTokens: 3, utcNow: now);

        var remainingIds = await _context.UserKinkRefreshTokens
            .Where(t => t.UserKinkId == 11)
            .Select(t => t.Id)
            .OrderBy(id => id)
            .ToListAsync();

        using (Assert.EnterMultipleScope())
        {
            deleted.Should().Be(1);
            remainingIds.Should().Equal(11L, 12L, 13L);
        }
    }
}
