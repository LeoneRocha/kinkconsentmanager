using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Infrastructure.Jobs;
using KinkConsentManager.Core.Service.Services;
using Microsoft.Extensions.Options;
using Moq;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;

namespace KinkConsentManager.Core.Tests.Service;

[TestFixture]
public sealed class RefreshTokenCleanupServiceTests
{
    private Mock<IUserKinkRefreshTokenRepository> _repositoryMock = null!;
    private RefreshTokenCleanupOptions _options = null!;
    private RefreshTokenCleanupService _sut = null!;

    [SetUp]
    public void SetUp()
    {
        _repositoryMock = new Mock<IUserKinkRefreshTokenRepository>();
        _options = new RefreshTokenCleanupOptions
        {
            Enabled = true,
            RetentionDays = 7,
            BatchSize = 500,
            MinIntervalMinutes = 60
        };

        var optionsMonitor = Mock.Of<IOptionsMonitor<RefreshTokenCleanupOptions>>(m => m.CurrentValue == _options);
        _sut = new RefreshTokenCleanupService(
            _repositoryMock.Object,
            optionsMonitor,
            NullAppLogger.Instance);
    }

    [Test]
    public async Task ExecuteAsync_WhenDisabled_ShouldSkipRepositoryAndReturnSkippedResult()
    {
        _options.Enabled = false;

        var result = await _sut.ExecuteAsync();

        result.SkippedBecauseDisabled.Should().BeTrue();
        result.DeletedCount.Should().Be(0);
        result.RetentionDays.Should().Be(7);
        _repositoryMock.Verify(
            r => r.DeleteExpiredBeforeAsync(It.IsAny<DateTime>(), It.IsAny<int>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Test]
    public async Task ExecuteAsync_WhenEnabled_ShouldDeleteUsingCutoffBasedOnRetentionDays()
    {
        var before = DateTime.UtcNow;
        _repositoryMock
            .Setup(r => r.DeleteExpiredBeforeAsync(It.IsAny<DateTime>(), 500, It.IsAny<CancellationToken>()))
            .ReturnsAsync(3);

        var result = await _sut.ExecuteAsync();
        var after = DateTime.UtcNow;

        result.SkippedBecauseDisabled.Should().BeFalse();
        result.DeletedCount.Should().Be(3);
        result.RetentionDays.Should().Be(7);
        result.CutoffUtc.Should().BeOnOrAfter(before.AddDays(-7).AddSeconds(-1));
        result.CutoffUtc.Should().BeOnOrBefore(after.AddDays(-7).AddSeconds(1));

        _repositoryMock.Verify(
            r => r.DeleteExpiredBeforeAsync(
                It.Is<DateTime>(cutoff => cutoff <= after.AddDays(-7).AddSeconds(1) && cutoff >= before.AddDays(-7).AddSeconds(-1)),
                500,
                It.IsAny<CancellationToken>()),
            Times.Once);
    }

    [Test]
    public async Task ExecuteAsync_WhenRetentionDaysInvalid_ShouldFallbackToSeven()
    {
        _options.RetentionDays = 0;
        _repositoryMock
            .Setup(r => r.DeleteExpiredBeforeAsync(It.IsAny<DateTime>(), It.IsAny<int>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(0);

        var result = await _sut.ExecuteAsync();

        result.RetentionDays.Should().Be(7);
    }

    [Test]
    public async Task ExecuteAsync_WhenFullBatchesReturned_ShouldStopAtMaxBatchesPerCycle()
    {
        _options.BatchSize = 10;
        _repositoryMock
            .Setup(r => r.DeleteExpiredBeforeAsync(It.IsAny<DateTime>(), 10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(10);

        var result = await _sut.ExecuteAsync();

        result.DeletedCount.Should().Be(RefreshTokenCleanupService.MaxBatchesPerCycle * 10);
        _repositoryMock.Verify(
            r => r.DeleteExpiredBeforeAsync(It.IsAny<DateTime>(), 10, It.IsAny<CancellationToken>()),
            Times.Exactly(RefreshTokenCleanupService.MaxBatchesPerCycle));
    }

    [Test]
    public async Task ExecuteAsync_WhenPartialBatchReturned_ShouldStopEarly()
    {
        _options.BatchSize = 100;
        _repositoryMock
            .SetupSequence(r => r.DeleteExpiredBeforeAsync(It.IsAny<DateTime>(), 100, It.IsAny<CancellationToken>()))
            .ReturnsAsync(100)
            .ReturnsAsync(40);

        var result = await _sut.ExecuteAsync();

        result.DeletedCount.Should().Be(140);
        _repositoryMock.Verify(
            r => r.DeleteExpiredBeforeAsync(It.IsAny<DateTime>(), 100, It.IsAny<CancellationToken>()),
            Times.Exactly(2));
    }
}
