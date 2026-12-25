using System.Security.Cryptography;
using KinkConsentManager.Core.Infrastructure.Caching;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Options;
using Moq;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;

namespace KinkConsentManager.Core.Tests.Infrastructure;

[TestFixture]
public sealed class SharedChecklistMultiTierCacheConfigurationResolverTests
{
    [Test]
    public void Resolve_WhenMultiTierSectionPresent_ShouldPreferMultiTierOverLegacy()
    {
        // Cenário: Seção ChecklistSharing:MultiTierCache presente junto com ChecklistSharing:Cache.
        // Objetivo: MultiTierCache prevalece sobre as opções legadas.
        var key = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ChecklistSharing:MultiTierCache:Enabled"] = "true"
            })
            .Build();
        var multiTier = new ChecklistSharingMultiTierCacheOptions
        {
            Enabled = true,
            Protection = new SharedChecklistCacheProtectionOptions { CryptographyType = ECryptoServiceType.AesGcm, CryptographyKey = key },
            L1Memory = new SharedChecklistL1MemoryTierOptions { Enabled = true, ExpirationSeconds = 300 },
            L2Distributed = new SharedChecklistL2DistributedTierOptions
            {
                Enabled = true,
                Provider = "Redis",
                ExpirationSeconds = 3600
            }
        };
        var sut = CreateResolver(multiTier, config, new ChecklistSharingCacheOptions { Enabled = true, ExpirationMinutes = 1 });

        var resolved = sut.Resolve();

        using (Assert.EnterMultipleScope())
        {
            resolved.Enabled.Should().BeTrue();
            resolved.IsLegacyMode.Should().BeFalse();
            resolved.L1.IsEffective.Should().BeTrue();
            resolved.L1.ExpirationSeconds.Should().Be(300);
            resolved.L2.IsEffective.Should().BeTrue();
            resolved.L2.ExpirationSeconds.Should().Be(3600);
        }
    }

    [Test]
    public void Resolve_WhenMultiTierSectionMissing_ShouldFallbackToLegacyMemoryOnly()
    {
        // Cenário: Apenas ChecklistSharing:Cache configurada.
        // Objetivo: Fallback para modo legado (L1 Memory puro, sem L2 nem proteção).
        var config = new ConfigurationBuilder().Build();
        var sut = CreateResolver(
            new ChecklistSharingMultiTierCacheOptions(),
            config,
            new ChecklistSharingCacheOptions { Enabled = true, ExpirationMinutes = 5 });

        var resolved = sut.Resolve();

        using (Assert.EnterMultipleScope())
        {
            resolved.Enabled.Should().BeTrue();
            resolved.IsLegacyMode.Should().BeTrue();
            resolved.L1.IsEffective.Should().BeTrue();
            resolved.L1.ExpirationSeconds.Should().Be(300);
            resolved.L2.IsEffective.Should().BeFalse();
            resolved.Protection.Enabled.Should().BeFalse();
        }
    }

    [TestCase("")]
    [TestCase("not-base64!!!")]
    [TestCase("c2hvcnQ=")] // 5 bytes
    public void Resolve_WhenProtectionKeyMissingOrInvalid_ShouldDisableBothTiersAndLogError(string rawKey)
    {
        // Cenário: BE-T15 / RN-17 / RN-22 — Chave ausente, inválida ou com tamanho diferente de 32 bytes.
        // Objetivo: Desabilitar L1 e L2 (fail-closed) e registrar erro no log sem derrubar a API.
        var loggerMock = new Mock<IAppLogger>();
        var sut = CreateResolver(
            new ChecklistSharingMultiTierCacheOptions
            {
                Enabled = true,
                Protection = new SharedChecklistCacheProtectionOptions
                {
                    Compression = ECompressionType.Zstd,
                    CryptographyType = ECryptoServiceType.AesGcm,
                    CryptographyKey = rawKey
                },
                L1Memory = new SharedChecklistL1MemoryTierOptions { Enabled = true, ExpirationSeconds = 300 },
                L2Distributed = new SharedChecklistL2DistributedTierOptions { Enabled = true, Provider = "Redis", ExpirationSeconds = 3600 }
            },
            logger: loggerMock.Object);

        var resolved = sut.Resolve();

        using (Assert.EnterMultipleScope())
        {
            resolved.Enabled.Should().BeFalse();
            resolved.L1.IsEffective.Should().BeFalse();
            resolved.L2.IsEffective.Should().BeFalse();
            loggerMock.Verify(l => l.LogError(It.IsAny<string>(), It.IsAny<object[]>()), Times.Once);
        }
    }

    [Test]
    public void Resolve_WhenRedisConnectionStringEmpty_ShouldDisableL2WithWarningAndKeepL1()
    {
        // Cenário: BE-T15 — Chave válida, mas ConnectionString do Redis vazia.
        // Objetivo: L2 desligado com warning na subida; L1 continua ativo.
        var key = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
        var loggerMock = new Mock<IAppLogger>();
        var sut = CreateResolver(
            new ChecklistSharingMultiTierCacheOptions
            {
                Enabled = true,
                Protection = new SharedChecklistCacheProtectionOptions { CryptographyType = ECryptoServiceType.AesGcm, CryptographyKey = key },
                L1Memory = new SharedChecklistL1MemoryTierOptions { Enabled = true, ExpirationSeconds = 300 },
                L2Distributed = new SharedChecklistL2DistributedTierOptions { Enabled = true, Provider = "Redis", ExpirationSeconds = 3600 }
            },
            cacheConfig: new CacheConfigurationDto
            {
                ProviderOptions = new CacheProviderOptions { Redis = new RedisOptions { ConnectionString = "" } }
            },
            logger: loggerMock.Object);

        var resolved = sut.Resolve();

        using (Assert.EnterMultipleScope())
        {
            resolved.L1.IsEffective.Should().BeTrue();
            resolved.L2.IsEffective.Should().BeFalse();
            loggerMock.Verify(l => l.LogWarning(It.IsAny<string>(), It.IsAny<object[]>()), Times.Once);
        }
    }

    [Test]
    public void Resolve_WhenRedisConnectionStringWithoutTls_ShouldDisableL2WithError()
    {
        // Cenário: RN-17 — ConnectionString sem TLS (localhost:6379).
        // Objetivo: Recusar L2 inseguro com erro no log, mantendo L1 ativo.
        var key = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
        var loggerMock = new Mock<IAppLogger>();
        var sut = CreateResolver(
            new ChecklistSharingMultiTierCacheOptions
            {
                Enabled = true,
                Protection = new SharedChecklistCacheProtectionOptions { CryptographyType = ECryptoServiceType.AesGcm, CryptographyKey = key },
                L1Memory = new SharedChecklistL1MemoryTierOptions { Enabled = true, ExpirationSeconds = 300 },
                L2Distributed = new SharedChecklistL2DistributedTierOptions { Enabled = true, Provider = "Redis", ExpirationSeconds = 3600 }
            },
            cacheConfig: new CacheConfigurationDto
            {
                ProviderOptions = new CacheProviderOptions { Redis = new RedisOptions { ConnectionString = "localhost:6379" } }
            },
            logger: loggerMock.Object);

        var resolved = sut.Resolve();

        using (Assert.EnterMultipleScope())
        {
            resolved.L1.IsEffective.Should().BeTrue();
            resolved.L2.IsEffective.Should().BeFalse();
            loggerMock.Verify(l => l.LogError(It.IsAny<string>(), It.IsAny<object[]>()), Times.Once);
        }
    }

    [TestCase("rediss://default:fake@example.upstash.io:6379")]
    [TestCase("example.redis.cache.windows.net:6380,password=fake,ssl=True,abortConnect=False")]
    public void Resolve_WhenRedisConnectionStringHasTls_ShouldEnableL2(string connectionString)
    {
        // Cenário: RN-17 — Connection string Redis com TLS (Upstash rediss:// ou Azure ssl=True).
        // Objetivo: Habilitar L2 com provedor Redis.
        var key = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
        var sut = CreateResolver(
            new ChecklistSharingMultiTierCacheOptions
            {
                Enabled = true,
                Protection = new SharedChecklistCacheProtectionOptions { CryptographyType = ECryptoServiceType.AesGcm, CryptographyKey = key },
                L1Memory = new SharedChecklistL1MemoryTierOptions { Enabled = true, ExpirationSeconds = 300 },
                L2Distributed = new SharedChecklistL2DistributedTierOptions { Enabled = true, Provider = "Redis", ExpirationSeconds = 3600 }
            },
            cacheConfig: new CacheConfigurationDto
            {
                ProviderOptions = new CacheProviderOptions { Redis = new RedisOptions { ConnectionString = connectionString } }
            });

        var resolved = sut.Resolve();

        using (Assert.EnterMultipleScope())
        {
            resolved.L1.IsEffective.Should().BeTrue();
            resolved.L2.IsEffective.Should().BeTrue();
            resolved.L2.Provider.Should().Be(ECacheProvider.Redis);
        }
    }

    [Test]
    public void Resolve_WhenL2ProviderNotRedis_ShouldDisableL2WithError()
    {
        // Cenário: Provider diferente de Redis (ex.: CustomDistributed ou MongoDb).
        // Objetivo: Desabilitar L2 e registrar erro no log.
        var key = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
        var loggerMock = new Mock<IAppLogger>();
        var sut = CreateResolver(
            new ChecklistSharingMultiTierCacheOptions
            {
                Enabled = true,
                Protection = new SharedChecklistCacheProtectionOptions { CryptographyType = ECryptoServiceType.AesGcm, CryptographyKey = key },
                L2Distributed = new SharedChecklistL2DistributedTierOptions { Enabled = true, Provider = "CustomDistributed", ExpirationSeconds = 3600 }
            },
            logger: loggerMock.Object);

        var resolved = sut.Resolve();

        using (Assert.EnterMultipleScope())
        {
            resolved.L2.IsEffective.Should().BeFalse();
            loggerMock.Verify(l => l.LogError(It.IsAny<string>(), It.IsAny<object[]>()), Times.Once);
        }
    }

    [Test]
    public void Resolve_WhenGlobalCacheConfigDisabled_ShouldDisableBothTiers()
    {
        // Cenário: CacheConfig:Enabled = false definido no JSON ou por variável de ambiente.
        // Objetivo: Desligar L1 e L2 efetivamente mesmo com MultiTierCache.Enabled = true.
        var key = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
        var sut = CreateResolver(
            new ChecklistSharingMultiTierCacheOptions
            {
                Enabled = true,
                Protection = new SharedChecklistCacheProtectionOptions { CryptographyType = ECryptoServiceType.AesGcm, CryptographyKey = key },
                L1Memory = new SharedChecklistL1MemoryTierOptions { Enabled = true, ExpirationSeconds = 300 },
                L2Distributed = new SharedChecklistL2DistributedTierOptions { Enabled = true, Provider = "Redis", ExpirationSeconds = 3600 }
            },
            cacheConfig: new CacheConfigurationDto
            {
                Enabled = false,
                ProviderOptions = new CacheProviderOptions
                {
                    Redis = new RedisOptions { ConnectionString = "rediss://default:fake@example.upstash.io:6379" }
                }
            });

        var resolved = sut.Resolve();

        using (Assert.EnterMultipleScope())
        {
            resolved.Enabled.Should().BeFalse();
            resolved.L1.IsEffective.Should().BeFalse();
            resolved.L2.IsEffective.Should().BeFalse();
        }
    }

    [TestCase(true)]
    [TestCase(false)]
    public void Resolve_WhenLegacyCacheDisabled_ShouldDisableEveryTierAndLogOnce(bool hasMultiTierSection)
    {
        // Cenário: D7 — ChecklistSharing:Cache:Enabled=false, com e sem a seção MultiTierCache.
        // Objetivo: Interruptor geral desliga L1 e L2 e registra o desligamento uma única vez.
        var settings = new Dictionary<string, string?>();
        if (hasMultiTierSection)
        {
            settings["ChecklistSharing:MultiTierCache:Enabled"] = "true";
        }

        var loggerMock = new Mock<IAppLogger>();
        var sut = CreateResolver(
            CreateValidOptions(),
            new ConfigurationBuilder().AddInMemoryCollection(settings).Build(),
            new ChecklistSharingCacheOptions { Enabled = false },
            logger: loggerMock.Object);

        var resolved = sut.Resolve();
        _ = sut.Resolve();

        using (Assert.EnterMultipleScope())
        {
            resolved.Enabled.Should().BeFalse();
            resolved.IsAnyTierEffective.Should().BeFalse();
            loggerMock.Verify(l => l.LogInfo(It.IsAny<string>(), It.IsAny<object[]>()), Times.Once);
            loggerMock.FlattenInvocations().Should().Contain("Disabled by configuration");
        }
    }

    [Test]
    public void Resolve_WhenLegacyCacheSectionIsAbsent_ShouldKeepMultiTierEnabled()
    {
        // Cenário: D7 — seção ChecklistSharing:Cache ausente (opções com valores padrão).
        // Objetivo: A ausência da seção não desliga o cache.
        var sut = CreateResolver(
            CreateValidOptions(),
            new ConfigurationBuilder()
                .AddInMemoryCollection(new Dictionary<string, string?> { ["ChecklistSharing:MultiTierCache:Enabled"] = "true" })
                .Build(),
            new ChecklistSharingCacheOptions());

        var resolved = sut.Resolve();

        resolved.IsAnyTierEffective.Should().BeTrue();
    }

    [TestCase("redis://default:fake@example.upstash.io:6379?ssl=true")]
    [TestCase("redis://default:fake@example.upstash.io:6379")]
    [TestCase("example.invalid:6379,password=ssl=true")]
    [TestCase("example.invalid:6380,ssl=False")]
    [TestCase("example.invalid:6380,ssl=True,connectTimeout=abc")]
    public void Resolve_WhenConnectionStringDoesNotReallyEnableTls_ShouldDisableL2WithoutLoggingIt(string connectionString)
    {
        // Cenário: RN-17 — URI redis:// (o SDK ignora ?ssl=true), falso ssl=true ou string que não se lê.
        // Objetivo: Recusar o L2 com Error, sem registrar a connection string.
        var loggerMock = new Mock<IAppLogger>();
        var sut = CreateResolver(CreateValidOptions(), cacheConfig: CreateRedisConfig(connectionString), logger: loggerMock.Object);

        var resolved = sut.Resolve();

        using (Assert.EnterMultipleScope())
        {
            resolved.L1.IsEffective.Should().BeTrue();
            resolved.L2.IsEffective.Should().BeFalse();
            loggerMock.Verify(l => l.LogError(It.IsAny<string>(), It.IsAny<object[]>()), Times.Once);
            loggerMock.FlattenInvocations().Should().NotContain("example.");
        }
    }

    [TestCase("rediss://default:fake@other.invalid:6379", "rediss")]
    [TestCase("", "redis")]
    public void Resolve_WhenCustomDistributedWouldOverrideRedis_ShouldDisableL2WithError(string customConnection, string sslScheme)
    {
        // Cenário: O SDK prioriza CustomDistributed:ConnectionString e usa o SslScheme dele para o TLS.
        // Objetivo: Desligar o L2 com Error, sem expor valores.
        var cacheConfig = CreateRedisConfig("rediss://default:fake@example.upstash.io:6379");
        cacheConfig.ProviderOptions.CustomDistributed = new CustomDistributedOptions
        {
            ConnectionString = customConnection,
            SslScheme = sslScheme
        };
        var loggerMock = new Mock<IAppLogger>();
        var sut = CreateResolver(CreateValidOptions(), cacheConfig: cacheConfig, logger: loggerMock.Object);

        var resolved = sut.Resolve();

        using (Assert.EnterMultipleScope())
        {
            resolved.L1.IsEffective.Should().BeTrue();
            resolved.L2.IsEffective.Should().BeFalse();
            loggerMock.Verify(l => l.LogError(It.IsAny<string>(), It.IsAny<object[]>()), Times.Once);
            loggerMock.FlattenInvocations().Should().NotContain("other.invalid");
        }
    }

    [TestCase("", "redis", new[] { "redis", "rediss" }, false)]
    [TestCase("  ", "redis", new[] { "redis", "rediss" }, false)]
    [TestCase(" rediss", "rediss", new[] { "redis", "rediss" }, false)]
    [TestCase("rediss", "rediss", new[] { "redis" }, false)]
    [TestCase("", "", new[] { "redis", "rediss" }, true)]
    [TestCase("", "REDISS", new string[0], true)]
    [TestCase("rediss", "rediss", new[] { "redis", "rediss" }, true)]
    public void Resolve_WithCustomDistributedSchemes_ShouldFollowSdkPrecedence(
        string sslScheme,
        string scheme,
        string[] supportedSchemes,
        bool expectedL2)
    {
        // Cenário: Esquema efetivo do SDK (SslScheme, senão Scheme, senão rediss) e SupportedSchemes; o último caso é o padrão do appsettings.json.
        // Objetivo: L2 ligado apenas quando o SDK usaria TLS e reconheceria a URI rediss://.
        var cacheConfig = CreateRedisConfig("rediss://default:fake@example.upstash.io:6379");
        cacheConfig.ProviderOptions.CustomDistributed = new CustomDistributedOptions
        {
            SslScheme = sslScheme,
            Scheme = scheme,
            SupportedSchemes = supportedSchemes
        };
        var loggerMock = new Mock<IAppLogger>();
        var sut = CreateResolver(CreateValidOptions(), cacheConfig: cacheConfig, logger: loggerMock.Object);

        var resolved = sut.Resolve();

        using (Assert.EnterMultipleScope())
        {
            resolved.L2.IsEffective.Should().Be(expectedL2);
            loggerMock.Verify(
                l => l.LogError(It.IsAny<string>(), It.IsAny<object[]>()),
                expectedL2 ? Times.Never() : Times.Once());
        }
    }

    [TestCase(ECryptoServiceType.None, ECompressionType.Zstd)]
    [TestCase(ECryptoServiceType.Aes, ECompressionType.Zstd)]
    [TestCase(ECryptoServiceType.Rsa, ECompressionType.Zstd)]
    [TestCase(ECryptoServiceType.Base64, ECompressionType.Zstd)]
    [TestCase(ECryptoServiceType.None, ECompressionType.None)]
    [TestCase(ECryptoServiceType.AesGcm, ECompressionType.Brotli)]
    [TestCase(ECryptoServiceType.AesGcm, ECompressionType.GZip)]
    public void Resolve_WhenCipherOrCompressionNotAccepted_ShouldDisableBothTiersAndLogErrorOnce(
        ECryptoServiceType cryptographyType,
        ECompressionType compression)
    {
        // Cenário: RN-22 — Cifra diferente de AesGcm ou compressão diferente de Zstd/None.
        // Objetivo: Desligar L1 e L2 (fail-closed) com um único Error.
        var options = CreateValidOptions();
        options.Protection.CryptographyType = cryptographyType;
        options.Protection.Compression = compression;
        var loggerMock = new Mock<IAppLogger>();
        var sut = CreateResolver(options, logger: loggerMock.Object);

        var resolved = sut.Resolve();
        _ = sut.Resolve();

        using (Assert.EnterMultipleScope())
        {
            resolved.Enabled.Should().BeFalse();
            resolved.IsAnyTierEffective.Should().BeFalse();
            loggerMock.Verify(l => l.LogError(It.IsAny<string>(), It.IsAny<object[]>()), Times.Once);
        }
    }

    [TestCase(true, false, "L1")]
    [TestCase(false, true, "L2")]
    public void Resolve_WhenOnlyOneTierIsActive_ShouldNotAnnounceBothInStartupLog(bool l1, bool l2, string expectedLevel)
    {
        // Cenário: Apenas um nível ativo.
        // Objetivo: O log de subida informa somente o nível ativo.
        var options = CreateValidOptions();
        options.L1Memory.Enabled = l1;
        options.L2Distributed.Enabled = l2;
        var loggerMock = new Mock<IAppLogger>();
        var sut = CreateResolver(options, logger: loggerMock.Object);

        _ = sut.Resolve();

        var loggedText = loggerMock.FlattenInvocations();
        using (Assert.EnterMultipleScope())
        {
            loggedText.Should().Contain($"Startup,{expectedLevel},Enabled");
            loggedText.Should().NotContain("L1+L2");
        }
    }

    private static ChecklistSharingMultiTierCacheOptions CreateValidOptions() =>
        new()
        {
            Enabled = true,
            Protection = new SharedChecklistCacheProtectionOptions
            {
                CryptographyType = ECryptoServiceType.AesGcm,
                CryptographyKey = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32))
            },
            L1Memory = new SharedChecklistL1MemoryTierOptions { Enabled = true, ExpirationSeconds = 300 },
            L2Distributed = new SharedChecklistL2DistributedTierOptions { Enabled = true, Provider = "Redis", ExpirationSeconds = 3600 }
        };

    private static CacheConfigurationDto CreateRedisConfig(string connectionString) =>
        new()
        {
            ProviderOptions = new CacheProviderOptions { Redis = new RedisOptions { ConnectionString = connectionString } }
        };

    private static SharedChecklistMultiTierCacheConfigurationResolver CreateResolver(
        ChecklistSharingMultiTierCacheOptions multiTier,
        IConfiguration? configuration = null,
        ChecklistSharingCacheOptions? legacyOptions = null,
        CacheConfigurationDto? cacheConfig = null,
        IAppLogger? logger = null)
    {
        var monitorMock = new Mock<IOptionsMonitor<ChecklistSharingMultiTierCacheOptions>>();
        monitorMock.Setup(m => m.CurrentValue).Returns(multiTier);

        return new SharedChecklistMultiTierCacheConfigurationResolver(
            monitorMock.Object,
            configuration,
            legacyOptions is null ? null : Options.Create(legacyOptions),
            cacheConfig is null ? null : Options.Create(cacheConfig),
            logger);
    }
}
