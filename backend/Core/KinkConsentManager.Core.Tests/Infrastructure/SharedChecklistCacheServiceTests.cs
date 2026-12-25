using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Infrastructure.Caching;
using Microsoft.Extensions.Options;
using NUnit.Framework;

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
    public async Task SetAndTryGet_WhenEnabled_ShouldRoundTripEntity()
    {
        // Cenário: Checklist público elegível gravado no cache Memory.
        // Objetivo: Garantir round-trip TryGet/Set com OwnerLogin preservado.
        var token = Guid.NewGuid();
        var owner = new UserKink
        {
            Id = 42,
            PayloadId = Guid.NewGuid(),
            LoginProtected = "\"KCM1:owner-envelope\"",
            IsActive = true,
            PasswordHash = "hash"
        };

        var entity = new UserKinkCheclist
        {
            Id = 10,
            UserKinkId = 42,
            SchemaVersion = "1.0.0",
            Language = "pt-BR",
            AnswersJsonProtected = "\"KCM1:checklist-envelope\"",
            ClientUpdatedAtUtc = DateTime.UtcNow,
            Version = 3,
            Status = ChecklistCompletionStatusType.Completed,
            CompletedAtUtc = DateTime.UtcNow,
            IsActive = true,
            UserKink = owner
        };
        entity.Shares.Add(new UserKinkChecklistShare
        {
            UserKinkCheclistId = entity.Id,
            UserKinkId = entity.UserKinkId,
            ShareToken = token,
            Label = "share",
            IsActive = true
        });

        await _sut.SetAsync(entity, token);
        var cached = await _sut.TryGetAsync(token);

        using (Assert.EnterMultipleScope())
        {
            cached.Should().NotBeNull();
            cached!.Shares.Should().ContainSingle(s => s.ShareToken == token);
            cached.UserKinkId.Should().Be(42);
            cached.UserKink.PayloadId.Should().Be(owner.PayloadId);
            cached.UserKink.LoginProtected.Should().Be("\"KCM1:owner-envelope\"");
            cached.AnswersJsonProtected.Should().Be("\"KCM1:checklist-envelope\"");
            (await _cacheService.ExistsAsync($"checklist:share:{token:N}")).Should().BeTrue();
        }
    }

    [TestCase(ChecklistVersionType.Minimal)]
    [TestCase(ChecklistVersionType.Complete)]
    public async Task SetAndTryGet_WhenChecklistHasVersionType_ShouldRoundTripVersionType(ChecklistVersionType versionType)
    {
        // Cenário: Checklist público com versionType Minimal (0) ou Complete (1) gravado no cache.
        // Objetivo: Garantir que o cache guarda e devolve a versão do checklist (o 0 nunca se perde).
        var token = Guid.NewGuid();
        var entity = new UserKinkCheclist
        {
            Id = 11,
            UserKinkId = 43,
            VersionType = versionType,
            AnswersJsonProtected = "\"KCM1:checklist-envelope\"",
            IsActive = true,
            UserKink = new UserKink { Id = 43, PayloadId = Guid.NewGuid(), PasswordHash = "hash", IsActive = true }
        };
        entity.Shares.Add(new UserKinkChecklistShare
        {
            UserKinkCheclistId = entity.Id,
            UserKinkId = entity.UserKinkId,
            ShareToken = token,
            Label = "share",
            IsActive = true
        });

        await _sut.SetAsync(entity, token);
        var cached = await _sut.TryGetAsync(token);

        cached!.VersionType.Should().Be(versionType);
    }

    [Test]
    public async Task CacheEntry_WhenSerializedWithoutVersionType_ShouldReadAsMinimal()
    {
        // Cenário: Entrada de cache gravada antes da versão do checklist (JSON sem o campo VersionType).
        // Objetivo: Entrada antiga é lida como Minimal (0), sem erro.
        var token = Guid.NewGuid();
        const string oldJson = "{\"Id\":10,\"UserKinkId\":42,\"SchemaVersion\":\"3.0\",\"Language\":\"pt-BR\",\"IsActive\":true}";
        _cacheService.SeedRawJson($"checklist:share:{token:N}", oldJson);

        var cached = await _sut.TryGetAsync(token);

        cached.Should().NotBeNull();
        cached!.VersionType.Should().Be(ChecklistVersionType.Minimal);
    }

    [Test]
    public async Task SetAndTryGet_WhenAllowPartnerExportIsFalse_ShouldRoundTripFalse()
    {
        // Cenário: BE-T07 — Link bloqueado (AllowPartnerExport = false) gravado no cache.
        // Objetivo: Garantir que AllowPartnerExport = false seja copiado na ida e na volta do cache.
        var token = Guid.NewGuid();
        var entity = new UserKinkCheclist
        {
            Id = 12,
            UserKinkId = 44,
            AnswersJsonProtected = "\"KCM1:checklist-envelope\"",
            IsActive = true,
            UserKink = new UserKink { Id = 44, PayloadId = Guid.NewGuid(), PasswordHash = "hash", IsActive = true }
        };
        entity.Shares.Add(new UserKinkChecklistShare
        {
            UserKinkCheclistId = entity.Id,
            UserKinkId = entity.UserKinkId,
            ShareToken = token,
            Label = "share",
            AllowPartnerExport = false,
            IsActive = true
        });

        await _sut.SetAsync(entity, token);
        var cached = await _sut.TryGetAsync(token);

        using (Assert.EnterMultipleScope())
        {
            cached.Should().NotBeNull();
            cached!.Shares.Should().ContainSingle(s => s.ShareToken == token && !s.AllowPartnerExport);
        }
    }

    [Test]
    public async Task CacheEntry_WhenSerializedWithoutAllowPartnerExport_ShouldReadAsTrue()
    {
        // Cenário: BE-T08 — Entrada de cache gravada antes do campo AllowPartnerExport existir.
        // Objetivo: Entrada antiga sem o campo é lida como AllowPartnerExport = true.
        var token = Guid.NewGuid();
        var oldJson = $"{{\"Id\":10,\"UserKinkId\":42,\"SchemaVersion\":\"3.0\",\"Language\":\"pt-BR\",\"IsActive\":true,\"ShareToken\":\"{token}\"}}";
        _cacheService.SeedRawJson($"checklist:share:{token:N}", oldJson);

        var cached = await _sut.TryGetAsync(token);

        using (Assert.EnterMultipleScope())
        {
            cached.Should().NotBeNull();
            cached!.Shares.Should().ContainSingle(s => s.ShareToken == token && s.AllowPartnerExport);
        }
    }

    [Test]
    public async Task InvalidateAsync_WhenTokenCached_ShouldRemoveEntry()
    {
        // Cenário: Token público já aquecido no cache em memória.
        // Objetivo: Garantir que InvalidateAsync remova a chave do ICacheService.
        var token = Guid.NewGuid();
        var entity = new UserKinkCheclist
        {
            Id = 1,
            UserKinkId = 7,
            SchemaVersion = "1.0.0",
            Language = "en-US",
            AnswersJsonProtected = "\"KCM1:empty\"",
            ClientUpdatedAtUtc = DateTime.UtcNow,
            Version = 1,
            Status = ChecklistCompletionStatusType.Completed,
            IsActive = true
        };
        entity.Shares.Add(new UserKinkChecklistShare
        {
            UserKinkCheclistId = entity.Id,
            UserKinkId = entity.UserKinkId,
            ShareToken = token,
            Label = "share",
            IsActive = true
        });

        await _sut.SetAsync(entity, token);
        (await _cacheService.ExistsAsync($"checklist:share:{token:N}")).Should().BeTrue();

        await _sut.InvalidateAsync(token);

        (await _cacheService.ExistsAsync($"checklist:share:{token:N}")).Should().BeFalse();
        (await _sut.TryGetAsync(token)).Should().BeNull();
    }

    [Test]
    public async Task TryGetAsync_WhenDisabled_ShouldAlwaysMiss()
    {
        // Cenário: Cache desabilitado via ChecklistSharing:Cache:Enabled=false.
        // Objetivo: Não gravar nem ler entradas mesmo com SetAsync chamado.
        var disabled = new SharedChecklistCacheService(
            _cacheService,
            Options.Create(new ChecklistSharingCacheOptions
            {
                Enabled = false,
                ExpirationMinutes = 5
            }));

        var token = Guid.NewGuid();
        var disabledEntity = new UserKinkCheclist
        {
            Id = 1,
            UserKinkId = 1,
            AnswersJsonProtected = "\"KCM1:empty\"",
            ClientUpdatedAtUtc = DateTime.UtcNow,
            Status = ChecklistCompletionStatusType.Completed,
            IsActive = true
        };
        disabledEntity.Shares.Add(new UserKinkChecklistShare
        {
            ShareToken = token,
            Label = "share",
            IsActive = true
        });
        await disabled.SetAsync(disabledEntity, token);

        using (Assert.EnterMultipleScope())
        {
            (await disabled.TryGetAsync(token)).Should().BeNull();
            (await _cacheService.ExistsAsync($"checklist:share:{token:N}")).Should().BeFalse();
        }
    }

    [Test]
    public async Task SetAsync_WhenChecklistHasMultipleActiveShares_ShouldCacheOnlyTheRequestedToken()
    {
        // Cenário: Plano pago com dois links ativos no mesmo checklist, cada um com snapshot próprio.
        // Objetivo: A chave do cache e o snapshot gravado devem ser os do token pedido, não do primeiro link ativo.
        var firstToken = Guid.NewGuid();
        var secondToken = Guid.NewGuid();
        var entity = new UserKinkCheclist
        {
            Id = 20,
            UserKinkId = 9,
            SchemaVersion = "1.0.0",
            Language = "pt-BR",
            AnswersJsonProtected = "\"KCM1:paid-shares\"",
            ClientUpdatedAtUtc = DateTime.UtcNow,
            Version = 1,
            Status = ChecklistCompletionStatusType.Completed,
            CompletedAtUtc = DateTime.UtcNow,
            IsActive = true
        };
        entity.Shares.Add(new UserKinkChecklistShare
        {
            ShareToken = firstToken,
            Label = "first",
            IncludeProfile = true,
            ProfileSnapshotProtected = "\"KCM1:first-profile\"",
            IsActive = true
        });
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
            (await _cacheService.ExistsAsync($"checklist:share:{secondToken:N}")).Should().BeTrue();
            (await _cacheService.ExistsAsync($"checklist:share:{firstToken:N}")).Should().BeFalse();
        }
    }
}
