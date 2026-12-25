using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Infrastructure.Caching;
using KinkConsentManager.Core.Infrastructure.Caching.MultiTier;
using Moq;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;

namespace KinkConsentManager.Core.Tests.Infrastructure;

[TestFixture]
public sealed class AuthIdentityCacheServiceTests
{
    private Mock<IResilientMultiTierCacheService> _multiTierMock = null!;
    private Mock<IAppLogger> _loggerMock = null!;
    private AuthIdentityCacheService _sut = null!;

    [SetUp]
    public void SetUp()
    {
        _multiTierMock = new Mock<IResilientMultiTierCacheService>();
        _loggerMock = new Mock<IAppLogger>();
        _sut = new AuthIdentityCacheService(_multiTierMock.Object, _loggerMock.Object);
    }

    [Test]
    public async Task SetPasswordIdentityAndTryGet_WhenActiveUser_ShouldStoreAllIdentifiersAndMapMinimalFields()
    {
        // Cenário: Usuário ativo com LoginBlindIndex, EmailHashPeppered e EmailHash.
        // Objetivo: Gravar entrada mínima (sem LoginUnProtected) sob perfil AuthIdentityLookup e hidratar no TryGet.
        var user = new UserKink
        {
            Id = 42,
            PayloadId = Guid.NewGuid(),
            ProtectionFormat = 1,
            KekVersion = 2,
            LoginUnProtected = "plain-must-not-be-cached",
            LoginProtected = "KCM1:login",
            LoginBlindIndex = "blind-idx-42",
            LoginBlindIndexVersion = 1,
            EmailHash = "email-legacy-hash",
            EmailHashPeppered = "email-pepper-hash",
            EmailHashPepperedVersion = 1,
            PasswordHash = "$2a$11$hash",
            IsActive = true,
            AccountKind = AccountKind.General,
            PlanTier = PlanTier.Paid,
            LastLoginAt = DateTime.UtcNow
        };

        AuthLoginCacheEntry? captured = null;
        _multiTierMock
            .Setup(m => m.SetAsync(
                MultiTierCacheProfileNames.AuthIdentityLookup,
                It.IsAny<string>(),
                It.IsAny<AuthLoginCacheEntry>(),
                It.IsAny<CancellationToken>()))
            .Callback<string, string, AuthLoginCacheEntry, CancellationToken>((_, _, entry, _) => captured = entry)
            .Returns(Task.CompletedTask);

        _multiTierMock
            .Setup(m => m.TryGetAsync<AuthLoginCacheEntry>(
                MultiTierCacheProfileNames.AuthIdentityLookup,
                "login:blind-idx-42",
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(() => captured);

        await _sut.SetPasswordIdentityAsync(user);
        var hydrated = await _sut.TryGetByLoginBlindIndexAsync("blind-idx-42");

        using (Assert.EnterMultipleScope())
        {
            _multiTierMock.Verify(
                m => m.SetAsync(MultiTierCacheProfileNames.AuthIdentityLookup, "login:blind-idx-42", It.IsAny<AuthLoginCacheEntry>(), It.IsAny<CancellationToken>()),
                Times.Once);
            _multiTierMock.Verify(
                m => m.SetAsync(MultiTierCacheProfileNames.AuthIdentityLookup, "email:email-pepper-hash", It.IsAny<AuthLoginCacheEntry>(), It.IsAny<CancellationToken>()),
                Times.Once);
            _multiTierMock.Verify(
                m => m.SetAsync(MultiTierCacheProfileNames.AuthIdentityLookup, "email:email-legacy-hash", It.IsAny<AuthLoginCacheEntry>(), It.IsAny<CancellationToken>()),
                Times.Once);
            hydrated.Should().NotBeNull();
            hydrated!.Id.Should().Be(42);
            hydrated.LoginUnProtected.Should().BeNull();
            hydrated.PasswordHash.Should().Be("$2a$11$hash");
            hydrated.PlanTier.Should().Be(PlanTier.Paid);
        }
    }

    [Test]
    public async Task SetPasswordIdentityAndExternal_WhenUserInactive_ShouldBeNoOp()
    {
        // Cenário: Conta pendente de ativação ou inativa.
        // Objetivo: Nunca gravar contas inativas no cache de autenticação.
        var user = new UserKink
        {
            Id = 99,
            LoginBlindIndex = "blind-inactive",
            EmailHash = "email-inactive",
            IsActive = false
        };
        var link = new UserKinkExternalLogin
        {
            Id = 1,
            UserKinkId = 99,
            Provider = ExternalIdentityProvider.Google,
            ProviderSubjectHash = "sub-hash"
        };

        await _sut.SetPasswordIdentityAsync(user);
        await _sut.SetExternalIdentityAsync(user, link);

        using (Assert.EnterMultipleScope())
        {
            _multiTierMock.Verify(
                m => m.SetAsync(It.IsAny<string>(), It.IsAny<string>(), It.IsAny<AuthLoginCacheEntry>(), It.IsAny<CancellationToken>()),
                Times.Never);
            _multiTierMock.Verify(
                m => m.SetAsync(It.IsAny<string>(), It.IsAny<string>(), It.IsAny<AuthExternalLoginCacheEntry>(), It.IsAny<CancellationToken>()),
                Times.Never);
        }
    }

    [Test]
    public async Task SetAndTryGetExternalIdentityAsync_ShouldUseProviderScopedKey()
    {
        // Cenário: Vínculo externo Google ativo.
        // Objetivo: Gravar e recuperar pelo par (Provider, ProviderSubjectHash).
        var user = new UserKink
        {
            Id = 77,
            PayloadId = Guid.NewGuid(),
            LoginProtected = "KCM1:ext-user",
            LoginBlindIndex = "blind-ext-77",
            IsActive = true,
            LastLoginAt = DateTime.UtcNow
        };
        var link = new UserKinkExternalLogin
        {
            Id = 5,
            UserKinkId = 77,
            Provider = ExternalIdentityProvider.Google,
            ProviderSubjectHash = "google-sub-hash",
            ProviderSubjectHashVersion = 1,
            LastUsedAtUtc = DateTime.UtcNow
        };

        AuthExternalLoginCacheEntry? stored = null;
        _multiTierMock
            .Setup(m => m.SetAsync(
                MultiTierCacheProfileNames.AuthIdentityLookup,
                "ext:Google:google-sub-hash",
                It.IsAny<AuthExternalLoginCacheEntry>(),
                It.IsAny<CancellationToken>()))
            .Callback<string, string, AuthExternalLoginCacheEntry, CancellationToken>((_, _, entry, _) => stored = entry)
            .Returns(Task.CompletedTask);
        _multiTierMock
            .Setup(m => m.TryGetAsync<AuthExternalLoginCacheEntry>(
                MultiTierCacheProfileNames.AuthIdentityLookup,
                "ext:Google:google-sub-hash",
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(() => stored);

        await _sut.SetExternalIdentityAsync(user, link);
        var result = await _sut.TryGetExternalIdentityAsync(ExternalIdentityProvider.Google, "google-sub-hash");

        using (Assert.EnterMultipleScope())
        {
            result.Should().NotBeNull();
            result!.UserKinkId.Should().Be(77);
            result.Provider.Should().Be(ExternalIdentityProvider.Google);
        }
    }

    [Test]
    public async Task InvalidateUserAsync_WhenFirstKeyThrows_ShouldContinueInvalidatingRemainingKeysAndNotLeakSecret()
    {
        // Cenário: RN-03 / RN-04 — Falha ao invalidar primeira chave (login) durante revogação/exclusão.
        // Objetivo: Continuar invalidando e-mail e vínculos externos usando CancellationToken.None,
        //           sem lançar exceção nem registrar o valor sensível da chave/mensagem.
        _multiTierMock
            .Setup(m => m.InvalidateAsync(MultiTierCacheProfileNames.AuthIdentityLookup, "login:secret-blind", CancellationToken.None))
            .ThrowsAsync(new TimeoutException("secret-timeout-detail"));
        _multiTierMock
            .Setup(m => m.InvalidateAsync(MultiTierCacheProfileNames.AuthIdentityLookup, "email:secret-email-hash", CancellationToken.None))
            .Returns(Task.CompletedTask);
        _multiTierMock
            .Setup(m => m.InvalidateAsync(MultiTierCacheProfileNames.AuthIdentityLookup, "ext:Microsoft:secret-sub", CancellationToken.None))
            .Returns(Task.CompletedTask);

        var act = () => _sut.InvalidateUserAsync(
            "secret-blind",
            ["secret-email-hash"],
            [(ExternalIdentityProvider.Microsoft, "secret-sub")]);

        await act.Should().NotThrowAsync();

        using (Assert.EnterMultipleScope())
        {
            _multiTierMock.Verify(
                m => m.InvalidateAsync(MultiTierCacheProfileNames.AuthIdentityLookup, "email:secret-email-hash", CancellationToken.None),
                Times.Once);
            _multiTierMock.Verify(
                m => m.InvalidateAsync(MultiTierCacheProfileNames.AuthIdentityLookup, "ext:Microsoft:secret-sub", CancellationToken.None),
                Times.Once);
            _loggerMock.Invocations.Should().Contain(inv => inv.Method.Name == nameof(IAppLogger.LogError));
            var loggedValues = _loggerMock.Invocations
                .SelectMany(i => i.Arguments.OfType<object?[]>().SelectMany(x => x))
                .Select(a => a?.ToString() ?? string.Empty)
                .ToList();
            loggedValues.Should().NotContain(v => v.Contains("secret-", StringComparison.Ordinal));
        }
    }
}
