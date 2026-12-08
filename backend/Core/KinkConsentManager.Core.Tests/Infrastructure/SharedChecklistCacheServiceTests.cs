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
            Status = ChecklistCompletionStatus.Completed,
            CompletedAtUtc = DateTime.UtcNow,
            IsShareEnabled = true,
            ShareToken = token,
            SharedAtUtc = DateTime.UtcNow,
            IsActive = true,
            UserKink = owner
        };

        await _sut.SetAsync(entity);
        var cached = await _sut.TryGetAsync(token);

        using (Assert.EnterMultipleScope())
        {
            cached.Should().NotBeNull();
            cached!.ShareToken.Should().Be(token);
            cached.UserKinkId.Should().Be(42);
            cached.UserKink.PayloadId.Should().Be(owner.PayloadId);
            cached.UserKink.LoginProtected.Should().Be("\"KCM1:owner-envelope\"");
            cached.AnswersJsonProtected.Should().Be("\"KCM1:checklist-envelope\"");
            (await _cacheService.ExistsAsync($"checklist:share:{token:N}")).Should().BeTrue();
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
            Status = ChecklistCompletionStatus.Completed,
            IsShareEnabled = true,
            ShareToken = token,
            IsActive = true
        };

        await _sut.SetAsync(entity);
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
        await disabled.SetAsync(new UserKinkCheclist
        {
            Id = 1,
            UserKinkId = 1,
            AnswersJsonProtected = "\"KCM1:empty\"",
            ClientUpdatedAtUtc = DateTime.UtcNow,
            ShareToken = token,
            IsShareEnabled = true,
            Status = ChecklistCompletionStatus.Completed,
            IsActive = true
        });

        using (Assert.EnterMultipleScope())
        {
            (await disabled.TryGetAsync(token)).Should().BeNull();
            (await _cacheService.ExistsAsync($"checklist:share:{token:N}")).Should().BeFalse();
        }
    }
}
