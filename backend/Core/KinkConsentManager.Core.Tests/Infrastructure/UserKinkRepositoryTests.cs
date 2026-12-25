using System.Security.Cryptography;
using KinkConsentManager.Core.Domain.DTOs.Compression;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Security;
using KinkConsentManager.Core.Infrastructure.Data;
using KinkConsentManager.Core.Infrastructure.Repositories;
using KinkConsentManager.Core.Service.Security;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Compression;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;
using SmartCoreHub.Core.SDK.Domain.ValueObjects;
using SmartCoreHub.Core.SDK.Service.Compression.DI;
using SmartCoreHub.Core.SDK.Domain.Security.Protection;
using SmartCoreHub.Core.SDK.Service.Security.Protection;

namespace KinkConsentManager.Core.Tests.Infrastructure;

[TestFixture]
public sealed class UserKinkRepositoryTests
{
    private KinkConsentManagerDbContext _dbContext = null!;
    private KinkConsentManagerDbContextScope _dbScope = null!;
    private UserIdentityProtectionService _identityProtection = null!;
    private UserKinkRepository _repository = null!;
    private readonly List<KinkConsentManagerDbContext> _extraContexts = [];

    [SetUp]
    public async Task SetUp()
    {
        var options = new DbContextOptionsBuilder<KinkConsentManagerDbContext>()
            .UseInMemoryDatabase($"UserKinkRepoTests_{Guid.NewGuid():N}")
            .Options;

        var crypto = new CryptoKeyRingOptions
        {
            Pepper = new KeyRingOptions
            {
                CurrentVersion = 1,
                Keys = new Dictionary<string, string> { ["1"] = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)) }
            },
            Kek = new KeyRingOptions
            {
                CurrentVersion = 1,
                Keys = new Dictionary<string, string> { ["1"] = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)) }
            }
        };
        var keyProvider = new ConfigurationVersionedKeyProvider(Options.Create(crypto));
        var hasher = new IdentifierHasher(keyProvider);
        using var sp = new ServiceCollection().AddCompressionServices().BuildServiceProvider();
        var cipher = new EnvelopePayloadCipher(keyProvider, sp.GetRequiredService<ICompressionService>(), KcmCryptoConventions.CreateEnvelopeOptions());
        var profileProtector = new ProfilePayloadProtector(cipher, Options.Create(new ApplicationCompressionOptions()));

        _identityProtection = new UserIdentityProtectionService(hasher, profileProtector);

        _dbContext = new KinkConsentManagerDbContext(options);
        _dbScope = new KinkConsentManagerDbContextScope(_dbContext, options: options);
        _repository = new UserKinkRepository(_dbScope, NullAppLogger.Instance);

        var user = new UserKink
        {
            PasswordHash = "$2a$11$hashedpasswordvalue",
            IsActive = true
        };
        user.SetLogin("Alex_Silva");
        _identityProtection.ApplyLoginProtection(user);
        user.SetEmail("Alex.Silva@Example.com");
        _identityProtection.ApplyEmailPepper(user, new Email("Alex.Silva@Example.com"));

        _dbContext.UserKinks.Add(user);
        await _dbContext.SaveChangesAsync();
    }

    [TearDown]
    public void TearDown()
    {
        foreach (var extra in _extraContexts)
        {
            extra.Dispose();
        }

        _extraContexts.Clear();
        _dbContext.Dispose();
    }

    [Test]
    public async Task GetByLoginBlindIndexesAsync_WhenMatchingIndexExists_ShouldReturnUserWithoutHydratingLogin()
    {
        var indexes = _identityProtection.ComputeLoginBlindIndexes("alex_silva");

        var found = await _repository.GetByLoginBlindIndexesAsync(indexes);

        found.Should().NotBeNull();
        found!.LoginBlindIndex.Should().HaveLength(64);
        found.LoginProtected.Should().StartWith("KCM1:");
        _identityProtection.ReadLogin(found).Should().Be("Alex_Silva");
    }

    [Test]
    public async Task GetByLoginBlindIndexesAsync_WhenEmpty_ShouldReturnNull()
    {
        var found = await _repository.GetByLoginBlindIndexesAsync(Array.Empty<string>());

        found.Should().BeNull();
    }

    [Test]
    public async Task GetByEmailHashesAsync_WhenPepperedOrLegacyMatches_ShouldReturnUser()
    {
        var email = new Email("ALEX.SILVA@EXAMPLE.COM");
        var peppered = _identityProtection.ComputePepperedEmailHashes(email);
        var legacy = _identityProtection.ComputeLegacyEmailHash(email);

        var foundByPepper = await _repository.GetByEmailHashesAsync(peppered, legacy);
        var foundByLegacyFallback = await _repository.GetByEmailHashesAsync(Array.Empty<string>(), legacy);

        foundByPepper.Should().NotBeNull();
        foundByLegacyFallback.Should().NotBeNull();
        foundByLegacyFallback!.EmailHash.Should().Be(EmailHashHelper.ComputeHash("alex.silva@example.com"));
    }

    [Test]
    public async Task GetIdentityByLoginBlindIndexesAsync_ShouldReturnUserWithoutRelationsOrNull()
    {
        // Cenário: Usuário com vínculo externo e aceite gravados.
        // Objetivo: Identificar pelo índice cego sem carregar relações; índice desconhecido ou vazio não casa.
        await SeedRelationsAsync();

        var found = await _repository.GetIdentityByLoginBlindIndexesAsync(
            _identityProtection.ComputeLoginBlindIndexes("alex_silva"));
        var missing = await _repository.GetIdentityByLoginBlindIndexesAsync(
            _identityProtection.ComputeLoginBlindIndexes("outro_user"));
        var empty = await _repository.GetIdentityByLoginBlindIndexesAsync(Array.Empty<string>());

        using (Assert.EnterMultipleScope())
        {
            found.Should().NotBeNull();
            found!.ExternalLogins.Should().BeEmpty();
            found.AcceptedTerm.Should().BeNull();
            missing.Should().BeNull();
            empty.Should().BeNull();
            _dbContext.ChangeTracker.Entries().Should().BeEmpty();
        }
    }

    [Test]
    public async Task GetIdentityByEmailHashesAsync_ShouldMatchPepperThenLegacyWithoutRelations()
    {
        // Cenário: E-mail cadastrado com hash com pepper e legado.
        // Objetivo: Casar pelo pepper ou pelo legado sem carregar relações; e-mail desconhecido não casa.
        await SeedRelationsAsync();
        var (legacyOnlyId, pepperOnlyId, sharedEmail) = await SeedUsersSplitByHashAsync();
        var email = new Email("alex.silva@example.com");
        var other = new Email("outro@example.com");

        var byPepper = await _repository.GetIdentityByEmailHashesAsync(
            _identityProtection.ComputePepperedEmailHashes(email), string.Empty);
        var byLegacy = await _repository.GetIdentityByEmailHashesAsync(
            Array.Empty<string>(), _identityProtection.ComputeLegacyEmailHash(email));
        var missing = await _repository.GetIdentityByEmailHashesAsync(
            _identityProtection.ComputePepperedEmailHashes(other), _identityProtection.ComputeLegacyEmailHash(other));
        var pepperFirst = await _repository.GetIdentityByEmailHashesAsync(
            _identityProtection.ComputePepperedEmailHashes(sharedEmail),
            _identityProtection.ComputeLegacyEmailHash(sharedEmail));
        var legacyFallback = await _repository.GetIdentityByEmailHashesAsync(
            _identityProtection.ComputePepperedEmailHashes(other),
            _identityProtection.ComputeLegacyEmailHash(sharedEmail));

        using (Assert.EnterMultipleScope())
        {
            byPepper.Should().NotBeNull();
            byPepper!.ExternalLogins.Should().BeEmpty();
            byPepper.AcceptedTerm.Should().BeNull();
            byLegacy.Should().NotBeNull();
            missing.Should().BeNull();
            pepperFirst!.Id.Should().Be(pepperOnlyId);
            legacyFallback!.Id.Should().Be(legacyOnlyId);
            _dbContext.ChangeTracker.Entries().Should().BeEmpty();
        }
    }

    [Test]
    public async Task GetIdentityByExternalSubjectHashesAsync_ShouldMatchOnlySameProviderWithoutRelations()
    {
        // Cenário: Vínculo Google gravado.
        // Objetivo: Casar só pelo par (provedor, hash), sem carregar relações.
        await SeedRelationsAsync();
        string[] hashes = ["google-subject-hash"];

        var found = await _repository.GetIdentityByExternalSubjectHashesAsync(ExternalIdentityProvider.Google, hashes);
        var otherProvider = await _repository.GetIdentityByExternalSubjectHashesAsync(ExternalIdentityProvider.Microsoft, hashes);
        var unknown = await _repository.GetIdentityByExternalSubjectHashesAsync(ExternalIdentityProvider.Google, ["x"]);
        var none = await _repository.GetIdentityByExternalSubjectHashesAsync(ExternalIdentityProvider.None, hashes);

        using (Assert.EnterMultipleScope())
        {
            found.Should().NotBeNull();
            found!.ExternalLogins.Should().BeEmpty();
            found.AcceptedTerm.Should().BeNull();
            otherProvider.Should().BeNull();
            unknown.Should().BeNull();
            none.Should().BeNull();
            _dbContext.ChangeTracker.Entries().Should().BeEmpty();
        }
    }

    // Dois usuários para o mesmo e-mail: o só com hash legado é gravado primeiro, para a ordem da consulta decidir.
    private async Task<(long LegacyOnlyId, long PepperOnlyId, Email Email)> SeedUsersSplitByHashAsync()
    {
        var email = new Email("split@example.com");
        var legacyOnly = new UserKink { IsActive = true };
        legacyOnly.SetEmail(email);
        var pepperOnly = new UserKink { IsActive = true };
        _identityProtection.ApplyEmailPepper(pepperOnly, email);
        _dbContext.UserKinks.Add(legacyOnly);
        await _dbContext.SaveChangesAsync();
        _dbContext.UserKinks.Add(pepperOnly);
        await _dbContext.SaveChangesAsync();
        _dbContext.ChangeTracker.Clear();
        return (legacyOnly.Id, pepperOnly.Id, email);
    }

    private async Task SeedRelationsAsync()
    {
        var userId = await _dbContext.UserKinks.Select(u => u.Id).SingleAsync();
        _dbContext.Set<UserKinkExternalLogin>().Add(new UserKinkExternalLogin
        {
            UserKinkId = userId,
            Provider = ExternalIdentityProvider.Google,
            ProviderSubjectHash = "google-subject-hash",
            LinkedAtUtc = DateTime.UtcNow
        });
        _dbContext.UserKinkAcceptedTerms.Add(new UserKinkAcceptedTerm
        {
            UserKinkId = userId,
            AcceptedAtUtc = DateTime.UtcNow
        });
        await _dbContext.SaveChangesAsync();
        _dbContext.ChangeTracker.Clear();
    }

    [Test]
    public async Task LoginBlindIndexExistsAsync_ShouldReturnExpectedBoolean()
    {
        var existingIndexes = _identityProtection.ComputeLoginBlindIndexes("ALEX_SILVA");
        var missingIndexes = _identityProtection.ComputeLoginBlindIndexes("outro_user");

        var exists = await _repository.LoginBlindIndexExistsAsync(existingIndexes);
        var notExists = await _repository.LoginBlindIndexExistsAsync(missingIndexes);
        var empty = await _repository.LoginBlindIndexExistsAsync(Array.Empty<string>());

        exists.Should().BeTrue();
        notExists.Should().BeFalse();
        empty.Should().BeFalse();
    }

    [Test]
    public async Task EmailHashExistsAsync_ShouldReturnExpectedBoolean()
    {
        var existing = new Email("ALEX.SILVA@EXAMPLE.COM");
        var missing = new Email("novo@example.com");

        var exists = await _repository.EmailHashExistsAsync(
            _identityProtection.ComputePepperedEmailHashes(existing),
            _identityProtection.ComputeLegacyEmailHash(existing));
        var notExists = await _repository.EmailHashExistsAsync(
            _identityProtection.ComputePepperedEmailHashes(missing),
            _identityProtection.ComputeLegacyEmailHash(missing));

        exists.Should().BeTrue();
        notExists.Should().BeFalse();
    }

    [Test]
    public async Task ActiveLoginAndEmailExistsAsync_WhenOnlyPendingUserExists_ShouldReturnFalseWhileGenericExistsReturnTrue()
    {
        var pendingEmail = new Email("pending@example.com");
        var pending = new UserKink { PasswordHash = "$2a$11$pending", IsActive = false };
        pending.SetLogin("Pending_User");
        _identityProtection.ApplyLoginProtection(pending);
        pending.SetEmail(pendingEmail);
        _identityProtection.ApplyEmailPepper(pending, pendingEmail);
        _dbContext.UserKinks.Add(pending);
        await _dbContext.SaveChangesAsync();

        var pendingLoginIndexes = _identityProtection.ComputeLoginBlindIndexes("PENDING_USER");
        var pendingPeppered = _identityProtection.ComputePepperedEmailHashes(pendingEmail);
        var pendingLegacy = _identityProtection.ComputeLegacyEmailHash(pendingEmail);

        (await _repository.ActiveLoginBlindIndexExistsAsync(pendingLoginIndexes)).Should().BeFalse();
        (await _repository.ActiveEmailHashExistsAsync(pendingPeppered, pendingLegacy)).Should().BeFalse();
        (await _repository.LoginBlindIndexExistsAsync(pendingLoginIndexes)).Should().BeTrue();
        (await _repository.EmailHashExistsAsync(pendingPeppered, pendingLegacy)).Should().BeTrue();

        var activeEmail = new Email("ALEX.SILVA@EXAMPLE.COM");
        (await _repository.ActiveLoginBlindIndexExistsAsync(_identityProtection.ComputeLoginBlindIndexes("alex_silva"))).Should().BeTrue();
        (await _repository.ActiveEmailHashExistsAsync(
            _identityProtection.ComputePepperedEmailHashes(activeEmail),
            _identityProtection.ComputeLegacyEmailHash(activeEmail))).Should().BeTrue();
        (await _repository.ActiveLoginBlindIndexExistsAsync(Array.Empty<string>())).Should().BeFalse();
    }

    [Test]
    public async Task GetByActivationTokenHashAsync_ShouldReturnUserOnlyForMatchingHash()
    {
        var pendingEmail = new Email("pending@example.com");
        var pending = new UserKink
        {
            PasswordHash = "$2a$11$pending",
            IsActive = false,
            ActivationTokenHash = "ABC123HASH",
            ActivationTokenExpiresAtUtc = DateTime.UtcNow.AddHours(24)
        };
        pending.SetLogin("Pending_User");
        _identityProtection.ApplyLoginProtection(pending);
        pending.SetEmail(pendingEmail);
        _identityProtection.ApplyEmailPepper(pending, pendingEmail);
        _dbContext.UserKinks.Add(pending);
        await _dbContext.SaveChangesAsync();

        var found = await _repository.GetByActivationTokenHashAsync("ABC123HASH");
        var unknown = await _repository.GetByActivationTokenHashAsync("OTHER");
        var blank = await _repository.GetByActivationTokenHashAsync(" ");

        found.Should().NotBeNull();
        _identityProtection.ReadLogin(found!).Should().Be("Pending_User");
        unknown.Should().BeNull();
        blank.Should().BeNull();
    }

    [Test]
    public async Task GetByEmailHashesAsync_ThenApplyEmailPepperAndUpdateAsync_ShouldPersistPepperedHashAndVersion()
    {
        var legacyEmail = new Email("legacy.migration@example.com");
        var legacyUser = new UserKink
        {
            PasswordHash = "$2a$11$legacy",
            IsActive = true,
            EmailHashPeppered = null,
            EmailHashPepperedVersion = null
        };
        legacyUser.SetLogin("Legacy_Migrator");
        _identityProtection.ApplyLoginProtection(legacyUser);
        legacyUser.SetEmail(legacyEmail);
        _dbContext.UserKinks.Add(legacyUser);
        await _dbContext.SaveChangesAsync();
        var userId = legacyUser.Id;
        _dbContext.ChangeTracker.Clear();

        var loaded = await _repository.GetByEmailHashesAsync(
            _identityProtection.ComputePepperedEmailHashes(legacyEmail),
            _identityProtection.ComputeLegacyEmailHash(legacyEmail));
        loaded.Should().NotBeNull();
        loaded!.EmailHashPeppered.Should().BeNull();

        _identityProtection.ApplyEmailPepper(loaded, legacyEmail).Should().BeTrue();
        loaded.LastLoginAt = DateTime.UtcNow;
        loaded.UpdateTimestamp();
        await _repository.UpdateAsync(loaded);
        _dbContext.ChangeTracker.Clear();

        var persisted = await _dbContext.UserKinks.AsNoTracking().SingleAsync(u => u.Id == userId);
        var (expectedHash, expectedVersion) = _identityProtection.ComputeCurrentPepperedEmailHash(legacyEmail);
        persisted.EmailHashPeppered.Should().Be(expectedHash);
        persisted.EmailHashPepperedVersion.Should().Be(expectedVersion);
    }

    [Test]
    public async Task HardDeleteWithCascadeAsync_WhenUserHasAllAssociatedRecords_ShouldRemoveAllUserTablesAndReturnAllShareTokens()
    {
        // Cenário: Usuário possui registros em todas as tabelas vinculadas (Profile, Checklist, Share, RefreshToken, ExternalLogin, AcceptedTerm).
        // Objetivo: Garantir remoção integral em cascata (R-GOV-ACCOUNT-DELETION) sem resíduos no banco e sem afetar outros usuários.
        var bystanderId = await _dbContext.UserKinks.Select(u => u.Id).SingleAsync();
        var targetEmail = new Email("delete.me@example.com");
        var checklistShareToken = Guid.NewGuid();
        var activeShareToken = Guid.NewGuid();

        var targetUser = new UserKink
        {
            PasswordHash = "$2a$11$deletehash",
            IsActive = true
        };
        targetUser.SetLogin("Delete_Target");
        _identityProtection.ApplyLoginProtection(targetUser);
        targetUser.SetEmail(targetEmail);
        _identityProtection.ApplyEmailPepper(targetUser, targetEmail);
        _dbContext.UserKinks.Add(targetUser);
        await _dbContext.SaveChangesAsync();

        var checklist = new UserKinkCheclist
        {
            UserKinkId = targetUser.Id,
            IsCurrent = true,
            VersionType = ChecklistVersionType.Complete,
            AnswersJsonProtected = "KCM1:checklist"
        };
        _dbContext.UserKinkCheclists.Add(checklist);
        await _dbContext.SaveChangesAsync();

        _dbContext.UserKinkProfiles.Add(new UserKinkProfile
        {
            UserKinkId = targetUser.Id,
            MetadataProtected = "KCM1:profile"
        });
        _dbContext.UserKinkChecklistShares.Add(new UserKinkChecklistShare
        {
            UserKinkCheclistId = checklist.Id,
            UserKinkId = targetUser.Id,
            ShareToken = checklistShareToken,
            Label = "legacy-share",
            IsActive = true
        });
        _dbContext.UserKinkChecklistShares.Add(new UserKinkChecklistShare
        {
            UserKinkCheclistId = checklist.Id,
            UserKinkId = targetUser.Id,
            ShareToken = activeShareToken,
            Label = "2026-12-12 22:00 UTC",
            IncludeProfile = true
        });
        _dbContext.UserKinkRefreshTokens.Add(new UserKinkRefreshToken
        {
            UserKinkId = targetUser.Id,
            TokenHash = "REFRESH_TOKEN_HASH_DELETE_TEST",
            ExpiresAtUtc = DateTime.UtcNow.AddDays(7)
        });
        _dbContext.UserKinkExternalLogins.Add(new UserKinkExternalLogin
        {
            UserKinkId = targetUser.Id,
            Provider = ExternalIdentityProvider.Google,
            ProviderSubjectHash = "GOOGLE_SUBJECT_HASH_DELETE_TEST",
            LinkedAtUtc = DateTime.UtcNow
        });
        var acceptedAtUtc = new DateTime(2026, 12, 12, 22, 0, 0, DateTimeKind.Utc);
        var acceptedTerm = new UserKinkAcceptedTerm
        {
            UserKinkId = targetUser.Id,
            ConsentType = TermsConsentType.TermsOfUse,
            ConsentVersion = TermsConsentVersionType.V1_0_0,
            Accepted = true,
            AcceptedAtUtc = acceptedAtUtc,
            AcceptedIp = "203.0.113.7",
            Source = TermsAcceptanceSourceType.EmailRegistration,
            LoginSnapshot = "Delete_Target",
            TermsLanguage = "pt-BR",
            TermsContentSha256 = new string('d', 64),
            TermsPublishedAtUtc = new DateTime(2026, 12, 1, 0, 0, 0, DateTimeKind.Utc)
        };
        _dbContext.UserKinkAcceptedTerms.Add(acceptedTerm);
        await _dbContext.SaveChangesAsync();
        var acceptedTermId = acceptedTerm.Id;
        _dbContext.ChangeTracker.Clear();

        var returnedTokens = await _repository.HardDeleteWithCascadeAsync(targetUser.Id);
        _dbContext.ChangeTracker.Clear();

        using (Assert.EnterMultipleScope())
        {
            returnedTokens.Should().BeEquivalentTo([checklistShareToken, activeShareToken]);
            (await _dbContext.UserKinks.AnyAsync(u => u.Id == targetUser.Id)).Should().BeFalse();
            (await _dbContext.UserKinkProfiles.AnyAsync(p => p.UserKinkId == targetUser.Id)).Should().BeFalse();
            (await _dbContext.UserKinkCheclists.AnyAsync(c => c.UserKinkId == targetUser.Id)).Should().BeFalse();
            (await _dbContext.UserKinkChecklistShares.AnyAsync(s => s.UserKinkId == targetUser.Id)).Should().BeFalse();
            (await _dbContext.UserKinkRefreshTokens.AnyAsync(r => r.UserKinkId == targetUser.Id)).Should().BeFalse();
            (await _dbContext.UserKinkExternalLogins.AnyAsync(l => l.UserKinkId == targetUser.Id)).Should().BeFalse();
            (await _dbContext.UserKinkAcceptedTerms.AnyAsync(t => t.UserKinkId == targetUser.Id)).Should().BeFalse("nenhum aceite vigente sobra para a conta apagada");
            (await _dbContext.UserKinks.AnyAsync(u => u.Id == bystanderId)).Should().BeTrue();
        }

        var archive = await _dbContext.UserKinkAcceptedTerms.AsNoTracking().SingleAsync();
        using (Assert.EnterMultipleScope())
        {
            archive.OriginalUserKinkId.Should().Be(targetUser.Id);
            archive.Id.Should().Be(acceptedTermId, "a própria linha é solta da conta, sem cópia");
            archive.UserKinkId.Should().BeNull();
            archive.ConsentType.Should().Be(TermsConsentType.TermsOfUse);
            archive.ConsentVersion.Should().Be(TermsConsentVersionType.V1_0_0);
            archive.AcceptedAtUtc.Should().Be(acceptedAtUtc);
            archive.AcceptedIp.Should().Be("203.0.113.7");
            archive.Source.Should().Be(TermsAcceptanceSourceType.EmailRegistration);
            archive.LoginSnapshot.Should().Be("Delete_Target");
            archive.ArchiveReason.Should().Be(TermsArchiveReasonType.AccountDeleted);
            archive.ArchivedAtUtc.Should().NotBeNull();
            archive.AccountDeletedAtUtc.Should().NotBeNull();
            archive.TermsPublishedAtUtc.Should().Be(new DateTime(2026, 12, 1, 0, 0, 0, DateTimeKind.Utc));
            archive.TermsLanguage.Should().Be("pt-BR");
            archive.TermsContentSha256.Should().Be(new string('d', 64));
        }
    }

    [Test]
    public async Task HardDeleteWithCascadeAsync_WhenUserHasNoAcceptedTerm_ShouldNotCreateArchivedRow()
    {
        // Cenário: Conta sem aceite de Termos registrado.
        // Objetivo: Não há prova a guardar, então nenhum registro de arquivo é criado e a conta é removida.
        var userId = await CreateUserWithTermAsync("No_Term_User", withTerm: false, isActive: true);

        await _repository.HardDeleteWithCascadeAsync(userId);
        _dbContext.ChangeTracker.Clear();

        using (Assert.EnterMultipleScope())
        {
            (await _dbContext.UserKinks.AnyAsync(u => u.Id == userId)).Should().BeFalse();
            (await _dbContext.UserKinkAcceptedTerms.CountAsync()).Should().Be(0);
        }
    }

    [Test]
    public async Task HardDeleteWithCascadeAsync_WhenCalledTwice_ShouldNotDuplicateArchiveNorThrow()
    {
        // Cenário: A exclusão é repetida em sequência para a mesma conta (retry após a primeira já concluída).
        // Objetivo: A segunda chamada não lança nem duplica o arquivo. A concorrência de verdade é coberta pelos testes do catch de DbUpdateException.
        var userId = await CreateUserWithTermAsync("Twice_User", withTerm: true, isActive: true);

        await _repository.HardDeleteWithCascadeAsync(userId);
        var second = await _repository.HardDeleteWithCascadeAsync(userId);
        _dbContext.ChangeTracker.Clear();

        using (Assert.EnterMultipleScope())
        {
            second.Should().BeEmpty();
            (await _dbContext.UserKinkAcceptedTerms.CountAsync(a => a.OriginalUserKinkId == userId && a.UserKinkId == null && a.ArchiveReason == TermsArchiveReasonType.AccountDeleted)).Should().Be(1);
        }
    }

    [Test]
    public async Task HardDeleteWithCascadeAsync_WhenAccountIsInactive_ShouldStillArchiveAcceptedTerm()
    {
        // Cenário: Conta nunca ativada (IsActive = false) que já registrou o aceite no cadastro.
        // Objetivo: O aceite também é arquivado para contas inativas.
        var userId = await CreateUserWithTermAsync("Inactive_User", withTerm: true, isActive: false);

        await _repository.HardDeleteWithCascadeAsync(userId);
        _dbContext.ChangeTracker.Clear();

        using (Assert.EnterMultipleScope())
        {
            (await _dbContext.UserKinks.AnyAsync(u => u.Id == userId)).Should().BeFalse();
            (await _dbContext.UserKinkAcceptedTerms.CountAsync(a => a.OriginalUserKinkId == userId && a.UserKinkId == null && a.ArchiveReason == TermsArchiveReasonType.AccountDeleted)).Should().Be(1);
        }
    }

    [Test]
    public async Task HardDeleteWithCascadeAsync_WhenLoginIsRecreated_ShouldKeepOldArchiveSeparatedByOriginalId()
    {
        // Cenário: O mesmo login é reutilizado por uma conta nova após a exclusão da antiga, e a nova também é excluída.
        // Objetivo: O registro antigo é preservado e os dois ficam distintos por OriginalUserKinkId.
        var firstId = await CreateUserWithTermAsync("Reused_Login", withTerm: true, isActive: true);
        await _repository.HardDeleteWithCascadeAsync(firstId);
        _dbContext.ChangeTracker.Clear();

        var secondId = await CreateUserWithTermAsync("Reused_Login", withTerm: true, isActive: true);
        await _repository.HardDeleteWithCascadeAsync(secondId);
        _dbContext.ChangeTracker.Clear();

        var archives = await _dbContext.UserKinkAcceptedTerms.AsNoTracking()
            .Where(a => a.LoginSnapshot == "Reused_Login")
            .ToListAsync();
        using (Assert.EnterMultipleScope())
        {
            archives.Should().HaveCount(2);
            archives.Select(a => a.OriginalUserKinkId).Should().BeEquivalentTo(new long?[] { firstId, secondId });
            firstId.Should().NotBe(secondId);
        }
    }

    [Test]
    public async Task HardDeleteWithCascadeAsync_WhenSaveFailsAndAccountStillExists_ShouldRethrow()
    {
        // Cenário: O SaveChanges falha com DbUpdateException e a conta continua existindo (erro real, não exclusão concorrente).
        // Objetivo: O erro sobe e nenhum sucesso é devolvido sem a conta ter sido apagada.
        var scenario = await CreateFaultyScenarioAsync(_ => Task.CompletedTask);

        var act = async () => await scenario.Repository.HardDeleteWithCascadeAsync(scenario.UserId);

        await act.Should().ThrowAsync<DbUpdateException>();
        (await scenario.Side.UserKinks.AsNoTracking().AnyAsync(u => u.Id == scenario.UserId)).Should().BeTrue();
    }

    [Test]
    public async Task HardDeleteWithCascadeAsync_WhenSaveFailsAfterConcurrentDeleteThatReleasedTheRow_ShouldNotThrowNorDuplicate()
    {
        // Cenário: Outra execução solta o aceite (AccountDeleted) e apaga a conta entre a leitura e o SaveChanges desta; o SaveChanges desta falha.
        // Objetivo: Considera feito, não lança e não duplica nem altera a linha arquivada pela outra execução.
        var scenario = await CreateFaultyScenarioAsync(
            side => DeleteAccountAsConcurrentWorkerAsync(side, ConcurrentMode.ReleasesRow));

        var act = async () => await scenario.Repository.HardDeleteWithCascadeAsync(scenario.UserId);

        await act.Should().NotThrowAsync();
        var rows = await scenario.Side.UserKinkAcceptedTerms.AsNoTracking()
            .Where(a => a.OriginalUserKinkId == scenario.UserId).ToListAsync();
        using (Assert.EnterMultipleScope())
        {
            (await scenario.Side.UserKinks.AsNoTracking().AnyAsync(u => u.Id == scenario.UserId)).Should().BeFalse();
            rows.Should().ContainSingle();
            rows[0].ArchiveReason.Should().Be(TermsArchiveReasonType.AccountDeleted);
            rows[0].ArchivedAtUtc.Should().Be(ConcurrentArchivedAt);
        }
    }

    [Test]
    public async Task HardDeleteWithCascadeAsync_WhenSaveFailsAfterConcurrentDeleteThatRemovedTheRow_ShouldWriteTheProofAgain()
    {
        // Cenário: A conta e a linha do aceite somem por outro caminho; o SaveChanges desta execução falha.
        // Objetivo: A prova lida antes da falha é gravada de novo, já solta da conta, com conta original e motivo, para nunca se perder.
        var scenario = await CreateFaultyScenarioAsync(
            side => DeleteAccountAsConcurrentWorkerAsync(side, ConcurrentMode.DeletesRow));

        await scenario.Repository.HardDeleteWithCascadeAsync(scenario.UserId);

        var rows = await scenario.Side.UserKinkAcceptedTerms.AsNoTracking()
            .Where(a => a.OriginalUserKinkId == scenario.UserId)
            .ToListAsync();
        using (Assert.EnterMultipleScope())
        {
            rows.Should().ContainSingle();
            rows[0].UserKinkId.Should().BeNull();
            rows[0].LoginSnapshot.Should().Be("Faulty_User");
            rows[0].ArchiveReason.Should().Be(TermsArchiveReasonType.AccountDeleted);
            rows[0].ArchivedAtUtc.Should().NotBeNull();
            rows[0].AccountDeletedAtUtc.Should().NotBeNull();
        }
    }

    [Test]
    public async Task HardDeleteWithCascadeAsync_WhenSaveFailsAfterConcurrentDeleteThatOnlySetTheForeignKeyToNull_ShouldCompleteReasonAndOriginalAccount()
    {
        // Cenário: A conta é apagada por outro caminho e a linha do aceite fica só solta pelo SET NULL, sem conta original nem motivo.
        // Objetivo: A prova é completada (OriginalUserKinkId, AccountDeleted, datas) e nenhum dado dela é perdido.
        var scenario = await CreateFaultyScenarioAsync(
            side => DeleteAccountAsConcurrentWorkerAsync(side, ConcurrentMode.OnlyDeletesUser));

        await scenario.Repository.HardDeleteWithCascadeAsync(scenario.UserId);

        var rows = await scenario.Side.UserKinkAcceptedTerms.AsNoTracking().ToListAsync();
        using (Assert.EnterMultipleScope())
        {
            rows.Should().ContainSingle();
            rows[0].UserKinkId.Should().BeNull();
            rows[0].OriginalUserKinkId.Should().Be(scenario.UserId);
            rows[0].ArchiveReason.Should().Be(TermsArchiveReasonType.AccountDeleted);
            rows[0].AccountDeletedAtUtc.Should().NotBeNull();
            rows[0].LoginSnapshot.Should().Be("Faulty_User");
            rows[0].AcceptedIp.Should().Be("203.0.113.50");
        }
    }

    private static readonly DateTime ConcurrentArchivedAt = new(2026, 12, 19, 12, 0, 0, DateTimeKind.Utc);

    private enum ConcurrentMode
    {
        ReleasesRow,
        DeletesRow,
        OnlyDeletesUser
    }

    private static async Task DeleteAccountAsConcurrentWorkerAsync(KinkConsentManagerDbContext side, ConcurrentMode mode)
    {
        var user = await side.UserKinks.Include(u => u.AcceptedTerm).SingleAsync(u => u.AcceptedTerm != null);
        switch (mode)
        {
            case ConcurrentMode.ReleasesRow:
                user.AcceptedTerm!.UserKinkId = null;
                user.AcceptedTerm.OriginalUserKinkId = user.Id;
                user.AcceptedTerm.ArchiveReason = TermsArchiveReasonType.AccountDeleted;
                user.AcceptedTerm.ArchivedAtUtc = ConcurrentArchivedAt;
                user.AcceptedTerm.AccountDeletedAtUtc = ConcurrentArchivedAt;
                break;
            case ConcurrentMode.DeletesRow:
                side.UserKinkAcceptedTerms.Remove(user.AcceptedTerm!);
                break;
        }

        side.UserKinks.Remove(user);
        side.AllowAcceptedTermWrites = true;
        await side.SaveChangesAsync();
        side.AllowAcceptedTermWrites = false;
    }


    private async Task<FaultyScenario> CreateFaultyScenarioAsync(Func<KinkConsentManagerDbContext, Task> concurrentWork)
    {
        var databaseName = $"UserKinkRepoFaulty_{Guid.NewGuid():N}";
        var sideOptions = new DbContextOptionsBuilder<KinkConsentManagerDbContext>()
            .UseInMemoryDatabase(databaseName)
            .Options;
        var side = new KinkConsentManagerDbContext(sideOptions);
        _extraContexts.Add(side);

        var user = new UserKink { PasswordHash = "$2a$11$faultyhash", IsActive = true };
        user.SetLogin("Faulty_User");
        side.UserKinks.Add(user);
        await side.SaveChangesAsync();
        side.UserKinkAcceptedTerms.Add(new UserKinkAcceptedTerm
        {
            UserKinkId = user.Id,
            ConsentType = TermsConsentType.TermsOfUse,
            ConsentVersion = TermsConsentVersionType.V1_0_0,
            Accepted = true,
            AcceptedAtUtc = DateTime.UtcNow,
            AcceptedIp = "203.0.113.50",
            Source = TermsAcceptanceSourceType.EmailRegistration,
            LoginSnapshot = "Faulty_User"
        });
        await side.SaveChangesAsync();
        side.ChangeTracker.Clear();

        var interceptor = new ThrowOnFirstSaveInterceptor(() => concurrentWork(side));
        var faultyOptions = new DbContextOptionsBuilder<KinkConsentManagerDbContext>()
            .UseInMemoryDatabase(databaseName)
            .AddInterceptors(interceptor)
            .Options;
        var faultyContext = new KinkConsentManagerDbContext(faultyOptions);
        _extraContexts.Add(faultyContext);
        var repository = new UserKinkRepository(
            new KinkConsentManagerDbContextScope(faultyContext, options: faultyOptions),
            NullAppLogger.Instance);

        return new FaultyScenario(repository, side, user.Id);
    }

    private sealed record FaultyScenario(UserKinkRepository Repository, KinkConsentManagerDbContext Side, long UserId);

    private sealed class ThrowOnFirstSaveInterceptor(Func<Task> beforeThrow) : SaveChangesInterceptor
    {
        private bool _thrown;

        public override async ValueTask<InterceptionResult<int>> SavingChangesAsync(
            DbContextEventData eventData,
            InterceptionResult<int> result,
            CancellationToken cancellationToken = default)
        {
            if (_thrown)
            {
                return result;
            }

            _thrown = true;
            await beforeThrow();
            throw new DbUpdateException("Simulated save failure.");
        }
    }

    private async Task<long> CreateUserWithTermAsync(string login, bool withTerm, bool isActive)
    {
        var user = new UserKink
        {
            PasswordHash = "$2a$11$archivehash",
            IsActive = isActive
        };
        user.SetLogin(login);
        _dbContext.UserKinks.Add(user);
        await _dbContext.SaveChangesAsync();

        if (withTerm)
        {
            _dbContext.UserKinkAcceptedTerms.Add(new UserKinkAcceptedTerm
            {
                UserKinkId = user.Id,
                ConsentType = TermsConsentType.TermsOfUse,
                ConsentVersion = TermsConsentVersionType.V1_0_0,
                Accepted = true,
                AcceptedAtUtc = DateTime.UtcNow,
                Source = TermsAcceptanceSourceType.EmailRegistration,
                LoginSnapshot = login
            });
            await _dbContext.SaveChangesAsync();
        }

        _dbContext.ChangeTracker.Clear();
        return user.Id;
    }
}
