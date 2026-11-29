using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Infrastructure.Jobs;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Moq;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;

namespace KinkConsentManager.Core.Tests.Infrastructure;

[TestFixture]
public sealed class RefreshTokenCleanupSchedulerTests
{
    [Test]
    public async Task TrySchedule_WhenEnabled_ShouldExecuteCleanupOnceThroughIsolatedScope()
    {
        var cleanupMock = new Mock<IRefreshTokenCleanupService>();
        cleanupMock
            .Setup(s => s.ExecuteAsync(It.IsAny<CancellationToken>()))
            .ReturnsAsync(new RefreshTokenCleanupResult(
                DateTime.UtcNow.AddDays(-7),
                7,
                1,
                TimeSpan.FromMilliseconds(5),
                SkippedBecauseDisabled: false));

        var services = new ServiceCollection();
        services.AddSingleton(cleanupMock.Object);
        await using var provider = services.BuildServiceProvider();

        var options = Options.Create(new RefreshTokenCleanupOptions
        {
            Enabled = true,
            MinIntervalMinutes = 0
        });
        var optionsMonitor = Mock.Of<IOptionsMonitor<RefreshTokenCleanupOptions>>(m => m.CurrentValue == options.Value);

        var scheduler = new RefreshTokenCleanupScheduler(
            provider.GetRequiredService<IServiceScopeFactory>(),
            optionsMonitor,
            NullAppLogger.Instance);

        scheduler.TrySchedule();
        await Task.Delay(150);

        cleanupMock.Verify(s => s.ExecuteAsync(It.IsAny<CancellationToken>()), Times.Once);
    }

    [Test]
    public async Task TrySchedule_WhenDisabled_ShouldNotExecuteCleanup()
    {
        var cleanupMock = new Mock<IRefreshTokenCleanupService>();
        var services = new ServiceCollection();
        services.AddSingleton(cleanupMock.Object);
        await using var provider = services.BuildServiceProvider();

        var optionsMonitor = Mock.Of<IOptionsMonitor<RefreshTokenCleanupOptions>>(m =>
            m.CurrentValue == new RefreshTokenCleanupOptions { Enabled = false, MinIntervalMinutes = 0 });

        var scheduler = new RefreshTokenCleanupScheduler(
            provider.GetRequiredService<IServiceScopeFactory>(),
            optionsMonitor,
            NullAppLogger.Instance);

        scheduler.TrySchedule();
        await Task.Delay(100);

        cleanupMock.Verify(s => s.ExecuteAsync(It.IsAny<CancellationToken>()), Times.Never);
    }

    [Test]
    public async Task TrySchedule_WhenCalledTwiceWithinMinInterval_ShouldExecuteOnlyOnce()
    {
        var cleanupMock = new Mock<IRefreshTokenCleanupService>();
        var tcs = new TaskCompletionSource<RefreshTokenCleanupResult>();
        cleanupMock
            .Setup(s => s.ExecuteAsync(It.IsAny<CancellationToken>()))
            .Returns(tcs.Task);

        var services = new ServiceCollection();
        services.AddSingleton(cleanupMock.Object);
        await using var provider = services.BuildServiceProvider();

        var optionsMonitor = Mock.Of<IOptionsMonitor<RefreshTokenCleanupOptions>>(m =>
            m.CurrentValue == new RefreshTokenCleanupOptions
            {
                Enabled = true,
                MinIntervalMinutes = 60
            });

        var scheduler = new RefreshTokenCleanupScheduler(
            provider.GetRequiredService<IServiceScopeFactory>(),
            optionsMonitor,
            NullAppLogger.Instance);

        scheduler.TrySchedule();
        scheduler.TrySchedule();

        tcs.SetResult(new RefreshTokenCleanupResult(
            DateTime.UtcNow.AddDays(-7),
            7,
            0,
            TimeSpan.Zero,
            SkippedBecauseDisabled: false));

        await Task.Delay(150);

        cleanupMock.Verify(s => s.ExecuteAsync(It.IsAny<CancellationToken>()), Times.Once);
    }

    [Test]
    public void RefreshTokenCleanupOptions_EffectiveHelpers_ShouldApplyFallbacks()
    {
        var options = new RefreshTokenCleanupOptions
        {
            RetentionDays = 0,
            BatchSize = -1,
            MinIntervalMinutes = -5,
            HostedService = new RefreshTokenCleanupHostedServiceOptions
            {
                Enabled = false,
                IntervalHours = 0,
                InitialDelaySeconds = -1
            }
        };

        options.EffectiveRetentionDays.Should().Be(7);
        options.EffectiveBatchSize.Should().Be(500);
        options.EffectiveMinIntervalMinutes.Should().Be(60);
        options.HostedService.Enabled.Should().BeFalse();
        options.HostedService.EffectiveIntervalHours.Should().Be(24);
        options.HostedService.EffectiveInitialDelaySeconds.Should().Be(60);
    }
}
