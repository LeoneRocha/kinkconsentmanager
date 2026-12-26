using System.Text.Json;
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
    private const string UserKey = "user:42";

    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    private Mock<IResilientMultiTierCacheService> _multiTierMock = null!;
    private Mock<IAppLogger> _loggerMock = null!;
    private AuthIdentityCacheService _sut = null!;
    private AuthIdentityCacheEntry? _stored;

    [SetUp]
    public void SetUp()
    {
        _stored = null;
        _multiTierMock = new Mock<IResilientMultiTierCacheService>();
        _loggerMock = new Mock<IAppLogger>();
        _multiTierMock
            .Setup(m => m.SetAsync(
                MultiTierCacheProfileNames.AuthIdentityLookup,
                UserKey,
                It.IsAny<AuthIdentityCacheEntry>(),
                It.IsAny<CancellationToken>()))
            .Callback<string, string, AuthIdentityCacheEntry, CancellationToken>((_, _, entry, _) => _stored = entry)
            .Returns(Task.CompletedTask);
        _multiTierMock
            .Setup(m => m.TryGetAsync<AuthIdentityCacheEntry>(
                MultiTierCacheProfileNames.AuthIdentityLookup,
                UserKey,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(() => _stored);
        _sut = new AuthIdentityCacheService(
            _multiTierMock.Object,
            Mock.Of<IMultiTierCacheProfileResolver>(),
            _loggerMock.Object);
    }

    [Test]
    public async Task SetAndTryGetAsync_ShouldRoundTripProvidersAndTermsUnderUserKey()
    {
        // Cenário: Usuário ativo com dois vínculos e aceite gravado.
        // Objetivo: Ida e volta pela chave user:{id} com o resumo do aceite.
        var user = CreateUser();

        await _sut.SetAsync(user);
        var entry = await _sut.TryGetAsync(42);

        using (Assert.EnterMultipleScope())
        {
            entry.Should().NotBeNull();
            entry!.LinkedProviders.Should().Equal(ExternalIdentityProvider.Google, ExternalIdentityProvider.Microsoft);
            entry.AcceptedTerm.Should().Be(new AuthTermsCacheSummary(
                TermsConsentType.TermsOfUse,
                user.AcceptedTerm!.ConsentVersion,
                true,
                user.AcceptedTerm.IsActive,
                user.AcceptedTerm.AcceptedAtUtc));
        }
    }

    [Test]
    public async Task SetAsync_WhenUserInactive_ShouldNotWrite()
    {
        // Cenário: Conta pendente de ativação.
        // Objetivo: Nunca gravar no cache.
        var user = CreateUser();
        user.Deactivate();

        await _sut.SetAsync(user);

        _multiTierMock.VerifyNoOtherCalls();
    }

    [Test]
    public async Task TryGetAsync_WhenEntryBelongsToAnotherId_ShouldBeAMiss()
    {
        // Cenário: Entrada com id diferente do pedido.
        // Objetivo: Tratar como miss.
        _stored = new AuthIdentityCacheEntry(99, [], null);

        var entry = await _sut.TryGetAsync(42);

        entry.Should().BeNull();
    }

    [Test]
    public async Task TryGetAsync_WhenEntryHasNoLinkedProviders_ShouldBeAMiss()
    {
        // Cenário: Entrada decifrável sem a lista de provedores.
        // Objetivo: Tratar como miss, sem exceção.
        _stored = JsonSerializer.Deserialize<AuthIdentityCacheEntry>(
            "{\"userKinkId\":42}",
            JsonOptions);

        var entry = await _sut.TryGetAsync(42);

        using (Assert.EnterMultipleScope())
        {
            _stored!.LinkedProviders.Should().BeNull();
            entry.Should().BeNull();
        }
    }

    [Test]
    public async Task CacheOperations_WhenEngineThrows_ShouldNeverPropagate()
    {
        // Cenário: Cancelamento vindo do motor (SDK) sem cancelamento da requisição.
        // Objetivo: Leitura, gravação e invalidação absorvem a falha.
        _multiTierMock
            .Setup(m => m.TryGetAsync<AuthIdentityCacheEntry>(It.IsAny<string>(), It.IsAny<string>(), It.IsAny<CancellationToken>()))
            .ThrowsAsync(new OperationCanceledException());
        _multiTierMock
            .Setup(m => m.SetAsync(It.IsAny<string>(), It.IsAny<string>(), It.IsAny<AuthIdentityCacheEntry>(), It.IsAny<CancellationToken>()))
            .ThrowsAsync(new OperationCanceledException());
        _multiTierMock
            .Setup(m => m.InvalidateAsync(MultiTierCacheProfileNames.AuthIdentityLookup, UserKey, CancellationToken.None))
            .ThrowsAsync(new OperationCanceledException());

        var entry = await _sut.TryGetAsync(42);
        var set = () => _sut.SetAsync(CreateUser());
        var invalidate = () => _sut.InvalidateUserAsync(42);

        using (Assert.EnterMultipleScope())
        {
            entry.Should().BeNull();
            await set.Should().NotThrowAsync();
            await invalidate.Should().NotThrowAsync();
            _loggerMock.FlattenInvocations().Should().NotContain(UserKey);
        }
    }

    [Test]
    public async Task SetAsync_SerializedEntry_ShouldNotContainSensitiveFields()
    {
        // Cenário: Entidade com todos os campos sensíveis preenchidos.
        // Objetivo: O JSON gravado não leva senha, e-mail, login, índice, subject, IP nem token.
        await _sut.SetAsync(CreateUser());

        var json = JsonSerializer.Serialize(_stored, JsonOptions);

        using (Assert.EnterMultipleScope())
        {
            json.Should().NotContain("secret-");
            json.Should().NotContainEquivalentOf("password");
            json.Should().NotContainEquivalentOf("email");
            json.Should().NotContainEquivalentOf("login\"");
        }
    }

    [TestCase(true)]
    [TestCase(false)]
    public void IsEnabled_ShouldFollowTheResolvedProfile(bool enabled)
    {
        // Cenário: Perfil ligado ou desligado.
        // Objetivo: IsEnabled reflete o nível efetivo.
        var options = new MultiTierCacheOptions();
        options.Defaults.Protection.CryptographyKey = Convert.ToBase64String(new byte[32]);
        options.Profiles[MultiTierCacheProfileNames.AuthIdentityLookup] = new MultiTierCacheProfileOverrideOptions { Enabled = enabled };
        var sut = new AuthIdentityCacheService(_multiTierMock.Object, MultiTierCacheProfileResolver.CreateStatic(options));

        sut.IsEnabled.Should().Be(enabled);
    }

    private static UserKink CreateUser()
    {
        var user = new UserKink
        {
            Id = 42,
            IsActive = true,
            LoginProtected = "secret-login",
            LoginUnProtected = "secret-plain",
            LoginBlindIndex = "secret-blind",
            EmailHash = "secret-email",
            EmailHashPeppered = "secret-pepper",
            PasswordHash = "secret-hash",
            ActivationTokenHash = "secret-token",
            AcceptedTerm = new UserKinkAcceptedTerm
            {
                AcceptedAtUtc = DateTime.UtcNow,
                AcceptedIp = "secret-ip",
                LoginSnapshot = "secret-snapshot"
            }
        };
        user.SetLogin("secret-name");
        user.ExternalLogins.Add(new UserKinkExternalLogin { Provider = ExternalIdentityProvider.Microsoft, ProviderSubjectHash = "secret-ms" });
        user.ExternalLogins.Add(new UserKinkExternalLogin { Provider = ExternalIdentityProvider.Google, ProviderSubjectHash = "secret-google" });
        return user;
    }
}
