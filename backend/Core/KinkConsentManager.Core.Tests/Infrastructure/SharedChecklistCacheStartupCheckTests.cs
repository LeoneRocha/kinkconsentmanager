using System.Security.Cryptography;
using KinkConsentManager.Core.Infrastructure.Caching;
using KinkConsentManager.Core.Infrastructure.Caching.MultiTier;
using Microsoft.Extensions.DependencyInjection;
using Moq;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;

namespace KinkConsentManager.Core.Tests.Infrastructure;

[TestFixture]
public sealed class SharedChecklistCacheStartupCheckTests
{
    private const string TlsConnection = "rediss://default:fake@example.invalid:6379";

    [Test]
    public async Task StartAsync_WhenProtectionKeyIsMissing_ShouldLogErrorAndNotConnect()
    {
        // Cenário: RN-17 — Subida sem chave de proteção.
        // Objetivo: O Error sai na subida, sem abrir conexão e sem derrubar a API.
        var cacheMock = new Mock<ICacheService>();
        var loggerMock = new Mock<IAppLogger>();
        var sut = CreateSut(string.Empty, TlsConnection, cacheMock, loggerMock);

        await sut.StartAsync(CancellationToken.None);

        using (Assert.EnterMultipleScope())
        {
            loggerMock.Verify(l => l.LogError(It.IsAny<string>(), It.IsAny<object[]>()), Times.Once);
            cacheMock.VerifyNoOtherCalls();
        }
    }

    [Test]
    public async Task StartAsync_WhenRedisConnectionIsMissing_ShouldLogWarningAndNotConnect()
    {
        // Cenário: RN-17 — Subida sem connection string do Redis.
        // Objetivo: O Warning sai na subida e não há aquecimento.
        var cacheMock = new Mock<ICacheService>();
        var loggerMock = new Mock<IAppLogger>();
        var sut = CreateSut(CreateKey(), string.Empty, cacheMock, loggerMock);

        await sut.StartAsync(CancellationToken.None);

        using (Assert.EnterMultipleScope())
        {
            loggerMock.Verify(l => l.LogWarning(It.IsAny<string>(), It.IsAny<object[]>()), Times.Once);
            cacheMock.VerifyNoOtherCalls();
        }
    }

    [Test]
    public async Task StartAsync_WhenWarmUpIsSlow_ShouldNotBlockStartup()
    {
        // Cenário: A primeira conexão com o Redis é síncrona e demorada.
        // Objetivo: StartAsync conclui sem esperar o aquecimento.
        using var release = new ManualResetEventSlim();
        var cacheMock = new Mock<ICacheService>();
        cacheMock
            .Setup(c => c.ExistsAsync(It.IsAny<string>(), ECacheProvider.Redis))
            .Returns(() =>
            {
                release.Wait(TimeSpan.FromSeconds(10));
                return Task.FromResult(false);
            });
        var sut = CreateSut(CreateKey(), TlsConnection, cacheMock, new Mock<IAppLogger>());

        var start = sut.StartAsync(CancellationToken.None);
        var completedImmediately = start.IsCompletedSuccessfully;
        release.Set();
        await start;

        completedImmediately.Should().BeTrue();
    }

    [Test]
    public async Task StartAsync_WhenWarmUpFails_ShouldLogOnlyExceptionType()
    {
        // Cenário: Redis inacessível na subida.
        // Objetivo: Não derrubar a subida e registrar só o tipo da exceção.
        var logged = new TaskCompletionSource();
        var cacheMock = new Mock<ICacheService>();
        cacheMock
            .Setup(c => c.ExistsAsync(It.IsAny<string>(), ECacheProvider.Redis))
            .ThrowsAsync(new TimeoutException("warmup-secret"));
        var loggerMock = new Mock<IAppLogger>();
        loggerMock
            .Setup(l => l.LogError(It.IsAny<string>(), It.IsAny<object[]>()))
            .Callback(() => logged.TrySetResult());
        var sut = CreateSut(CreateKey(), TlsConnection, cacheMock, loggerMock);

        await sut.StartAsync(CancellationToken.None);
        await logged.Task.WaitAsync(TimeSpan.FromSeconds(10));

        var loggedText = loggerMock.FlattenInvocations();
        using (Assert.EnterMultipleScope())
        {
            loggedText.Should().Contain($"Startup,L2,{nameof(TimeoutException)}");
            loggedText.Should().NotContain("warmup-secret");
        }
    }

    [Test]
    public async Task StartAsync_WhenResolverThrows_ShouldNotFailStartup()
    {
        // Cenário: Configuração que não se consegue ler.
        // Objetivo: Registrar o tipo da exceção sem derrubar a subida.
        var resolverMock = new Mock<ISharedChecklistMultiTierCacheConfigurationResolver>();
        resolverMock.Setup(r => r.Resolve()).Throws(new InvalidOperationException("config-secret"));
        var loggerMock = new Mock<IAppLogger>();
        using var provider = new ServiceCollection().BuildServiceProvider();
        var sut = new SharedChecklistCacheStartupCheck(
            resolverMock.Object,
            provider.GetRequiredService<IServiceScopeFactory>(),
            loggerMock.Object,
            Mock.Of<IMultiTierCacheProfileResolver>());

        await sut.StartAsync(CancellationToken.None);

        var loggedText = loggerMock.FlattenInvocations();
        using (Assert.EnterMultipleScope())
        {
            loggedText.Should().Contain($"Startup,L1+L2,{nameof(InvalidOperationException)}");
            loggedText.Should().NotContain("config-secret");
        }
    }

    [Test]
    public async Task StartAsync_WhenCacheServiceCannotBeResolved_ShouldResolveOnlyInBackgroundAndLogError()
    {
        // Cenário: Criar o ICacheService abre a conexão e falha.
        // Objetivo: A construção e a subida não falham; a resolução acontece no aquecimento e gera Error.
        var logged = new TaskCompletionSource();
        var loggerMock = new Mock<IAppLogger>();
        loggerMock
            .Setup(l => l.LogError(It.IsAny<string>(), It.IsAny<object[]>()))
            .Callback(() => logged.TrySetResult());
        var services = new ServiceCollection();
        services.AddSingleton<ICacheService>(_ => throw new TimeoutException("connect-secret"));
        using var provider = services.BuildServiceProvider();
        var sut = CreateSut(CreateKey(), TlsConnection, provider, loggerMock);

        await sut.StartAsync(CancellationToken.None);
        await logged.Task.WaitAsync(TimeSpan.FromSeconds(10));

        var loggedText = loggerMock.FlattenInvocations();
        using (Assert.EnterMultipleScope())
        {
            loggedText.Should().Contain(nameof(TimeoutException));
            loggedText.Should().NotContain("connect-secret");
        }
    }

    [TestCase(true, 1)]
    [TestCase(false, 0)]
    public async Task StartAsync_WhenAuthProfileHasNoKey_ShouldLogErrorOnlyWhenProfileIsEnabled(bool enabled, int errors)
    {
        // Cenário: Perfil AuthIdentityLookup sem chave de proteção, ligado ou desligado.
        // Objetivo: Error só com o perfil ligado, sem derrubar a subida.
        var loggerMock = new Mock<IAppLogger>();
        var options = new MultiTierCacheOptions();
        options.Profiles[MultiTierCacheProfileNames.AuthIdentityLookup] = new MultiTierCacheProfileOverrideOptions { Enabled = enabled };
        using var provider = new ServiceCollection().BuildServiceProvider();
        var sut = new SharedChecklistCacheStartupCheck(
            Mock.Of<ISharedChecklistMultiTierCacheConfigurationResolver>(r => r.Resolve() == DisabledSharing()),
            provider.GetRequiredService<IServiceScopeFactory>(),
            loggerMock.Object,
            MultiTierCacheProfileResolver.CreateStatic(options, logger: loggerMock.Object));

        await sut.StartAsync(CancellationToken.None);

        loggerMock.Verify(l => l.LogError(It.IsAny<string>(), It.IsAny<object[]>()), Times.Exactly(errors));
    }

    private static ResolvedSharedChecklistMultiTierCacheConfig DisabledSharing() =>
        SharedChecklistMultiTierCacheConfigurationResolver.CreateStatic(
            new ChecklistSharingMultiTierCacheOptions { Enabled = false },
            new CacheConfigurationDto(),
            Mock.Of<IAppLogger>()).Resolve();

    private static string CreateKey() => Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));

    private static SharedChecklistCacheStartupCheck CreateSut(
        string key,
        string connectionString,
        Mock<ICacheService> cacheMock,
        Mock<IAppLogger> loggerMock) =>
        CreateSut(
            key,
            connectionString,
            new ServiceCollection().AddSingleton(cacheMock.Object).BuildServiceProvider(),
            loggerMock);

    private static SharedChecklistCacheStartupCheck CreateSut(
        string key,
        string connectionString,
        IServiceProvider provider,
        Mock<IAppLogger> loggerMock) =>
        new(
            SharedChecklistMultiTierCacheConfigurationResolver.CreateStatic(
                new ChecklistSharingMultiTierCacheOptions
                {
                    Protection = new SharedChecklistCacheProtectionOptions { CryptographyKey = key },
                    L2Distributed = new SharedChecklistL2DistributedTierOptions { Enabled = true }
                },
                new CacheConfigurationDto
                {
                    ProviderOptions = new CacheProviderOptions { Redis = new RedisOptions { ConnectionString = connectionString } }
                },
                loggerMock.Object),
            provider.GetRequiredService<IServiceScopeFactory>(),
            loggerMock.Object,
            Mock.Of<IMultiTierCacheProfileResolver>());
}
