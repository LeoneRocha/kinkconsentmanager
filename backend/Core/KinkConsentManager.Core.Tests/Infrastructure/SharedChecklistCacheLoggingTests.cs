using System.Security.Cryptography;
using System.Text;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Infrastructure.Caching;
using KinkConsentManager.Core.Service.API.DI;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Moq;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Compression;
using SmartCoreHub.Core.SDK.Domain.Security.Cryptography;
using SmartCoreHub.Core.SDK.Infrastructure.Caching.Common;
using SmartCoreHub.Core.SDK.Infrastructure.DependencyInjection;
using SmartCoreHub.Core.SDK.Service.Compression.DI;

namespace KinkConsentManager.Core.Tests.Infrastructure;

[TestFixture]
public sealed class SharedChecklistCacheLoggingTests
{
    [Test]
    public async Task TryGetAsync_WhenL1PayloadIsUnreadable_ShouldRemoveEntryLogErrorWithoutToken()
    {
        // Cenário: BE-T19 (L1) / RN-25 / RN-27 — Valor corrompido/sem envelope no L1.
        // Objetivo: Tratar como miss, remover do L1 e logar Error com Result=Unreadable e EntryId de 8 chars, sem token.
        var cacheService = new TestCacheService();
        var loggerMock = new Mock<IAppLogger>();
        var transform = CreateTransformServiceReal(out var keyBase64);
        var sut = CreateSut(cacheService, keyBase64, loggerMock.Object, transform);

        var token = Guid.NewGuid();
        var key = ComputeV3Key(token);
        var expectedEntryId = Convert.ToHexStringLower(SHA256.HashData(token.ToByteArray()))[..8];
        await cacheService.SetAsync(
            key,
            new ProtectedCacheEntry(Encoding.UTF8.GetBytes("invalid-no-magic")),
            null,
            ECacheProvider.Memory);

        var result = await sut.TryGetAsync(token);

        var loggedText = loggerMock.FlattenInvocations();
        using (Assert.EnterMultipleScope())
        {
            result.Should().BeNull();
            (await cacheService.ExistsAsync(key, ECacheProvider.Memory)).Should().BeFalse();
            loggerMock.Verify(l => l.LogError(It.IsAny<string>(), It.IsAny<object[]>()), Times.Once);
            loggedText.Should().Contain("Unreadable");
            loggedText.Should().Contain(expectedEntryId);
            loggedText.Should().NotContain(token.ToString("N"));
            loggedText.Should().NotContain(keyBase64);
        }
    }

    [Test]
    public async Task FullLifecycle_ShouldLogStructuredInfoEventsWithEntryIdAndNeverLeakSecrets()
    {
        // Cenário: BE-T25 / RN-27 — Sequência Miss → Set → Hit L1 → Hit L2/Promote → Remove.
        // Objetivo: Emitir eventos Information estruturados com Operation/Level/Result/EntryId sem expor token, chave ou payload.
        var cacheService = new TestCacheService();
        var loggerMock = new Mock<IAppLogger>();
        var transform = CreateTransformServiceReal(out var keyBase64);
        var sut = CreateSut(cacheService, keyBase64, loggerMock.Object, transform);

        var token = Guid.NewGuid();
        var key = ComputeV3Key(token);
        var expectedEntryId = Convert.ToHexStringLower(SHA256.HashData(token.ToByteArray()))[..8];
        var entity = CreateSampleEntity(token, "\"KCM1:secret-checklist-payload\"");

        // Miss L1 + Miss L2
        (await sut.TryGetAsync(token)).Should().BeNull();
        // Set L1 + Set L2
        await sut.SetAsync(entity, token);
        // Hit L1
        (await sut.TryGetAsync(token)).Should().NotBeNull();
        // Remove L1 para forçar Hit L2 + Promote L1
        await cacheService.RemoveAsync(key, ECacheProvider.Memory);
        (await sut.TryGetAsync(token)).Should().NotBeNull();
        // Remove L1 + Remove L2
        await sut.InvalidateAsync(token);

        var loggedText = loggerMock.FlattenInvocations();
        using (Assert.EnterMultipleScope())
        {
            loggedText.Should().Contain("Miss");
            loggedText.Should().Contain("Set");
            loggedText.Should().Contain("Hit");
            loggedText.Should().Contain("Promote");
            loggedText.Should().Contain("Remove");
            loggedText.Should().Contain(expectedEntryId);
            loggedText.Should().NotContain(token.ToString("N"));
            loggedText.Should().NotContain(keyBase64);
            loggedText.Should().NotContain("secret-checklist-payload");
        }
    }

    private static SharedChecklistCacheService CreateSut(
        TestCacheService cacheService,
        string keyBase64,
        IAppLogger logger,
        ICachePayloadTransformService transform) =>
        new(
            cacheService,
            SharedChecklistMultiTierCacheConfigurationResolver.CreateStatic(
                new ChecklistSharingMultiTierCacheOptions
                {
                    Enabled = true,
                    Protection = new SharedChecklistCacheProtectionOptions
                    {
                        Compression = ECompressionType.Zstd,
                        MinBytesToCompress = 1024,
                        CryptographyType = ECryptoServiceType.AesGcm,
                        CryptographyKey = keyBase64
                    },
                    L1Memory = new SharedChecklistL1MemoryTierOptions { Enabled = true, ExpirationSeconds = 300 },
                    L2Distributed = new SharedChecklistL2DistributedTierOptions
                    {
                        Enabled = true,
                        Provider = "Redis",
                        ExpirationSeconds = 3600,
                        ReadTimeoutMilliseconds = 300,
                        WriteTimeoutMilliseconds = 1000,
                        CircuitBreakerFailureThreshold = 3,
                        CircuitBreakerBreakDurationSeconds = 30
                    }
                },
                logger: logger),
            new SharedChecklistCacheResiliencePolicyRegistry(),
            logger,
            transform);

    private static ICachePayloadTransformService CreateTransformServiceReal(out string keyBase64)
    {
        keyBase64 = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { ["Compression:Algorithm"] = "Zstd" })
            .Build();
        var services = new ServiceCollection();
        services.AddSingleton<IConfiguration>(configuration);
        services.AddCompressionServices();
        services.AddApplicationCompression(configuration);
        using var sp = services.BuildServiceProvider();
        var compression = sp.GetRequiredService<ICompressionService>();
        var crypto = new CryptoService(configuration, new CryptoAdapterFactory());
        return new CachePayloadTransformService(compression, crypto);
    }

    private static string ComputeV3Key(Guid token) =>
        $"share:v3:{Convert.ToHexStringLower(SHA256.HashData(token.ToByteArray()))}";

    private static UserKinkCheclist CreateSampleEntity(Guid token, string answersProtected)
    {
        var entity = new UserKinkCheclist
        {
            Id = 10,
            UserKinkId = 42,
            SchemaVersion = "3.0",
            Language = "pt-BR",
            AnswersJsonProtected = answersProtected,
            ClientUpdatedAtUtc = DateTime.UtcNow,
            Version = 1,
            Status = ChecklistCompletionStatusType.Completed,
            CompletedAtUtc = DateTime.UtcNow,
            IsActive = true,
            UserKink = new UserKink { Id = 42, PayloadId = Guid.NewGuid(), IsActive = true, PasswordHash = "hash" }
        };
        entity.Shares.Add(new UserKinkChecklistShare
        {
            UserKinkCheclistId = entity.Id,
            UserKinkId = entity.UserKinkId,
            ShareToken = token,
            IsActive = true
        });
        return entity;
    }
}
