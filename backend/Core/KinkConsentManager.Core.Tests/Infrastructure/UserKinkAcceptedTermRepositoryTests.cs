using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Infrastructure.Data;
using KinkConsentManager.Core.Infrastructure.Repositories;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;

namespace KinkConsentManager.Core.Tests.Infrastructure;

[TestFixture]
public sealed class UserKinkAcceptedTermRepositoryTests
{
    private static readonly DateTime FirstAcceptedAt = new(2026, 12, 12, 22, 0, 0, DateTimeKind.Utc);

    private CountingInterceptor _saves = null!;
    private KinkConsentManagerDbContext _db = null!;
    private UserKinkAcceptedTermRepository _repository = null!;
    private UserKinkRepository _userRepository = null!;

    [SetUp]
    public void SetUp()
    {
        _saves = new CountingInterceptor();
        var options = new DbContextOptionsBuilder<KinkConsentManagerDbContext>()
            .UseInMemoryDatabase($"AcceptedTermRepo_{Guid.NewGuid():N}")
            .AddInterceptors(_saves)
            .Options;
        _db = new KinkConsentManagerDbContext(options);
        var scope = new KinkConsentManagerDbContextScope(_db, options: options);
        _repository = new UserKinkAcceptedTermRepository(scope, NullAppLogger.Instance);
        _userRepository = new UserKinkRepository(scope, NullAppLogger.Instance);
    }

    [TearDown]
    public void TearDown() => _db.Dispose();

    [Test]
    public async Task RecordAcceptanceAsync_WhenThereIsNoPreviousAcceptance_ShouldInsertCurrentRowWithoutArchivedOnes()
    {
        // Cenário: Conta sem aceite registrado grava o primeiro aceite (1.1.0).
        // Objetivo: Insere o aceite vigente (UserKinkId preenchido, sem motivo) e não há linha arquivada (nada a substituir).
        var userId = await CreateUserAsync("First_User");

        var persisted = await _repository.RecordAcceptanceAsync(NewAcceptance(userId, TermsConsentVersionType.V1_1_0));

        using (Assert.EnterMultipleScope())
        {
            persisted.Should().NotBeNull();
            (await _db.UserKinkAcceptedTerms.AsNoTracking().CountAsync(t => t.UserKinkId == userId)).Should().Be(1);
            (await ArchivedAsync()).Should().BeEmpty();
        }
    }

    [Test]
    public async Task RecordAcceptanceAsync_WhenPreviousVersionExists_ShouldReleaseOldRowWithAllFieldsAndInsertNewOneInOneSave()
    {
        // Cenário: Quem aceitou a 1.0.0 (com IP, login, idioma, hash e data de publicação) aceita a 1.1.0.
        // Objetivo: A linha antiga é solta do usuário (SupersededByNewVersion, sem data de exclusão) preservando toda a prova, a nova
        // linha vigente é inserida no mesmo SaveChanges e não há cópia nem exclusão.
        var userId = await CreateUserAsync("Upgrade_User");
        var oldTerm = await SeedAcceptanceAsync(userId, TermsConsentVersionType.V1_0_0);
        _saves.Reset();

        var incoming = NewAcceptance(userId, TermsConsentVersionType.V1_1_0);
        incoming.AcceptedIp = "198.51.100.9";
        incoming.TermsContentSha256 = new string('b', 64);
        incoming.TermsPublishedAtUtc = new DateTime(2026, 12, 18, 0, 0, 0, DateTimeKind.Utc);
        var persisted = await _repository.RecordAcceptanceAsync(incoming);

        var archive = await _db.UserKinkAcceptedTerms.AsNoTracking().SingleAsync(t => t.Id == oldTerm.Id);
        var current = await _db.UserKinkAcceptedTerms.AsNoTracking().SingleAsync(t => t.UserKinkId == userId);
        using (Assert.EnterMultipleScope())
        {
            _saves.Count.Should().Be(1, "a linha antiga solta e a nova inserida saem no mesmo SaveChanges");
            (await _db.UserKinkAcceptedTerms.AsNoTracking().CountAsync()).Should().Be(2);
            persisted!.ConsentVersion.Should().Be(TermsConsentVersionType.V1_1_0);
            current.Id.Should().NotBe(oldTerm.Id).And.Be(persisted.Id);
            current.ConsentVersion.Should().Be(TermsConsentVersionType.V1_1_0);
            current.AcceptedIp.Should().Be("198.51.100.9");
            current.TermsContentSha256.Should().Be(new string('b', 64));
            current.TermsLanguage.Should().Be("en-US");
            current.TermsPublishedAtUtc.Should().Be(new DateTime(2026, 12, 18, 0, 0, 0, DateTimeKind.Utc));
            current.Source.Should().Be(TermsAcceptanceSourceType.ExternalLoginPrompt);
            current.LoginSnapshot.Should().Be("snapshot");
            current.ArchiveReason.Should().BeNull();
            current.OriginalUserKinkId.Should().BeNull();
            current.ArchivedAtUtc.Should().BeNull();

            archive.UserKinkId.Should().BeNull();
            archive.OriginalUserKinkId.Should().Be(userId);
            archive.ConsentType.Should().Be(TermsConsentType.TermsOfUse);
            archive.ConsentVersion.Should().Be(TermsConsentVersionType.V1_0_0);
            archive.AcceptedAtUtc.Should().Be(FirstAcceptedAt);
            archive.AcceptedIp.Should().Be("203.0.113.7");
            archive.Source.Should().Be(TermsAcceptanceSourceType.EmailRegistration);
            archive.LoginSnapshot.Should().Be("Seed_Login");
            archive.TermsLanguage.Should().Be("pt-BR");
            archive.TermsContentSha256.Should().Be(new string('a', 64));
            archive.TermsPublishedAtUtc.Should().Be(new DateTime(2026, 12, 1, 0, 0, 0, DateTimeKind.Utc));
            archive.ArchiveReason.Should().Be(TermsArchiveReasonType.SupersededByNewVersion);
            archive.AccountDeletedAtUtc.Should().BeNull();
            archive.ArchivedAtUtc.Should().NotBeNull();
        }
    }

    [Test]
    public async Task RecordAcceptanceAsync_WhenSameVersionIsRepeated_ShouldNotArchiveAgainNorChangeOriginalProof()
    {
        // Cenário: A pessoa aceita a 1.1.0 duas vezes (duplo clique ou nova aba), com IP e data diferentes na segunda.
        // Objetivo: A repetição não gera arquivo, não faz SaveChanges e não altera a prova original (data, IP e hash).
        var userId = await CreateUserAsync("Repeat_User");
        await SeedAcceptanceAsync(userId, TermsConsentVersionType.V1_0_0);
        var first = NewAcceptance(userId, TermsConsentVersionType.V1_1_0);
        await _repository.RecordAcceptanceAsync(first);
        var archivesAfterFirst = (await ArchivedAsync()).Count;
        _saves.Reset();

        var second = NewAcceptance(userId, TermsConsentVersionType.V1_1_0);
        second.AcceptedAtUtc = first.AcceptedAtUtc.AddMinutes(5);
        second.AcceptedIp = "192.0.2.200";
        await _repository.RecordAcceptanceAsync(second);

        var stored = await _db.UserKinkAcceptedTerms.AsNoTracking().SingleAsync(t => t.UserKinkId == userId);
        using (Assert.EnterMultipleScope())
        {
            archivesAfterFirst.Should().Be(1);
            (await ArchivedAsync()).Should().ContainSingle();
            _saves.Count.Should().Be(0);
            stored.AcceptedAtUtc.Should().Be(first.AcceptedAtUtc);
            stored.AcceptedIp.Should().Be(first.AcceptedIp);
        }
    }

    [Test]
    public async Task RecordAcceptanceAsync_WhenStoredVersionIsNewerThanIncoming_ShouldKeepStoredAcceptance()
    {
        // Cenário: Rollback de configuração: o aceite gravado é da 1.1.0 e chega um aceite da 1.0.0.
        // Objetivo: Nunca rebaixar a prova: nada é alterado e nada é arquivado.
        var userId = await CreateUserAsync("Newer_User");
        await SeedAcceptanceAsync(userId, TermsConsentVersionType.V1_1_0);

        await _repository.RecordAcceptanceAsync(NewAcceptance(userId, TermsConsentVersionType.V1_0_0));

        using (Assert.EnterMultipleScope())
        {
            (await _db.UserKinkAcceptedTerms.AsNoTracking().SingleAsync(t => t.UserKinkId == userId))
                .ConsentVersion.Should().Be(TermsConsentVersionType.V1_1_0);
            (await ArchivedAsync()).Should().BeEmpty();
        }
    }

    [Test]
    public async Task RecordAcceptanceAsync_WhenAccountNoLongerExists_ShouldReturnNullAndWriteNothing()
    {
        // Cenário: A conta foi excluída antes da gravação do aceite.
        // Objetivo: Devolve nulo e não grava aceite órfão.
        var persisted = await _repository.RecordAcceptanceAsync(NewAcceptance(987654, TermsConsentVersionType.V1_1_0));

        using (Assert.EnterMultipleScope())
        {
            persisted.Should().BeNull();
            (await _db.UserKinkAcceptedTerms.AsNoTracking().CountAsync()).Should().Be(0);
        }
    }

    [Test]
    public async Task HardDeleteWithCascadeAsync_AfterNewAcceptance_ShouldKeepTwoArchivedRowsAndNoCurrentOne()
    {
        // Cenário: A pessoa aceita a 1.1.0 (soltando a 1.0.0) e depois exclui a conta.
        // Objetivo: Ficam 2 linhas arquivadas (a 1.0.0 substituída e a 1.1.0 solta com a conta), 0 vigente, sem duplicar nem copiar.
        var userId = await CreateUserAsync("Delete_After_User");
        await SeedAcceptanceAsync(userId, TermsConsentVersionType.V1_0_0);
        await _repository.RecordAcceptanceAsync(NewAcceptance(userId, TermsConsentVersionType.V1_1_0));

        await _userRepository.HardDeleteWithCascadeAsync(userId);

        var rows = await _db.UserKinkAcceptedTerms.AsNoTracking().ToListAsync();
        using (Assert.EnterMultipleScope())
        {
            (await _db.UserKinks.AsNoTracking().AnyAsync(u => u.Id == userId)).Should().BeFalse();
            rows.Should().HaveCount(2);
            rows.Should().OnlyContain(r => r.UserKinkId == null && r.OriginalUserKinkId == userId && r.ArchivedAtUtc != null);
            rows.Select(a => (a.ConsentVersion, a.ArchiveReason)).Should().BeEquivalentTo(new (TermsConsentVersionType, TermsArchiveReasonType?)[]
            {
                (TermsConsentVersionType.V1_0_0, TermsArchiveReasonType.SupersededByNewVersion),
                (TermsConsentVersionType.V1_1_0, TermsArchiveReasonType.AccountDeleted)
            });
            rows.Single(a => a.ArchiveReason == TermsArchiveReasonType.SupersededByNewVersion)
                .AccountDeletedAtUtc.Should().BeNull();
            rows.Single(a => a.ArchiveReason == TermsArchiveReasonType.AccountDeleted)
                .AccountDeletedAtUtc.Should().NotBeNull();
        }
    }

    [Test]
    public async Task RecordAcceptanceAsync_WhenContentIsAttached_ShouldKeepItOnTheArchivedRowAfterSupersessionAndAccountDeletion()
    {
        // Cenário: A 1.0.0 foi aceita com conteúdo comprimido; a pessoa aceita a 1.1.0 (com outro conteúdo) e depois exclui a conta.
        // Objetivo: Cada linha arquivada mantém o seu próprio conteúdo e algoritmo; nada é trocado nem apagado.
        var userId = await CreateUserAsync("Content_User");
        var first = NewAcceptance(userId, TermsConsentVersionType.V1_0_0);
        first.Content = new UserKinkAcceptedTermContent { AcceptedContentCompressed = [1, 2, 3], AcceptedContentCompression = ECompressionType.Zstd };
        await _repository.RecordAcceptanceAsync(first);
        var second = NewAcceptance(userId, TermsConsentVersionType.V1_1_0);
        second.Content = new UserKinkAcceptedTermContent { AcceptedContentCompressed = [9, 8, 7, 6], AcceptedContentCompression = ECompressionType.GZip };
        await _repository.RecordAcceptanceAsync(second);

        await _userRepository.HardDeleteWithCascadeAsync(userId);

        var rows = await _db.UserKinkAcceptedTerms.AsNoTracking().Include(t => t.Content).OrderBy(t => t.ConsentVersion).ToListAsync();
        using (Assert.EnterMultipleScope())
        {
            rows.Should().HaveCount(2);
            rows[0].Content!.AcceptedContentCompressed.Should().Equal(1, 2, 3);
            rows[0].Content!.AcceptedContentCompression.Should().Be(ECompressionType.Zstd);
            rows[1].Content!.AcceptedContentCompressed.Should().Equal(9, 8, 7, 6);
            rows[1].Content!.AcceptedContentCompression.Should().Be(ECompressionType.GZip);
        }
    }

    private Task<List<UserKinkAcceptedTerm>> ArchivedAsync() =>
        _db.UserKinkAcceptedTerms.AsNoTracking().Where(t => t.ArchiveReason != null).ToListAsync();

    private async Task<long> CreateUserAsync(string login)
    {
        var user = new UserKink { PasswordHash = "$2a$11$termshash", IsActive = true };
        user.SetLogin(login);
        _db.UserKinks.Add(user);
        await _db.SaveChangesAsync();
        _db.ChangeTracker.Clear();
        return user.Id;
    }

    private async Task<UserKinkAcceptedTerm> SeedAcceptanceAsync(long userId, TermsConsentVersionType version)
    {
        var term = new UserKinkAcceptedTerm
        {
            UserKinkId = userId,
            ConsentType = TermsConsentType.TermsOfUse,
            ConsentVersion = version,
            Accepted = true,
            AcceptedAtUtc = FirstAcceptedAt,
            AcceptedIp = "203.0.113.7",
            Source = TermsAcceptanceSourceType.EmailRegistration,
            LoginSnapshot = "Seed_Login",
            TermsLanguage = "pt-BR",
            TermsContentSha256 = new string('a', 64),
            TermsPublishedAtUtc = new DateTime(2026, 12, 1, 0, 0, 0, DateTimeKind.Utc)
        };
        _db.UserKinkAcceptedTerms.Add(term);
        await _db.SaveChangesAsync();
        _db.ChangeTracker.Clear();
        return term;
    }

    private static UserKinkAcceptedTerm NewAcceptance(long userId, TermsConsentVersionType version) => new()
    {
        UserKinkId = userId,
        ConsentType = TermsConsentType.TermsOfUse,
        ConsentVersion = version,
        Accepted = true,
        AcceptedAtUtc = DateTime.UtcNow,
        AcceptedIp = "198.51.100.1",
        Source = TermsAcceptanceSourceType.ExternalLoginPrompt,
        LoginSnapshot = "snapshot",
        TermsLanguage = "en-US",
        TermsContentSha256 = new string('c', 64)
    };

    private sealed class CountingInterceptor : SaveChangesInterceptor
    {
        public int Count { get; private set; }

        public void Reset() => Count = 0;

        public override ValueTask<InterceptionResult<int>> SavingChangesAsync(
            DbContextEventData eventData,
            InterceptionResult<int> result,
            CancellationToken cancellationToken = default)
        {
            Count++;
            return base.SavingChangesAsync(eventData, result, cancellationToken);
        }
    }
}
