using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Infrastructure.Data;
using KinkConsentManager.Core.Infrastructure.Repositories;
using Microsoft.EntityFrameworkCore;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;

namespace KinkConsentManager.Core.Tests.Infrastructure;

/// <summary>
/// Login ou refresh lê o usuário (com o aceite) sem tracking; se outra requisição aceita a 1.1.0 antes da gravação,
/// o UpdateAsync do SDK não pode regravar o aceite antigo por cima do novo.
/// </summary>
[TestFixture]
public sealed class StaleAcceptedTermWriteTests
{
    private static readonly DateTime OldAcceptedAt = new(2026, 12, 1, 10, 0, 0, DateTimeKind.Utc);
    private static readonly DateTime NewAcceptedAt = new(2026, 12, 19, 10, 0, 0, DateTimeKind.Utc);

    private DbContextOptions<KinkConsentManagerDbContext> _options = null!;
    private readonly List<KinkConsentManagerDbContext> _contexts = [];
    private long _userId;

    [SetUp]
    public async Task SetUp()
    {
        _options = new DbContextOptionsBuilder<KinkConsentManagerDbContext>()
            .UseInMemoryDatabase($"StaleTerm_{Guid.NewGuid():N}")
            .Options;
        var db = NewContext();
        var user = new UserKink { PasswordHash = "$2a$11$stale", IsActive = true };
        user.SetLogin("Stale_User");
        db.UserKinks.Add(user);
        await db.SaveChangesAsync();
        _userId = user.Id;
        db.UserKinkAcceptedTerms.Add(new UserKinkAcceptedTerm
        {
            UserKinkId = _userId,
            ConsentType = TermsConsentType.TermsOfUse,
            ConsentVersion = TermsConsentVersionType.V1_0_0,
            Accepted = true,
            AcceptedAtUtc = OldAcceptedAt,
            AcceptedIp = "203.0.113.1",
            Source = TermsAcceptanceSourceType.EmailRegistration,
            LoginSnapshot = "Stale_User"
        });
        db.UserKinkRefreshTokens.Add(new UserKinkRefreshToken
        {
            UserKinkId = _userId,
            TokenHash = "stale-token-hash",
            ExpiresAtUtc = DateTime.UtcNow.AddDays(7)
        });
        await db.SaveChangesAsync();
    }

    [TearDown]
    public void TearDown() => _contexts.ForEach(c => c.Dispose());

    [Test]
    public async Task UserKinkRepositoryUpdateAsync_WhenAcceptanceChangedMeanwhile_ShouldKeepNewAcceptanceAndStillSaveExternalLogins()
    {
        // Cenário: O login lê o usuário (aceite 1.0.0), outro contexto grava o aceite 1.1.0 e só então o login grava o usuário
        // (com um vínculo externo novo).
        // Objetivo: O aceite 1.1.0 permanece intacto (versão, data, IP, idioma e hash) e o vínculo externo é gravado.
        var (users, _) = Repositories(NewContext());
        var stale = await users.GetByIdWithExternalLoginsAsync(_userId);
        await AcceptCurrentVersionInAnotherContextAsync();
        stale!.UpdatedAt = DateTime.UtcNow;
        stale.ExternalLogins.Add(new UserKinkExternalLogin
        {
            UserKinkId = _userId,
            Provider = ExternalIdentityProvider.Google,
            ProviderSubjectHash = "subject-hash",
            LinkedAtUtc = DateTime.UtcNow
        });

        await users.UpdateAsync(stale);

        await AssertNewAcceptanceIntactAsync();
        (await NewContext().UserKinkExternalLogins.AsNoTracking().CountAsync(l => l.UserKinkId == _userId)).Should().Be(1);
    }

    [Test]
    public async Task RefreshTokenRepositoryUpdateAsync_WhenAcceptanceChangedMeanwhile_ShouldKeepNewAcceptanceAndStillSaveTokenAndExternalLogins()
    {
        // Cenário: O refresh lê o token com o usuário e o aceite (1.0.0), outro contexto grava a 1.1.0 e então o refresh revoga o token.
        // Objetivo: O token é gravado, o vínculo externo novo também, e o aceite 1.1.0 permanece intacto.
        var (_, tokens) = Repositories(NewContext());
        var stale = await tokens.GetByTokenHashAsync("stale-token-hash");
        await AcceptCurrentVersionInAnotherContextAsync();
        stale!.RevokedAtUtc = DateTime.UtcNow;
        stale.UserKink.ExternalLogins.Add(new UserKinkExternalLogin
        {
            UserKinkId = _userId,
            Provider = ExternalIdentityProvider.Microsoft,
            ProviderSubjectHash = "subject-hash-2",
            LinkedAtUtc = DateTime.UtcNow
        });

        await tokens.UpdateAsync(stale);

        await AssertNewAcceptanceIntactAsync();
        var verify = NewContext();
        using (Assert.EnterMultipleScope())
        {
            (await verify.UserKinkRefreshTokens.AsNoTracking().SingleAsync(t => t.TokenHash == "stale-token-hash"))
                .RevokedAtUtc.Should().NotBeNull();
            (await verify.UserKinkExternalLogins.AsNoTracking().CountAsync(l => l.UserKinkId == _userId)).Should().Be(1);
        }
    }

    private KinkConsentManagerDbContext NewContext()
    {
        var db = new KinkConsentManagerDbContext(_options);
        _contexts.Add(db);
        return db;
    }

    private (UserKinkRepository Users, UserKinkRefreshTokenRepository Tokens) Repositories(KinkConsentManagerDbContext db)
    {
        var scope = new KinkConsentManagerDbContextScope(db, options: _options);
        return (new UserKinkRepository(scope, NullAppLogger.Instance),
            new UserKinkRefreshTokenRepository(scope, NullAppLogger.Instance));
    }

    private async Task AcceptCurrentVersionInAnotherContextAsync()
    {
        var other = new UserKinkAcceptedTermRepository(
            new KinkConsentManagerDbContextScope(NewContext(), options: _options), NullAppLogger.Instance);
        await other.RecordAcceptanceAsync(new UserKinkAcceptedTerm
        {
            UserKinkId = _userId,
            ConsentType = TermsConsentType.TermsOfUse,
            ConsentVersion = TermsConsentVersionType.V1_1_0,
            Accepted = true,
            AcceptedAtUtc = NewAcceptedAt,
            AcceptedIp = "198.51.100.77",
            Source = TermsAcceptanceSourceType.ExternalLoginPrompt,
            LoginSnapshot = "Stale_User",
            TermsLanguage = "pt-BR",
            TermsContentSha256 = new string('e', 64)
        });
    }

    private async Task AssertNewAcceptanceIntactAsync()
    {
        var stored = await NewContext().UserKinkAcceptedTerms.AsNoTracking().SingleAsync(t => t.UserKinkId == _userId);
        using (Assert.EnterMultipleScope())
        {
            stored.ConsentVersion.Should().Be(TermsConsentVersionType.V1_1_0);
            stored.AcceptedAtUtc.Should().Be(NewAcceptedAt);
            stored.AcceptedIp.Should().Be("198.51.100.77");
            stored.Source.Should().Be(TermsAcceptanceSourceType.ExternalLoginPrompt);
            stored.TermsLanguage.Should().Be("pt-BR");
            stored.TermsContentSha256.Should().Be(new string('e', 64));
        }
    }
}
