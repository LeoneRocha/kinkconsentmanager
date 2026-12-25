using System.Security.Cryptography;
using System.Text;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Infrastructure.Caching;
using KinkConsentManager.Core.Service.API.DI;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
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
public sealed class SharedChecklistCacheServiceTests
{
    private TestCacheService _cacheService = null!;
    private SharedChecklistCacheService _sut = null!;

    [SetUp]
    public void SetUp()
    {
        _cacheService = new TestCacheService();
        _sut = new SharedChecklistCacheService(
            _cacheService,
            Options.Create(new ChecklistSharingCacheOptions
            {
                Enabled = true,
                ExpirationMinutes = 5
            }));
    }

    [Test]
    public async Task SetAndTryGet_WhenEnabled_ShouldRoundTripEntityWithExpiresAtUtc()
    {
        // Cenário: BE-T01 — Checklist público gravado no cache legado (chave v2) com ExpiresAtUtc.
        // Objetivo: Garantir round-trip TryGet/Set preservando OwnerLogin e ExpiresAtUtc.
        var token = Guid.NewGuid();
        var expiresAt = DateTime.UtcNow.AddDays(30);
        var entity = CreateSampleEntity(token, expiresAtUtc: expiresAt);

        await _sut.SetAsync(entity, token);
        var cached = await _sut.TryGetAsync(token);

        using (Assert.EnterMultipleScope())
        {
            cached.Should().NotBeNull();
            cached!.Shares.Should().ContainSingle(s => s.ShareToken == token && s.ExpiresAtUtc == expiresAt);
            cached.UserKinkId.Should().Be(42);
            cached.UserKink.PayloadId.Should().Be(entity.UserKink.PayloadId);
            cached.UserKink.LoginProtected.Should().Be("\"KCM1:owner-envelope\"");
            cached.AnswersJsonProtected.Should().Be("\"KCM1:checklist-envelope\"");
            (await _cacheService.ExistsAsync($"checklist:share:v2:{token:N}")).Should().BeTrue();
        }
    }

    [TestCase(ChecklistVersionType.Minimal)]
    [TestCase(ChecklistVersionType.Complete)]
    public async Task SetAndTryGet_WhenChecklistHasVersionType_ShouldRoundTripVersionType(ChecklistVersionType versionType)
    {
        // Cenário: Checklist público com versionType Minimal (0) ou Complete (1) gravado no cache.
        // Objetivo: Garantir que o cache guarda e devolve a versão do checklist (o 0 nunca se perde).
        var token = Guid.NewGuid();
        var entity = CreateSampleEntity(token, versionType: versionType);

        await _sut.SetAsync(entity, token);
        var cached = await _sut.TryGetAsync(token);

        cached!.VersionType.Should().Be(versionType);
    }

    [Test]
    public async Task TryGetAsync_WhenLegacyV1KeyExists_ShouldIgnoreAndReturnNull()
    {
        // Cenário: BE-T12 — Entrada gravada na chave antiga v1 (sem ':v2:').
        // Objetivo: Ignorar entrada de formato anterior e devolver miss (null).
        var token = Guid.NewGuid();
        const string oldJson = "{\"Id\":10,\"UserKinkId\":42,\"SchemaVersion\":\"3.0\",\"Language\":\"pt-BR\",\"IsActive\":true}";
        _cacheService.SeedRawJson($"checklist:share:{token:N}", oldJson);

        var cached = await _sut.TryGetAsync(token);

        cached.Should().BeNull();
    }

    [Test]
    public async Task SetAndTryGet_WhenAllowPartnerExportIsFalse_ShouldRoundTripFalse()
    {
        // Cenário: Link bloqueado (AllowPartnerExport = false) gravado no cache.
        // Objetivo: Garantir que AllowPartnerExport = false seja copiado na ida e na volta do cache.
        var token = Guid.NewGuid();
        var entity = CreateSampleEntity(token, allowPartnerExport: false);

        await _sut.SetAsync(entity, token);
        var cached = await _sut.TryGetAsync(token);

        using (Assert.EnterMultipleScope())
        {
            cached.Should().NotBeNull();
            cached!.Shares.Should().ContainSingle(s => s.ShareToken == token && !s.AllowPartnerExport);
        }
    }

    [Test]
    public async Task InvalidateAsync_WhenTokenCached_ShouldRemoveEntryEvenWhenDisabledOrTokenCancelled()
    {
        // Cenário: BE-T18 / RN-03 / RN-20 — Token já aquecido; invalidação chamada com cache desligado e CancellationToken cancelado.
        // Objetivo: Remover a chave sem lançar OperationCanceledException.
        var token = Guid.NewGuid();
        var entity = CreateSampleEntity(token);
        await _sut.SetAsync(entity, token);

        var disabled = new SharedChecklistCacheService(
            _cacheService,
            Options.Create(new ChecklistSharingCacheOptions { Enabled = false, ExpirationMinutes = 5 }));
        using var cts = new CancellationTokenSource();
        await cts.CancelAsync();

        await disabled.InvalidateAsync(token, cts.Token);

        (await _cacheService.ExistsAsync($"checklist:share:v2:{token:N}")).Should().BeFalse();
    }

    [Test]
    public async Task TryGetAsync_WhenDisabled_ShouldAlwaysMiss()
    {
        // Cenário: Cache desabilitado via ChecklistSharing:Cache:Enabled=false.
        // Objetivo: Não gravar nem ler entradas mesmo com SetAsync chamado.
        var disabled = new SharedChecklistCacheService(
            _cacheService,
            Options.Create(new ChecklistSharingCacheOptions { Enabled = false, ExpirationMinutes = 5 }));

        var token = Guid.NewGuid();
        await disabled.SetAsync(CreateSampleEntity(token), token);

        using (Assert.EnterMultipleScope())
        {
            (await disabled.TryGetAsync(token)).Should().BeNull();
            (await _cacheService.ExistsAsync($"checklist:share:v2:{token:N}")).Should().BeFalse();
        }
    }

    [Test]
    public async Task SetAsync_WhenChecklistHasMultipleActiveShares_ShouldCacheOnlyTheRequestedToken()
    {
        // Cenário: Plano pago com dois links ativos no mesmo checklist, cada um com snapshot próprio.
        // Objetivo: A chave do cache e o snapshot gravado devem ser os do token pedido.
        var firstToken = Guid.NewGuid();
        var secondToken = Guid.NewGuid();
        var entity = CreateSampleEntity(firstToken);
        var firstShare = entity.Shares.First();
        firstShare.IncludeProfile = true;
        firstShare.ProfileSnapshotProtected = "\"KCM1:first-profile\"";
        entity.Shares.Add(new UserKinkChecklistShare
        {
            ShareToken = secondToken,
            Label = "second",
            IncludeProfile = false,
            IsActive = true
        });

        await _sut.SetAsync(entity, secondToken);

        var cachedSecond = await _sut.TryGetAsync(secondToken);
        var cachedFirst = await _sut.TryGetAsync(firstToken);

        using (Assert.EnterMultipleScope())
        {
            cachedSecond.Should().NotBeNull();
            cachedSecond!.Shares.Should().ContainSingle(s => s.ShareToken == secondToken && !s.IncludeProfile);
            cachedFirst.Should().BeNull();
            (await _cacheService.ExistsAsync($"checklist:share:v2:{secondToken:N}")).Should().BeTrue();
            (await _cacheService.ExistsAsync($"checklist:share:v2:{firstToken:N}")).Should().BeFalse();
        }
    }

    [Test]
    public async Task SetAndTryGet_MultiTier_ShouldUseSha256KeyAndProtectOnceForBothTiers()
    {
        // Cenário: BE-T16 / BE-T22 — L1 e L2 habilitados com proteção única (Zstd + AES-GCM).
        // Objetivo: Chave v3 com hash SHA-256 (sem token em claro) e o mesmo ProtectedCacheEntry nos dois níveis,
        //           passando Compression=None e CryptographyType=None explícitos aos provedores.
        var transformMock = CreateTransformServiceReal(out var keyBase64);
        var options = CreateDefaultMultiTierOptions(keyBase64);
        var loggerMock = new Mock<IAppLogger>();
        var sut = CreateMultiTierService(options, logger: loggerMock.Object, transformService: transformMock);

        var token = Guid.NewGuid();
        var expectedKey = $"share:v3:{Convert.ToHexStringLower(SHA256.HashData(token.ToByteArray()))}";
        var entity = CreateSampleEntity(token);
        entity.AnswersJsonProtected = $"\"KCM1:{new string('A', 2000)}\"";

        await sut.SetAsync(entity, token);

        var l1Stored = _cacheService.GetRawStored(ECacheProvider.Memory, expectedKey) as ProtectedCacheEntry;
        var l2Stored = _cacheService.GetRawStored(ECacheProvider.Redis, expectedKey) as ProtectedCacheEntry;
        var l1Opts = _cacheService.LastSetOptions[(ECacheProvider.Memory, expectedKey)]!;
        var l2Opts = _cacheService.LastSetOptions[(ECacheProvider.Redis, expectedKey)]!;

        var cached = await sut.TryGetAsync(token);

        using (Assert.EnterMultipleScope())
        {
            expectedKey.Should().NotContain(token.ToString("N"));
            l1Stored.Should().NotBeNull();
            l2Stored.Should().NotBeNull();
            l1Stored!.Payload.Should().Equal(l2Stored!.Payload);
            l1Stored.Payload.AsSpan(0, 4).ToArray().Should().BeEquivalentTo(Encoding.ASCII.GetBytes("czm:"));
            l1Opts.Compression.Should().Be(ECompressionType.None);
            l1Opts.CryptographyType.Should().Be(ECryptoServiceType.None);
            l2Opts.Compression.Should().Be(ECompressionType.None);
            l2Opts.CryptographyType.Should().Be(ECryptoServiceType.None);
            cached.Should().NotBeNull();
            cached!.AnswersJsonProtected.Should().Be(entity.AnswersJsonProtected);
        }
    }

    [Test]
    public async Task SetAsync_MultiTier_ShouldUseFixedConfigTtlRegardlessOfLinkExpiration()
    {
        // Cenário: BE-T03 — Links sem validade, de 2 min, 10 min e 90 dias.
        // Objetivo: Todos gravam com os tempos fixos do appsettings (300s em L1, 3600s em L2).
        var transform = CreateTransformServiceReal(out var keyBase64);
        var sut = CreateMultiTierService(CreateDefaultMultiTierOptions(keyBase64), transformService: transform);

        DateTime?[] expirations =
        [
            null,
            DateTime.UtcNow.AddMinutes(2),
            DateTime.UtcNow.AddMinutes(10),
            DateTime.UtcNow.AddDays(90)
        ];

        foreach (var exp in expirations)
        {
            var token = Guid.NewGuid();
            var key = ComputeV3Key(token);
            await sut.SetAsync(CreateSampleEntity(token, expiresAtUtc: exp), token);

            using (Assert.EnterMultipleScope())
            {
                _cacheService.LastSetOptions[(ECacheProvider.Memory, key)]!.AbsoluteExpirationRelativeToNow
                    .Should().Be(TimeSpan.FromSeconds(300));
                _cacheService.LastSetOptions[(ECacheProvider.Redis, key)]!.AbsoluteExpirationRelativeToNow
                    .Should().Be(TimeSpan.FromSeconds(3600));
            }
        }
    }

    [Test]
    public async Task TryGetAsync_WhenExpiredEntryExistsInCache_ShouldStillReturnUntilEvicted()
    {
        // Cenário: BE-T02 / RN-05 / D11 — Entrada já vencida presente em L1.
        // Objetivo: O cache não confere validade no acerto e devolve a entrada com ExpiresAtUtc preservado.
        var transform = CreateTransformServiceReal(out var keyBase64);
        var sut = CreateMultiTierService(CreateDefaultMultiTierOptions(keyBase64), transformService: transform);
        var token = Guid.NewGuid();
        var pastExpiry = DateTime.UtcNow.AddMinutes(-10);

        await sut.SetAsync(CreateSampleEntity(token, expiresAtUtc: pastExpiry), token);
        var cached = await sut.TryGetAsync(token);

        using (Assert.EnterMultipleScope())
        {
            cached.Should().NotBeNull();
            cached!.Shares.Should().ContainSingle(s => s.ExpiresAtUtc == pastExpiry);
        }
    }

    [Test]
    public async Task TryGetAsync_WhenL1MissesAndL2Hits_ShouldPromoteProtectedPayloadToL1()
    {
        // Cenário: BE-T23 / RN-26 — L1 frio e L2 com ProtectedCacheEntry válido.
        // Objetivo: Promover o mesmo ProtectedCacheEntry ao L1 e atender a próxima leitura direto de L1.
        var transform = CreateTransformServiceReal(out var keyBase64);
        var sut = CreateMultiTierService(CreateDefaultMultiTierOptions(keyBase64), transformService: transform);
        var token = Guid.NewGuid();
        var key = ComputeV3Key(token);

        await sut.SetAsync(CreateSampleEntity(token), token);
        var l2Before = _cacheService.GetRawStored(ECacheProvider.Redis, key) as ProtectedCacheEntry;
        await _cacheService.RemoveAsync(key, ECacheProvider.Memory);
        _cacheService.ClearOperations();

        var fromL2 = await sut.TryGetAsync(token);
        var l1Promoted = _cacheService.GetRawStored(ECacheProvider.Memory, key) as ProtectedCacheEntry;

        _cacheService.ClearOperations();
        var fromL1 = await sut.TryGetAsync(token);

        using (Assert.EnterMultipleScope())
        {
            fromL2.Should().NotBeNull();
            fromL1.Should().NotBeNull();
            l1Promoted.Should().NotBeNull();
            l1Promoted!.Payload.Should().Equal(l2Before!.Payload);
            _cacheService.Operations.Should().Contain(op => op.Operation == "get" && op.Provider == ECacheProvider.Memory);
            _cacheService.Operations.Should().NotContain(op => op.Provider == ECacheProvider.Redis);
        }
    }

    [Test]
    public async Task TryGetAsync_WhenPayloadUnreadableOrMissingEnvelope_ShouldReturnNullRemoveAndNotTripCircuit()
    {
        // Cenário: BE-T19 / RN-25 — Conteúdo sem envelope ou corrompido em L1 e L2.
        // Objetivo: Retornar null, remover do nível afetado e NÃO abrir o circuit breaker.
        var transform = CreateTransformServiceReal(out var keyBase64);
        var options = CreateDefaultMultiTierOptions(keyBase64);
        options.L2Distributed.CircuitBreakerFailureThreshold = 2;
        var loggerMock = new Mock<IAppLogger>();
        var sut = CreateMultiTierService(options, logger: loggerMock.Object, transformService: transform);

        var token = Guid.NewGuid();
        var key = ComputeV3Key(token);

        for (var i = 0; i < 3; i++)
        {
            await _cacheService.SetAsync(key, new ProtectedCacheEntry(Encoding.UTF8.GetBytes("corrupted-no-envelope")), null, ECacheProvider.Redis);
            var miss = await sut.TryGetAsync(token);
            miss.Should().BeNull();
            (await _cacheService.ExistsAsync(key, ECacheProvider.Redis)).Should().BeFalse();
        }

        // Circuito deve permanecer fechado: próxima chamada ainda alcança L2.
        _cacheService.ClearOperations();
        await sut.TryGetAsync(token);
        _cacheService.Operations.Should().Contain(op => op.Operation == "get" && op.Provider == ECacheProvider.Redis);
    }

    [Test]
    public async Task TryGetAndInvalidate_WhenL2CircuitOpens_ShouldSkipReadsButAlwaysAttemptRemove()
    {
        // Cenário: BE-T17 / BE-T18 / RN-19 / RN-20 — Circuito aberto após 3 falhas seguidas no L2.
        // Objetivo: 4ª leitura não chama L2; InvalidateAsync continua tentando L2 (com 1 retry).
        var transform = CreateTransformServiceReal(out var keyBase64);
        var options = CreateDefaultMultiTierOptions(keyBase64);
        options.L2Distributed.CircuitBreakerFailureThreshold = 3;
        options.L2Distributed.CircuitBreakerBreakDurationSeconds = 30;
        var loggerMock = new Mock<IAppLogger>();
        var sut = CreateMultiTierService(options, logger: loggerMock.Object, transformService: transform);

        var l2GetCalls = 0;
        var l2RemoveCalls = 0;
        _cacheService.Interceptor = (op, provider, _) =>
        {
            if (provider == ECacheProvider.Redis && op == "get")
            {
                l2GetCalls++;
                throw new InvalidOperationException("sensitive-exception-message");
            }

            if (provider == ECacheProvider.Redis && op == "remove")
            {
                l2RemoveCalls++;
                throw new InvalidOperationException("sensitive-remove-message");
            }

            return Task.CompletedTask;
        };

        var token = Guid.NewGuid();
        for (var i = 0; i < 4; i++)
        {
            (await sut.TryGetAsync(token)).Should().BeNull();
        }

        await sut.InvalidateAsync(token);

        using (Assert.EnterMultipleScope())
        {
            l2GetCalls.Should().Be(3);
            l2RemoveCalls.Should().Be(2); // 1 tentativa + 1 retry
            var loggedText = loggerMock.FlattenInvocations();
            loggedText.Should().NotContain(token.ToString("N"));
            loggedText.Should().NotContain("sensitive-");
        }
    }

    [Test]
    public async Task TryGetAsync_WhenL2ThrowsJsonException_ShouldRemoveKeyLogUnreadableAndNotBreakCircuit()
    {
        // Cenário: CA-19 / RN-19 — Valor corrompido não-JSON no L2 (descoberto no smoke real com Upstash).
        // Objetivo: 4 leituras consecutivas com JsonException retornam null, removem a chave do L2,
        //           registram Result=Unreadable e NÃO abrem o circuit breaker (5ª leitura continua acessando o L2).
        var transform = CreateTransformServiceReal(out var keyBase64);
        var loggerMock = new Mock<IAppLogger>();
        var sut = CreateMultiTierService(CreateDefaultMultiTierOptions(keyBase64), loggerMock.Object, transform);

        var l2GetCalls = 0;
        var l2RemoveCalls = 0;
        _cacheService.Interceptor = (op, provider, _) =>
        {
            if (provider == ECacheProvider.Redis && op == "get")
            {
                l2GetCalls++;
                if (l2GetCalls <= 4)
                {
                    throw new System.Text.Json.JsonException("corrupted-json-secret");
                }
            }

            if (provider == ECacheProvider.Redis && op == "remove")
            {
                l2RemoveCalls++;
            }

            return Task.CompletedTask;
        };

        var token = Guid.NewGuid();
        for (var i = 0; i < 4; i++)
        {
            (await sut.TryGetAsync(token)).Should().BeNull();
        }

        // 5ª leitura não lança BrokenCircuitException — acessa o L2 normalmente.
        var fifthResult = await sut.TryGetAsync(token);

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
            errorLogValues.Should().NotContain(v => v.Contains("corrupted-json-secret", StringComparison.Ordinal));
        }
    }

    [Test]
    public async Task SetAndTryGet_MultiTierWithoutTransformService_ShouldNeverStoreOrReadUnprotected()
    {
        // Cenário: ICachePayloadTransformService ausente no modo multi-tier.
        // Objetivo: Fail-closed — nada é gravado nem lido sem proteção em L1 e L2.
        var keyBase64 = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
        var sut = CreateMultiTierService(CreateDefaultMultiTierOptions(keyBase64), transformService: null);
        var token = Guid.NewGuid();

        await sut.SetAsync(CreateSampleEntity(token), token);
        var cached = await sut.TryGetAsync(token);

        using (Assert.EnterMultipleScope())
        {
            cached.Should().BeNull();
            _cacheService.Operations.Should().BeEmpty();
        }
    }

    [Test]
    public async Task TryGetAsync_WhenPayloadEncryptedWithAnotherKey_ShouldMissAndRemoveBothTiers()
    {
        // Cenário: BE-T19 / RN-25 — Envelope czm:/gcm: válido, cifrado com outra chave (troca de chave).
        // Objetivo: Tratar como falta de cache e remover a entrada do L1 e do L2.
        var transform = CreateTransformServiceReal(out var oldKey);
        var writer = CreateMultiTierService(CreateDefaultMultiTierOptions(oldKey), transformService: transform);
        var newKey = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
        var reader = CreateMultiTierService(CreateDefaultMultiTierOptions(newKey), transformService: transform);
        var token = Guid.NewGuid();
        var key = ComputeV3Key(token);
        await writer.SetAsync(CreateSampleEntity(token), token);
        var stored = (ProtectedCacheEntry)_cacheService.GetRawStored(ECacheProvider.Redis, key)!;

        var cached = await reader.TryGetAsync(token);

        using (Assert.EnterMultipleScope())
        {
            Encoding.ASCII.GetString(stored.Payload, 0, 4).Should().BeOneOf("czm:", "gcm:");
            cached.Should().BeNull();
            (await _cacheService.ExistsAsync(key, ECacheProvider.Memory)).Should().BeFalse();
            (await _cacheService.ExistsAsync(key, ECacheProvider.Redis)).Should().BeFalse();
        }
    }

    [Test]
    public async Task TryGetAsync_WhenL2TimesOutThreeTimes_ShouldOpenCircuit()
    {
        // Cenário: BE-T17 / RN-19 — L2 lento, acima do timeout de leitura do Polly.
        // Objetivo: Após três timeouts reais o circuito abre e a 4ª leitura não chama o L2.
        var transform = CreateTransformServiceReal(out var keyBase64);
        var options = CreateDefaultMultiTierOptions(keyBase64);
        options.L2Distributed.ReadTimeoutMilliseconds = 20;
        var sut = CreateMultiTierService(options, transformService: transform);
        var l2GetCalls = 0;
        _cacheService.Interceptor = (op, provider, _) =>
        {
            if (provider != ECacheProvider.Redis || op != "get")
            {
                return Task.CompletedTask;
            }

            Interlocked.Increment(ref l2GetCalls);
            return Task.Delay(TimeSpan.FromSeconds(2));
        };
        var token = Guid.NewGuid();

        for (var i = 0; i < 4; i++)
        {
            (await sut.TryGetAsync(token)).Should().BeNull();
        }

        l2GetCalls.Should().Be(3);
    }

    [Test]
    public async Task TryGetAsync_WhenL2OperationIsCanceled_ShouldNotOpenCircuit()
    {
        // Cenário: BE-T17 / RN-19 — Cancelamentos repetidos na leitura do L2.
        // Objetivo: Cancelamento não conta como falha; a leitura seguinte ainda chega ao L2.
        var transform = CreateTransformServiceReal(out var keyBase64);
        var sut = CreateMultiTierService(CreateDefaultMultiTierOptions(keyBase64), transformService: transform);
        var l2GetCalls = 0;
        _cacheService.Interceptor = (op, provider, _) =>
            provider == ECacheProvider.Redis && op == "get" && ++l2GetCalls <= 3
                ? Task.FromException(new OperationCanceledException())
                : Task.CompletedTask;
        var token = Guid.NewGuid();

        for (var i = 0; i < 3; i++)
        {
            var act = () => sut.TryGetAsync(token);
            await act.Should().ThrowAsync<OperationCanceledException>();
        }

        await sut.TryGetAsync(token);

        l2GetCalls.Should().Be(4);
    }

    private SharedChecklistCacheService CreateMultiTierService(
        ChecklistSharingMultiTierCacheOptions options,
        IAppLogger? logger = null,
        ICachePayloadTransformService? transformService = null) =>
        new(
            _cacheService,
            SharedChecklistMultiTierCacheConfigurationResolver.CreateStatic(options, logger: logger),
            new SharedChecklistCacheResiliencePolicyRegistry(),
            logger,
            transformService);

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

    private static ChecklistSharingMultiTierCacheOptions CreateDefaultMultiTierOptions(string keyBase64) =>
        new()
        {
            Enabled = true,
            Protection = new SharedChecklistCacheProtectionOptions
            {
                Compression = ECompressionType.Zstd,
                MinBytesToCompress = 1024,
                CryptographyType = ECryptoServiceType.AesGcm,
                CryptographyKey = keyBase64
            },
            L1Memory = new SharedChecklistL1MemoryTierOptions
            {
                Enabled = true,
                ExpirationSeconds = 300
            },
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
        };

    private static string ComputeV3Key(Guid token) =>
        $"share:v3:{Convert.ToHexStringLower(SHA256.HashData(token.ToByteArray()))}";

    private static UserKinkCheclist CreateSampleEntity(
        Guid token,
        ChecklistVersionType versionType = ChecklistVersionType.Minimal,
        bool allowPartnerExport = true,
        DateTime? expiresAtUtc = null)
    {
        var entity = new UserKinkCheclist
        {
            Id = 10,
            UserKinkId = 42,
            SchemaVersion = "3.0",
            VersionType = versionType,
            Language = "pt-BR",
            AnswersJsonProtected = "\"KCM1:checklist-envelope\"",
            ClientUpdatedAtUtc = DateTime.UtcNow,
            Version = 3,
            Status = ChecklistCompletionStatusType.Completed,
            CompletedAtUtc = DateTime.UtcNow,
            IsActive = true,
            UserKink = new UserKink
            {
                Id = 42,
                PayloadId = Guid.NewGuid(),
                LoginProtected = "\"KCM1:owner-envelope\"",
                IsActive = true,
                PasswordHash = "hash"
            }
        };
        entity.Shares.Add(new UserKinkChecklistShare
        {
            UserKinkCheclistId = entity.Id,
            UserKinkId = entity.UserKinkId,
            ShareToken = token,
            Label = "share",
            AllowPartnerExport = allowPartnerExport,
            ExpiresAtUtc = expiresAtUtc,
            IsActive = true
        });
        return entity;
    }
}
