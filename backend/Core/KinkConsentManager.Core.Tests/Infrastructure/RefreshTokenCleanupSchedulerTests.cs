using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Infrastructure.Jobs;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Moq;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Infrastructure.Jobs;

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
        services.AddScoped<RefreshTokenCleanupJob>();
        await using var provider = services.BuildServiceProvider();

        var options = Options.Create(new RefreshTokenCleanupOptions
        {
            Enabled = true,
            MinIntervalMinutes = 0
        });
        var optionsMonitor = Mock.Of<IOptionsMonitor<RefreshTokenCleanupOptions>>(m => m.CurrentValue == options.Value);

        var scheduler = CreateScheduler(provider, optionsMonitor);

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
        services.AddScoped<RefreshTokenCleanupJob>();
        await using var provider = services.BuildServiceProvider();

        var optionsMonitor = Mock.Of<IOptionsMonitor<RefreshTokenCleanupOptions>>(m =>
            m.CurrentValue == new RefreshTokenCleanupOptions { Enabled = false, MinIntervalMinutes = 0 });

        var scheduler = CreateScheduler(provider, optionsMonitor);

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
        services.AddScoped<RefreshTokenCleanupJob>();
        await using var provider = services.BuildServiceProvider();

        var optionsMonitor = Mock.Of<IOptionsMonitor<RefreshTokenCleanupOptions>>(m =>
            m.CurrentValue == new RefreshTokenCleanupOptions
            {
                Enabled = true,
                MinIntervalMinutes = 60
            });

        var scheduler = CreateScheduler(provider, optionsMonitor);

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
            ExpiredRetentionHours = -1,
            RevokedRetentionHours = 0,
            MaxRetainedRevokedPerUser = -3,
            MaxActiveTokensPerUser = -1,
            BatchSize = -1,
            MinIntervalMinutes = -5,
            HostedService = new PeriodicJobHostedServiceOptions
            {
                Enabled = false,
                IntervalHours = 0,
                InitialDelaySeconds = -1
            }
        };

        options.EffectiveRetentionDays.Should().Be(1);
        options.EffectiveExpiredRetentionHours.Should().Be(0);
        options.EffectiveRevokedRetentionHours.Should().Be(24);
        options.EffectiveMaxRetainedRevokedPerUser.Should().Be(2);
        options.EffectiveMaxActiveTokensPerUser.Should().Be(3);
        options.EffectiveBatchSize.Should().Be(500);
        options.EffectiveMinIntervalMinutes.Should().Be(30);
        options.HostedService.Enabled.Should().BeFalse();
        options.HostedService.EffectiveIntervalHours.Should().Be(24);
        options.HostedService.EffectiveInitialDelaySeconds.Should().Be(60);
    }

    [Test]
    public async Task TrySchedule_ShouldReturnImmediatelyWithoutBlockingCallerThread()
    {
        var gate = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var started = new TaskCompletionSource<int>(TaskCreationOptions.RunContinuationsAsynchronously);
        var cleanupMock = new Mock<IRefreshTokenCleanupService>();
        cleanupMock
            .Setup(s => s.ExecuteAsync(It.IsAny<CancellationToken>()))
            .Returns(async () =>
            {
                started.TrySetResult(Environment.CurrentManagedThreadId);
                await gate.Task;
                return new RefreshTokenCleanupResult(
                    DateTime.UtcNow.AddHours(-24),
                    1,
                    0,
                    TimeSpan.Zero,
                    SkippedBecauseDisabled: false);
            });

        var services = new ServiceCollection();
        services.AddSingleton(cleanupMock.Object);
        services.AddScoped<RefreshTokenCleanupJob>();
        await using var provider = services.BuildServiceProvider();

        var optionsMonitor = Mock.Of<IOptionsMonitor<RefreshTokenCleanupOptions>>(m =>
            m.CurrentValue == new RefreshTokenCleanupOptions { Enabled = true, MinIntervalMinutes = 0 });

        var scheduler = CreateScheduler(provider, optionsMonitor);

        scheduler.TrySchedule();
        gate.SetResult();
        var backgroundThreadId = await started.Task.WaitAsync(TimeSpan.FromSeconds(5));

        backgroundThreadId.Should().BeGreaterThan(0);
    }

    [Test]
    public async Task ScheduleTrimUserActiveTokens_WhenEnabled_ShouldTrimOnBackgroundThreadWithoutBlocking()
    {
        var completed = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var repoMock = new Mock<IUserKinkRefreshTokenRepository>();
        repoMock
            .Setup(r => r.TrimExcessActiveByUserAsync(42L, 3, It.IsAny<DateTime>(), It.IsAny<CancellationToken>()))
            .Returns(() =>
            {
                completed.TrySetResult();
                return Task.FromResult(1);
            });

        var services = new ServiceCollection();
        services.AddSingleton(repoMock.Object);
        await using var provider = services.BuildServiceProvider();

        var optionsMonitor = Mock.Of<IOptionsMonitor<RefreshTokenCleanupOptions>>(m =>
            m.CurrentValue == new RefreshTokenCleanupOptions
            {
                Enabled = true,
                MaxActiveTokensPerUser = 3
            });

        var scheduler = CreateScheduler(provider, optionsMonitor);

        scheduler.ScheduleTrimUserActiveTokens(42L);
        await completed.Task.WaitAsync(TimeSpan.FromSeconds(5));

        repoMock.Verify(
            r => r.TrimExcessActiveByUserAsync(42L, 3, It.IsAny<DateTime>(), It.IsAny<CancellationToken>()),
            Times.Once);
    }

    private static RefreshTokenCleanupScheduler CreateScheduler(
        ServiceProvider provider,
        IOptionsMonitor<RefreshTokenCleanupOptions> optionsMonitor)
    {
        var scopeFactory = provider.GetRequiredService<IServiceScopeFactory>();
        var trigger = new ThrottledBackgroundJobTrigger<RefreshTokenCleanupJob, RefreshTokenCleanupOptions>(
            scopeFactory,
            optionsMonitor,
            NullAppLogger.Instance);

        return new RefreshTokenCleanupScheduler(trigger, scopeFactory, optionsMonitor, NullAppLogger.Instance);
    }
}
