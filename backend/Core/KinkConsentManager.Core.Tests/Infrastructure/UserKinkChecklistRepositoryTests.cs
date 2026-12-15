using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Infrastructure.Data;
using KinkConsentManager.Core.Infrastructure.Repositories;
using Microsoft.EntityFrameworkCore;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;

namespace KinkConsentManager.Core.Tests.Infrastructure;

[TestFixture]
public sealed class UserKinkChecklistRepositoryTests
{
    private KinkConsentManagerDbContext _dbContext = null!;
    private KinkConsentManagerDbContextScope _dbScope = null!;
    private UserKinkChecklistRepository _repository = null!;
    private long _userId;

    [SetUp]
    public async Task SetUp()
    {
        var options = new DbContextOptionsBuilder<KinkConsentManagerDbContext>()
            .UseInMemoryDatabase($"UserKinkChecklistRepoTests_{Guid.NewGuid():N}")
            .Options;

        _dbContext = new KinkConsentManagerDbContext(options);
        _dbScope = new KinkConsentManagerDbContextScope(_dbContext, options: options);
        _repository = new UserKinkChecklistRepository(_dbScope, NullAppLogger.Instance);

        var user = new UserKink
        {
            LoginProtected = "\"KCM1:owner\"",
            PasswordHash = "$2a$11$hashedpasswordvalue",
            IsActive = true
        };
        user.SetLogin("checklist_owner");
        user.SetEmail("checklist_owner@example.com");

        _dbContext.UserKinks.Add(user);
        await _dbContext.SaveChangesAsync();
        _userId = user.Id;
    }

    [TearDown]
    public void TearDown()
    {
        _dbContext.Dispose();
    }

    [Test]
    public async Task ListIdsAfterAsync_WhenCursorIsInformed_ShouldReturnOrderedIdsAfterCursorLimitedByTake()
    {
        // Cenário: Quatro checklists do usuário e cursor no Id do segundo.
        // Objetivo: Retornar apenas Ids maiores que o cursor, em ordem crescente e limitados por take.
        var entities = Enumerable.Range(0, 4)
            .Select(_ => new UserKinkCheclist
            {
                UserKinkId = _userId,
                IsCurrent = false,
                SchemaVersion = "1.0.0",
                AnswersJsonProtected = "\"KCM1:x\""
            })
            .ToList();
        _dbContext.Set<UserKinkCheclist>().AddRange(entities);
        await _dbContext.SaveChangesAsync();
        var ordered = entities.Select(e => e.Id).OrderBy(i => i).ToList();

        var ids = await _repository.ListIdsAfterAsync(ordered[1], 2);

        ids.Should().Equal(ordered[2], ordered[3]);
        (await _repository.ListIdsAfterAsync(ordered[3], 5)).Should().BeEmpty();
        (await _repository.ListIdsAfterAsync(0, 0)).Should().BeEmpty();
    }

    [Test]
    public async Task GetByUserKinkIdAsync_WhenChecklistExists_ShouldReturnChecklist()
    {
        // Cenário: Usuário possui registro único salvo em UserKinkCheclists.
        // Objetivo: Garantir que GetByUserKinkIdAsync retorne a entidade correspondente.
        var entity = new UserKinkCheclist
        {
            UserKinkId = _userId,
            SchemaVersion = "1.0.0",
            Language = "pt-BR",
            AnswersJsonProtected = "\"KCM1:item_rope\"",
            ClientUpdatedAtUtc = DateTime.UtcNow,
            Version = 1,
            IsActive = true
        };

        await _repository.AddAsync(entity);

        var found = await _repository.GetByUserKinkIdAsync(_userId);

        found.Should().NotBeNull();
        found!.UserKinkId.Should().Be(_userId);
        found.AnswersJsonProtected.Should().Contain("item_rope");
        found.Version.Should().Be(1);
    }

    [Test]
    public async Task UpdateAsync_WhenOnlyAnswersAreRewritten_ShouldPreserveVersionAndUpdatedAt()
    {
        // Cenário: Gravação de PersistOnRead/backfill (troca de AnswersJsonProtected/PayloadFormat/KekVersion via UpdateConvertedAnswersAsync) com EF real.
        // Objetivo: Provar que Version, UpdatedAt e ClientUpdatedAtUtc permanecem inalterados no banco.
        var originalUpdatedAt = new DateTime(2026, 1, 2, 3, 4, 5, DateTimeKind.Utc);
        var originalClientUpdatedAt = new DateTime(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc);
        var entity = new UserKinkCheclist
        {
            UserKinkId = _userId,
            SchemaVersion = "1.0.0",
            Language = "pt-BR",
            AnswersJsonProtected = "\"KCM1:legacy\"",
            ClientUpdatedAtUtc = originalClientUpdatedAt,
            Version = 7,
            IsActive = true,
            UpdatedAt = originalUpdatedAt
        };
        await _repository.AddAsync(entity);
        var storedUpdatedAt = entity.UpdatedAt;
        var loaded = await _repository.GetByUserKinkIdAsync(_userId);

        loaded!.AnswersJsonProtected = "\"KCM1:converted\"";
        loaded.PayloadFormat = 1;
        loaded.KekVersion = 2;
        await _repository.UpdateConvertedAnswersAsync(loaded);

        _dbContext.ChangeTracker.Clear();
        var reloaded = await _dbContext.Set<UserKinkCheclist>().AsNoTracking().SingleAsync(c => c.Id == entity.Id);
        reloaded.AnswersJsonProtected.Should().Be("\"KCM1:converted\"");
        reloaded.Version.Should().Be(7);
        reloaded.UpdatedAt.Should().Be(storedUpdatedAt);
        reloaded.ClientUpdatedAtUtc.Should().Be(originalClientUpdatedAt);
    }

    [TestCase(0L)]
    [TestCase(-5L)]
    [TestCase(99999L)]
    public async Task GetByUserKinkIdAsync_WhenMissingOrNonPositive_ShouldReturnNull(long candidateUserId)
    {
        // Cenário: Busca por usuário sem checklist cadastrado ou com identificador inválido (<= 0).
        // Objetivo: Garantir retorno nulo seguro sem lançar exceções.
        var found = await _repository.GetByUserKinkIdAsync(candidateUserId);

        found.Should().BeNull();
    }

    [Test]
    public async Task DeleteByUserKinkIdAsync_WhenExists_ShouldRemoveAndAllowReinsertion()
    {
        // Cenário: Exclusão de checklist existente seguida de reinserção para o mesmo usuário.
        // Objetivo: Validar remoção física e retorno false quando o registro não existe mais.
        var shareToken = Guid.NewGuid();
        var entity = new UserKinkCheclist
        {
            UserKinkId = _userId,
            SchemaVersion = "1.0.0",
            Language = "en-US",
            AnswersJsonProtected = "\"KCM1:item_cuffs\"",
            ClientUpdatedAtUtc = DateTime.UtcNow,
            Version = 2,
            IsActive = true
        };

        await _repository.AddAsync(entity);
        _dbContext.UserKinkChecklistShares.Add(new UserKinkChecklistShare
        {
            UserKinkCheclistId = entity.Id,
            UserKinkId = _userId,
            ShareToken = shareToken,
            Label = "share",
            IsActive = true
        });
        await _dbContext.SaveChangesAsync();

        var (deletedFirst, deletedShareToken) = await _repository.DeleteByUserKinkIdAsync(_userId);
        var afterDelete = await _repository.GetByUserKinkIdAsync(_userId);
        var (deletedSecond, secondShareToken) = await _repository.DeleteByUserKinkIdAsync(_userId);

        using (Assert.EnterMultipleScope())
        {
            deletedFirst.Should().BeTrue();
            deletedShareToken.Should().Be(shareToken);
            afterDelete.Should().BeNull();
            deletedSecond.Should().BeFalse();
            secondShareToken.Should().BeNull();
        }

        var reinserted = new UserKinkCheclist
        {
            UserKinkId = _userId,
            SchemaVersion = "1.0.0",
            Language = "pt-BR",
            AnswersJsonProtected = "\"KCM1:reinserted\"",
            ClientUpdatedAtUtc = DateTime.UtcNow,
            Version = 1,
            IsActive = true
        };

        var created = await _repository.AddAsync(reinserted);
        created.Id.Should().BeGreaterThan(0);
        created.Version.Should().Be(1);
    }

    [Test]
    public async Task GetByShareTokenAsync_WhenCompletedAndEnabled_ShouldReturnChecklist()
    {
        // Cenário: Checklist completo, ativo e com compartilhamento habilitado por token GUID.
        // Objetivo: Garantir que GetByShareTokenAsync localize o registro somente no banco.
        var token = Guid.NewGuid();
        var entity = new UserKinkCheclist
        {
            UserKinkId = _userId,
            SchemaVersion = "1.0.0",
            Language = "pt-BR",
            AnswersJsonProtected = "\"KCM1:shared\"",
            ClientUpdatedAtUtc = DateTime.UtcNow,
            Version = 1,
            Status = ChecklistCompletionStatusType.Completed,
            CompletedAtUtc = DateTime.UtcNow,
            IsActive = true
        };

        await _repository.AddAsync(entity);
        _dbContext.UserKinkChecklistShares.Add(new UserKinkChecklistShare
        {
            UserKinkCheclistId = entity.Id,
            UserKinkId = _userId,
            ShareToken = token,
            Label = "share",
            IsActive = true
        });
        await _dbContext.SaveChangesAsync();

        var found = await _repository.GetByShareTokenAsync(token);

        using (Assert.EnterMultipleScope())
        {
            found.Should().NotBeNull();
            found!.Shares.Should().ContainSingle(s => s.ShareToken == token);
            found.Status.Should().Be(ChecklistCompletionStatusType.Completed);
            found.UserKink.Should().NotBeNull();
            found.UserKink.LoginProtected.Should().NotBeNullOrWhiteSpace();
        }
    }

    [TestCase(ChecklistCompletionStatusType.InProgress, true, true)]
    [TestCase(ChecklistCompletionStatusType.Completed, false, true)]
    [TestCase(ChecklistCompletionStatusType.Completed, true, false)]
    public async Task GetByShareTokenAsync_WhenNotEligible_ShouldReturnNull(
        ChecklistCompletionStatusType status,
        bool shareActive,
        bool isActive)
    {
        // Cenário: Token na tabela de shares, mas checklist incompleto, link inativo ou checklist inativo.
        // Objetivo: Garantir que GetByShareTokenAsync nunca exponha checklists inelegíveis.
        var token = Guid.NewGuid();
        var entity = new UserKinkCheclist
        {
            UserKinkId = _userId,
            SchemaVersion = "1.0.0",
            Language = "pt-BR",
            AnswersJsonProtected = "\"KCM1:empty\"",
            ClientUpdatedAtUtc = DateTime.UtcNow,
            Version = 1,
            Status = status,
            IsActive = isActive
        };

        await _repository.AddAsync(entity);
        _dbContext.UserKinkChecklistShares.Add(new UserKinkChecklistShare
        {
            UserKinkCheclistId = entity.Id,
            UserKinkId = _userId,
            ShareToken = token,
            Label = "share",
            IsActive = shareActive
        });
        await _dbContext.SaveChangesAsync();

        var found = await _repository.GetByShareTokenAsync(token);
        var emptyFound = await _repository.GetByShareTokenAsync(Guid.Empty);

        found.Should().BeNull();
        emptyFound.Should().BeNull();
    }
}
