using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using KinkConsentManager.Core.Infrastructure.Caching;
using KinkConsentManager.Core.Infrastructure.Caching.MultiTier;
using KinkConsentManager.Core.Service.API.DI;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Moq;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Compression;
using SmartCoreHub.Core.SDK.Domain.Security.Cryptography;
using SmartCoreHub.Core.SDK.Infrastructure.Caching.Common;
using SmartCoreHub.Core.SDK.Service.Compression.DI;

namespace KinkConsentManager.Core.Tests.Infrastructure;

[TestFixture]
public sealed class ResilientMultiTierCacheServiceTests
{
    private TestCacheService _cacheService = null!;

    [SetUp]
    public void SetUp()
    {
        _cacheService = new TestCacheService();
    }

    [Test]
    public async Task SetAndTryGetAsync_WithTwoDistinctProfiles_ShouldIsolateNamespaceVersionAndTtl()
    {
        // Cenário: Dois perfis nomeados (Alpha e Beta) com namespaces, versões e TTLs distintos.
        // Objetivo: Confirmar isolamento completo de chaves e expiração independente em L1 e L2.
        var transform = CreateTransformServiceReal(out var keyBase64);
        var options = new MultiTierCacheOptions
        {
            Defaults = new MultiTierCacheProfileOptions
            {
                Enabled = true,
                Protection = new SharedChecklistCacheProtectionOptions
                {
                    Compression = ECompressionType.Zstd,
                    MinBytesToCompress = 16,
                    CryptographyType = ECryptoServiceType.AesGcm,
                    CryptographyKey = keyBase64
                },
                L1Memory = new SharedChecklistL1MemoryTierOptions { Enabled = true, ExpirationSeconds = 300 },
                L2Distributed = new SharedChecklistL2DistributedTierOptions { Enabled = true, Provider = "Redis", ExpirationSeconds = 3600 }
            },
            Profiles = new Dictionary<string, MultiTierCacheProfileOverrideOptions>(StringComparer.OrdinalIgnoreCase)
            {
                ["ProfileAlpha"] = new()
                {
                    KeyNamespace = "alpha",
                    KeyVersion = "v2",
                    L1Memory = new() { ExpirationSeconds = 30 },
                    L2Distributed = new() { ExpirationSeconds = 180 }
                },
                ["ProfileBeta"] = new()
                {
                    KeyNamespace = "beta",
                    KeyVersion = "v5",
                    L1Memory = new() { ExpirationSeconds = 120 },
                    L2Distributed = new() { ExpirationSeconds = 900 }
                }
            }
        };

        var resolver = MultiTierCacheProfileResolver.CreateStatic(options);
        var sut = new ResilientMultiTierCacheService(
            _cacheService,
            resolver,
            new MultiTierCacheResiliencePolicyRegistry(),
            payloadTransformService: transform);

        const string rawId = "user-lookup-123";
        var hash = Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(rawId)));

        await sut.SetAsync("ProfileAlpha", rawId, new SampleCachedPayload("alpha-secret"));
        await sut.SetAsync("ProfileBeta", rawId, new SampleCachedPayload("beta-secret"));

        var alphaResult = await sut.TryGetAsync<SampleCachedPayload>("ProfileAlpha", rawId);
        var betaResult = await sut.TryGetAsync<SampleCachedPayload>("ProfileBeta", rawId);

        var (alphaStoredFound, alphaStoredValue) = await _cacheService.TryGetAsync<ProtectedCacheEntry>($"alpha:v2:{hash}", ECacheProvider.Redis);

        using (Assert.EnterMultipleScope())
        {
            alphaResult?.Value.Should().Be("alpha-secret");
            betaResult?.Value.Should().Be("beta-secret");
            _cacheService.LastSetOptions.Keys.Should().Contain((ECacheProvider.Memory, $"alpha:v2:{hash}"));
            _cacheService.LastSetOptions.Keys.Should().Contain((ECacheProvider.Memory, $"beta:v5:{hash}"));
            _cacheService.LastSetOptions.Keys.Should().Contain((ECacheProvider.Redis, $"alpha:v2:{hash}"));
            _cacheService.LastSetOptions.Keys.Should().Contain((ECacheProvider.Redis, $"beta:v5:{hash}"));
            _cacheService.LastSetOptions[(ECacheProvider.Memory, $"alpha:v2:{hash}")]!.AbsoluteExpirationRelativeToNow.Should().Be(TimeSpan.FromSeconds(30));
            _cacheService.LastSetOptions[(ECacheProvider.Redis, $"alpha:v2:{hash}")]!.AbsoluteExpirationRelativeToNow.Should().Be(TimeSpan.FromSeconds(180));
            _cacheService.LastSetOptions[(ECacheProvider.Memory, $"beta:v5:{hash}")]!.AbsoluteExpirationRelativeToNow.Should().Be(TimeSpan.FromSeconds(120));
            _cacheService.LastSetOptions[(ECacheProvider.Redis, $"beta:v5:{hash}")]!.AbsoluteExpirationRelativeToNow.Should().Be(TimeSpan.FromSeconds(900));
            alphaStoredFound.Should().BeTrue();
            alphaStoredValue.Should().NotBeNull();
        }
    }

    [Test]
    public async Task TryGetAsync_WhenProfileABreaksCircuit_ShouldKeepProfileBHealthyOnL2()
    {
        // Cenário: D2 — Circuit breaker isolado por (profileName, provider).
        // Objetivo: 3 falhas consecutivas no ProfileA abrem o circuito apenas do ProfileA;
        //           ProfileB continua acessando o L2 normalmente.
        var transform = CreateTransformServiceReal(out var keyBase64);
        var options = new MultiTierCacheOptions
        {
            Defaults = new MultiTierCacheProfileOptions
            {
                Enabled = true,
                Protection = new SharedChecklistCacheProtectionOptions
                {
                    Compression = ECompressionType.Zstd,
                    CryptographyType = ECryptoServiceType.AesGcm,
                    CryptographyKey = keyBase64
                },
                L1Memory = new SharedChecklistL1MemoryTierOptions { Enabled = false },
                L2Distributed = new SharedChecklistL2DistributedTierOptions
                {
                    Enabled = true,
                    Provider = "Redis",
                    ExpirationSeconds = 180,
                    CircuitBreakerFailureThreshold = 3,
                    CircuitBreakerBreakDurationSeconds = 30
                }
            },
            Profiles = new Dictionary<string, MultiTierCacheProfileOverrideOptions>(StringComparer.OrdinalIgnoreCase)
            {
                ["ProfileA"] = new() { KeyNamespace = "profa", KeyVersion = "v1" },
                ["ProfileB"] = new() { KeyNamespace = "profb", KeyVersion = "v1" }
            }
        };

        var resolver = MultiTierCacheProfileResolver.CreateStatic(options);
        var sut = new ResilientMultiTierCacheService(
            _cacheService,
            resolver,
            new MultiTierCacheResiliencePolicyRegistry(),
            payloadTransformService: transform);

        await sut.SetAsync("ProfileB", "healthy-key", new SampleCachedPayload("ok-b"));

        var profileAGetCalls = 0;
        var profileBGetCalls = 0;
        _cacheService.Interceptor = (op, provider, key) =>
        {
            if (provider == ECacheProvider.Redis && op == "get")
            {
                if (key.StartsWith("profa:", StringComparison.Ordinal))
                {
                    profileAGetCalls++;
                    throw new InvalidOperationException("profile-a-down");
                }

                if (key.StartsWith("profb:", StringComparison.Ordinal))
                {
                    profileBGetCalls++;
                }
            }

            return Task.CompletedTask;
        };

        for (var i = 0; i < 4; i++)
        {
            (await sut.TryGetAsync<SampleCachedPayload>("ProfileA", "failing-key")).Should().BeNull();
        }

        var resultB = await sut.TryGetAsync<SampleCachedPayload>("ProfileB", "healthy-key");

        using (Assert.EnterMultipleScope())
        {
            profileAGetCalls.Should().Be(3); // circuito abriu após 3 falhas
            profileBGetCalls.Should().Be(1); // ProfileB não foi afetado
            resultB?.Value.Should().Be("ok-b");
        }
    }

    [Test]
    public async Task TryGetAsync_WhenL2ThrowsJsonException_ShouldRemoveKeyLogUnreadableAndNotBreakCircuit()
    {
        // Cenário: CA-19 / RN-19 — Valor não-JSON corrompido no L2.
        // Objetivo: 4 falhas de JsonException retornam null, removem a chave, logam Unreadable
        //           sem expor a mensagem da exceção e não abrem o circuit breaker.
        var transform = CreateTransformServiceReal(out var keyBase64);
        var loggerMock = new Mock<IAppLogger>();
        var options = new MultiTierCacheOptions
        {
            Defaults = new MultiTierCacheProfileOptions
            {
                Enabled = true,
                Protection = new SharedChecklistCacheProtectionOptions
                {
                    Compression = ECompressionType.Zstd,
                    CryptographyType = ECryptoServiceType.AesGcm,
                    CryptographyKey = keyBase64
                },
                L1Memory = new SharedChecklistL1MemoryTierOptions { Enabled = true, ExpirationSeconds = 30 },
                L2Distributed = new SharedChecklistL2DistributedTierOptions
                {
                    Enabled = true,
                    Provider = "Redis",
                    ExpirationSeconds = 180,
                    CircuitBreakerFailureThreshold = 3
                }
            }
        };

        var sut = new ResilientMultiTierCacheService(
            _cacheService,
            MultiTierCacheProfileResolver.CreateStatic(options, logger: loggerMock.Object),
            new MultiTierCacheResiliencePolicyRegistry(),
            loggerMock.Object,
            transform);

        var l2GetCalls = 0;
        var l2RemoveCalls = 0;
        _cacheService.Interceptor = (op, provider, _) =>
        {
            if (provider == ECacheProvider.Redis && op == "get")
            {
                l2GetCalls++;
                if (l2GetCalls <= 4)
                {
                    throw new JsonException("sensitive-json-error");
                }
            }

            if (provider == ECacheProvider.Redis && op == "remove")
            {
                l2RemoveCalls++;
            }

            return Task.CompletedTask;
        };

        for (var i = 0; i < 4; i++)
        {
            (await sut.TryGetAsync<SampleCachedPayload>("AuthIdentityLookup", "user-1")).Should().BeNull();
        }

        var fifthResult = await sut.TryGetAsync<SampleCachedPayload>("AuthIdentityLookup", "user-1");

        var errorLogValues = loggerMock.Invocations
            .Where(inv => inv.Method.Name == nameof(IAppLogger.LogError))
            .SelectMany(inv => inv.Arguments.OfType<object?[]>().SelectMany(x => x))
            .Select(a => a?.ToString() ?? string.Empty)
            .ToList();

        using (Assert.EnterMultipleScope())
        {
            fifthResult.Should().BeNull();
            l2GetCalls.Should().Be(5);
            l2RemoveCalls.Should().Be(4);
            errorLogValues.Should().Contain(v => v.Contains("Unreadable", StringComparison.Ordinal));
            errorLogValues.Should().NotContain(v => v.Contains("sensitive-json-error", StringComparison.Ordinal));
        }
    }

    [Test]
    public void Resolve_WhenKeyInvalidOrGlobalKillSwitchOff_ShouldDisableAllTiers()
    {
        // Cenário: RN-17 — Fail-closed sem chave Base64 de 32 bytes e kill switch CacheConfig:Enabled=false.
        // Objetivo: Desligar L1 e L2 nos dois cenários.
        var validKey = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
        var invalidKeyOptions = new MultiTierCacheOptions
        {
            Defaults = new MultiTierCacheProfileOptions
            {
                Enabled = true,
                Protection = new SharedChecklistCacheProtectionOptions
                {
                    CryptographyType = ECryptoServiceType.AesGcm,
                    CryptographyKey = "short-invalid-key"
                }
            }
        };
        var killSwitchOptions = new MultiTierCacheOptions
        {
            Defaults = new MultiTierCacheProfileOptions
            {
                Enabled = true,
                Protection = new SharedChecklistCacheProtectionOptions
                {
                    CryptographyType = ECryptoServiceType.AesGcm,
                    CryptographyKey = validKey
                }
            }
        };

        var invalidResolved = MultiTierCacheProfileResolver.CreateStatic(invalidKeyOptions).Resolve("CustomProfile");
        var killSwitchResolved = MultiTierCacheProfileResolver.CreateStatic(
            killSwitchOptions,
            cacheConfiguration: new CacheConfigurationDto { Enabled = false }).Resolve("CustomProfile");

        using (Assert.EnterMultipleScope())
        {
            invalidResolved.IsAnyTierEffective.Should().BeFalse();
            killSwitchResolved.IsAnyTierEffective.Should().BeFalse();
        }
    }

    [Test]
    public void Resolve_ForChecklistSharingWithoutOverride_ShouldFallbackToLegacyResolver()
    {
        // Cenário: D1 — Retrocompatibilidade com ChecklistSharing:MultiTierCache.
        // Objetivo: Sem override em MultiTierCache:Profiles:ChecklistSharing, o resolver centralizado
        //           delega ao ISharedChecklistMultiTierCacheConfigurationResolver preservando share:v3 e TTLs.
        var key = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
        var legacyChecklistResolver = SharedChecklistMultiTierCacheConfigurationResolver.CreateStatic(
            new ChecklistSharingMultiTierCacheOptions
            {
                Enabled = true,
                Protection = new SharedChecklistCacheProtectionOptions
                {
                    Compression = ECompressionType.Zstd,
                    CryptographyType = ECryptoServiceType.AesGcm,
                    CryptographyKey = key
                },
                L1Memory = new SharedChecklistL1MemoryTierOptions { Enabled = true, ExpirationSeconds = 240 },
                L2Distributed = new SharedChecklistL2DistributedTierOptions { Enabled = true, Provider = "Redis", ExpirationSeconds = 1800 }
            });

        var resolver = MultiTierCacheProfileResolver.CreateStatic(new MultiTierCacheOptions(), legacyChecklistResolver);
        var resolved = resolver.Resolve(MultiTierCacheProfileNames.ChecklistSharing);

        using (Assert.EnterMultipleScope())
        {
            resolved.IsAnyTierEffective.Should().BeTrue();
            resolved.KeyNamespace.Should().Be("share");
            resolved.KeyVersion.Should().Be("v3");
            resolved.L1.ExpirationSeconds.Should().Be(240);
            resolved.L2.ExpirationSeconds.Should().Be(1800);
        }
    }

    [Test]
    public void SharedChecklistResolver_WhenOnlyUnifiedProfilePresent_ShouldResolveDefaultsAndProfileOverrides()
    {
        // Cenário: appsettings.json unificado — apenas MultiTierCache:Defaults + MultiTierCache:Profiles:ChecklistSharing.
        // Objetivo: Resolver herda proteção/provedor de Defaults e aplica TTLs específicos de ChecklistSharing sem seção duplicada.
        var key = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["MultiTierCache:Defaults:Enabled"] = "true",
                ["MultiTierCache:Defaults:Protection:CryptographyKey"] = key,
                ["MultiTierCache:Profiles:ChecklistSharing:Enabled"] = "true",
                ["MultiTierCache:Profiles:ChecklistSharing:KeyNamespace"] = "share",
                ["MultiTierCache:Profiles:ChecklistSharing:KeyVersion"] = "v3",
                ["MultiTierCache:Profiles:ChecklistSharing:L1Memory:ExpirationSeconds"] = "120",
                ["MultiTierCache:Profiles:ChecklistSharing:L2Distributed:ExpirationSeconds"] = "900"
            })
            .Build();

        var legacyMonitorMock = new Mock<IOptionsMonitor<ChecklistSharingMultiTierCacheOptions>>();
        legacyMonitorMock.Setup(m => m.CurrentValue).Returns(new ChecklistSharingMultiTierCacheOptions());

        var unifiedOptions = new MultiTierCacheOptions
        {
            Defaults = new MultiTierCacheProfileOptions
            {
                Enabled = true,
                Protection = new SharedChecklistCacheProtectionOptions
                {
                    Compression = ECompressionType.Zstd,
                    CryptographyType = ECryptoServiceType.AesGcm,
                    CryptographyKey = key
                },
                L1Memory = new SharedChecklistL1MemoryTierOptions { Enabled = true, ExpirationSeconds = 300 },
                L2Distributed = new SharedChecklistL2DistributedTierOptions { Enabled = true, Provider = "Redis", ExpirationSeconds = 3600 }
            },
            Profiles = new Dictionary<string, MultiTierCacheProfileOverrideOptions>(StringComparer.OrdinalIgnoreCase)
            {
                [MultiTierCacheProfileNames.ChecklistSharing] = new()
                {
                    Enabled = true,
                    KeyNamespace = "share",
                    KeyVersion = "v3",
                    L1Memory = new() { Enabled = true, ExpirationSeconds = 120 },
                    L2Distributed = new() { Enabled = true, ExpirationSeconds = 900 }
                }
            }
        };
        var unifiedMonitorMock = new Mock<IOptionsMonitor<MultiTierCacheOptions>>();
        unifiedMonitorMock.Setup(m => m.CurrentValue).Returns(unifiedOptions);

        var sut = new SharedChecklistMultiTierCacheConfigurationResolver(
            legacyMonitorMock.Object,
            config,
            Options.Create(new ChecklistSharingCacheOptions { Enabled = true, ExpirationMinutes = 5 }),
            unifiedMultiTierOptions: unifiedMonitorMock.Object);

        var resolved = sut.Resolve();

        using (Assert.EnterMultipleScope())
        {
            resolved.Enabled.Should().BeTrue();
            resolved.IsLegacyMode.Should().BeFalse();
            resolved.Protection.Enabled.Should().BeTrue();
            resolved.L1.IsEffective.Should().BeTrue();
            resolved.L1.ExpirationSeconds.Should().Be(120);
            resolved.L2.IsEffective.Should().BeTrue();
            resolved.L2.ExpirationSeconds.Should().Be(900);
        }
    }

    [Test]
    public void SharedChecklistResolver_WhenUnifiedAndLegacyOverrideBothPresent_ShouldOverlayOnlyExplicitLegacyKeys()
    {
        // Cenário: Perfil unificado desligado, mas variável de ambiente/teste legado define apenas a chave de proteção.
        // Objetivo: Não sobrescrever Enabled=false do perfil unificado com o valor padrão true de ChecklistSharingMultiTierCacheOptions.
        var key = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["MultiTierCache:Profiles:ChecklistSharing:Enabled"] = "false",
                ["ChecklistSharing:MultiTierCache:Protection:CryptographyKey"] = key
            })
            .Build();

        var legacyMonitorMock = new Mock<IOptionsMonitor<ChecklistSharingMultiTierCacheOptions>>();
        legacyMonitorMock.Setup(m => m.CurrentValue).Returns(new ChecklistSharingMultiTierCacheOptions
        {
            Enabled = true,
            Protection = new SharedChecklistCacheProtectionOptions { CryptographyKey = key }
        });

        var unifiedMonitorMock = new Mock<IOptionsMonitor<MultiTierCacheOptions>>();
        unifiedMonitorMock.Setup(m => m.CurrentValue).Returns(new MultiTierCacheOptions
        {
            Defaults = new MultiTierCacheProfileOptions
            {
                Enabled = true,
                Protection = new SharedChecklistCacheProtectionOptions
                {
                    Compression = ECompressionType.Zstd,
                    CryptographyType = ECryptoServiceType.AesGcm
                }
            },
            Profiles = new Dictionary<string, MultiTierCacheProfileOverrideOptions>(StringComparer.OrdinalIgnoreCase)
            {
                [MultiTierCacheProfileNames.ChecklistSharing] = new()
                {
                    Enabled = false,
                    L1Memory = new() { ExpirationSeconds = 180 }
                }
            }
        });

        var sut = new SharedChecklistMultiTierCacheConfigurationResolver(
            legacyMonitorMock.Object,
            config,
            unifiedMultiTierOptions: unifiedMonitorMock.Object);

        var resolved = sut.Resolve();

        using (Assert.EnterMultipleScope())
        {
            resolved.Enabled.Should().BeFalse();
            resolved.IsAnyTierEffective.Should().BeFalse();
        }
    }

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

    private sealed record SampleCachedPayload(string Value);
}
