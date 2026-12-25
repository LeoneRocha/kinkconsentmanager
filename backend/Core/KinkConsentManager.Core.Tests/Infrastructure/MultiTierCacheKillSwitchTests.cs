using System.Security.Cryptography;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Infrastructure.Caching;
using KinkConsentManager.Core.Infrastructure.Caching.MultiTier;
using KinkConsentManager.Core.Service.API.DI;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Moq;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;

namespace KinkConsentManager.Core.Tests.Infrastructure;

/// <summary>
/// Interruptores gerais e precedência da chave legada sobre o <c>appsettings.json</c> versionado da API.
/// </summary>
[TestFixture]
public sealed class MultiTierCacheKillSwitchTests
{
    private const string DefaultsEnabled = "MultiTierCache:Defaults:Enabled";
    private const string DefaultsL2Enabled = "MultiTierCache:Defaults:L2Distributed:Enabled";
    private const string DefaultsKey = "MultiTierCache:Defaults:Protection:CryptographyKey";
    private const string ProfileKey = "MultiTierCache:Profiles:ChecklistSharing:Protection:CryptographyKey";
    private const string LegacyKey = "ChecklistSharing:MultiTierCache:Protection:CryptographyKey";
    private const string AuthEnabled = "MultiTierCache:Profiles:AuthIdentityLookup:Enabled";

    [Test]
    public void Resolve_WithVersionedSettingsAndValidSecrets_ShouldKeepBothTiersActive()
    {
        // Cenário: appsettings.json versionado com chave e conexão válidas.
        // Objetivo: ChecklistSharing e AuthIdentityLookup com L1 e L2 ativos por padrão.
        var (sharing, profiles, _) = CreateResolvers([]);

        var config = sharing.Resolve();

        using (Assert.EnterMultipleScope())
        {
            config.L1.IsEffective.Should().BeTrue();
            config.L2.IsEffective.Should().BeTrue();
            profiles.Resolve(MultiTierCacheProfileNames.ChecklistSharing).L2.IsEffective.Should().BeTrue();
            profiles.Resolve(MultiTierCacheProfileNames.AuthIdentityLookup).L1.IsEffective.Should().BeTrue();
            profiles.Resolve(MultiTierCacheProfileNames.AuthIdentityLookup).L2.IsEffective.Should().BeTrue();
        }
    }

    [TestCase(false)]
    [TestCase(true)]
    public void Resolve_WhenDefaultsDisabled_ShouldDisableEveryProfile(bool withLegacyKeys)
    {
        // Cenário: MultiTierCache:Defaults:Enabled=false, com perfis "Enabled": true (inclusive o de login) e chaves legadas opcionais.
        // Objetivo: Nenhum perfil nem chave legada religa o cache.
        var overlay = new Dictionary<string, string?> { [DefaultsEnabled] = "false", [AuthEnabled] = "true" };
        AddLegacyKeys(overlay, withLegacyKeys);
        var (sharing, profiles, _) = CreateResolvers(overlay);

        var config = sharing.Resolve();

        using (Assert.EnterMultipleScope())
        {
            config.IsAnyTierEffective.Should().BeFalse();
            profiles.Resolve(MultiTierCacheProfileNames.ChecklistSharing).IsAnyTierEffective.Should().BeFalse();
            profiles.Resolve(MultiTierCacheProfileNames.AuthIdentityLookup).IsAnyTierEffective.Should().BeFalse();
        }
    }

    [TestCase(false)]
    [TestCase(true)]
    public void Resolve_WhenDefaultsL2Disabled_ShouldKeepOnlyL1InEveryProfile(bool withLegacyKeys)
    {
        // Cenário: MultiTierCache:Defaults:L2Distributed:Enabled=false, com perfis "Enabled": true e chaves legadas opcionais.
        // Objetivo: L2 desligado em todos os perfis; L1 permanece.
        var overlay = new Dictionary<string, string?> { [DefaultsL2Enabled] = "false", [AuthEnabled] = "true" };
        AddLegacyKeys(overlay, withLegacyKeys);
        var (sharing, profiles, _) = CreateResolvers(overlay);

        var config = sharing.Resolve();
        var sharingProfile = profiles.Resolve(MultiTierCacheProfileNames.ChecklistSharing);
        var authProfile = profiles.Resolve(MultiTierCacheProfileNames.AuthIdentityLookup);

        using (Assert.EnterMultipleScope())
        {
            config.L1.IsEffective.Should().BeTrue();
            config.L2.IsEffective.Should().BeFalse();
            sharingProfile.L1.IsEffective.Should().BeTrue();
            sharingProfile.L2.IsEffective.Should().BeFalse();
            authProfile.L1.IsEffective.Should().BeTrue();
            authProfile.L2.IsEffective.Should().BeFalse();
        }
    }

    [TestCase(DefaultsEnabled, false)]
    [TestCase(DefaultsL2Enabled, true)]
    public void AuthIdentityCache_WithEnabledProfile_ShouldObeyGeneralSwitches(string switchKey, bool expectsL1)
    {
        // Cenário: Perfil de login ligado com um interruptor geral desligado.
        // Objetivo: Defaults:Enabled desliga o cache; Defaults:L2Distributed:Enabled deixa só o L1.
        var (_, profiles, _) = CreateResolvers(new Dictionary<string, string?> { [switchKey] = "false", [AuthEnabled] = "true" });
        var sut = new AuthIdentityCacheService(Mock.Of<IResilientMultiTierCacheService>(), profiles);

        using (Assert.EnterMultipleScope())
        {
            sut.IsEnabled.Should().Be(expectsL1);
            profiles.Resolve(MultiTierCacheProfileNames.AuthIdentityLookup).L2.IsEffective.Should().BeFalse();
        }
    }

    [Test]
    public void AuthIdentityProfile_WithVersionedSettingsEnabled_ShouldUseUserKeyFormatAndLifetimes()
    {
        // Cenário: appsettings.json versionado com o perfil de login ligado.
        // Objetivo: KeyNamespace auth, KeyVersion v2, L1 30 s e L2 30 min.
        var (_, profiles, _) = CreateResolvers(new Dictionary<string, string?> { [AuthEnabled] = "true" });

        var profile = profiles.Resolve(MultiTierCacheProfileNames.AuthIdentityLookup);

        using (Assert.EnterMultipleScope())
        {
            profile.KeyNamespace.Should().Be("auth");
            profile.KeyVersion.Should().Be("v2");
            profile.L1.ExpirationSeconds.Should().Be(30);
            profile.L2.ExpirationSeconds.Should().Be(1800);
        }
    }

    [TestCase(DefaultsKey)]
    [TestCase(ProfileKey)]
    public void Resolve_WhenLegacyKeyDiffersFromUnifiedKey_ShouldWarnOnceWithoutValues(string unifiedKeyPath)
    {
        // Cenário: Chave legada e chave nova (Defaults ou perfil) preenchidas e diferentes.
        // Objetivo: Um único Warning, sem valores, com a chave legada ainda prevalecendo (D1).
        var legacyKey = CreateKey();
        var unifiedKey = CreateKey();
        var (sharing, _, logger) = CreateResolvers(new Dictionary<string, string?>
        {
            [unifiedKeyPath] = unifiedKey,
            [LegacyKey] = legacyKey
        });

        var config = sharing.Resolve();
        _ = sharing.Resolve();

        var loggedText = logger.FlattenInvocations();
        using (Assert.EnterMultipleScope())
        {
            config.Protection.CryptographyKey.Should().Be(legacyKey);
            logger.Verify(l => l.LogWarning(It.IsAny<string>(), It.IsAny<object[]>()), Times.Once);
            loggedText.Should().Contain("LegacyKeyPrecedence");
            loggedText.Should().NotContain(legacyKey);
            loggedText.Should().NotContain(unifiedKey);
        }
    }

    [TestCase(true, true)]
    [TestCase(true, false)]
    [TestCase(false, true)]
    public void Resolve_WhenKeysMatchOrOnlyOneIsSet_ShouldNotWarn(bool setUnified, bool setLegacy)
    {
        // Cenário: Chaves iguais, ou apenas uma delas preenchida.
        // Objetivo: Nenhum Warning.
        var key = CreateKey();
        var (sharing, _, logger) = CreateResolvers(new Dictionary<string, string?>
        {
            [DefaultsKey] = setUnified ? key : string.Empty,
            [LegacyKey] = setLegacy ? key : string.Empty
        });

        var config = sharing.Resolve();

        using (Assert.EnterMultipleScope())
        {
            config.IsAnyTierEffective.Should().BeTrue();
            logger.Verify(l => l.LogWarning(It.IsAny<string>(), It.IsAny<object[]>()), Times.Never);
        }
    }

    private static string CreateKey() => Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));

    private static void AddLegacyKeys(Dictionary<string, string?> overlay, bool enabled)
    {
        if (!enabled)
        {
            return;
        }

        overlay["ChecklistSharing:MultiTierCache:Enabled"] = "true";
        overlay["ChecklistSharing:MultiTierCache:L2Distributed:Enabled"] = "true";
        overlay["ChecklistSharing:MultiTierCache:L1Memory:Enabled"] = "true";
    }

    private static (ISharedChecklistMultiTierCacheConfigurationResolver Sharing, IMultiTierCacheProfileResolver Profiles, Mock<IAppLogger> Logger)
        CreateResolvers(Dictionary<string, string?> overlay)
    {
        var path = Path.GetFullPath(Path.Combine(
            TestContext.CurrentContext.TestDirectory,
            "..", "..", "..", "..", "..", "APIs", "KinkConsentManager.API", "appsettings.json"));
        var settings = new Dictionary<string, string?>
        {
            ["CacheConfig:ProviderOptions:Redis:ConnectionString"] = "rediss://default:fake@example.invalid:6379",
            [DefaultsKey] = CreateKey()
        };
        foreach (var (name, value) in overlay)
        {
            settings[name] = value;
        }

        var configuration = new ConfigurationBuilder()
            .AddJsonFile(path, optional: false)
            .AddInMemoryCollection(settings)
            .Build();
        var logger = new Mock<IAppLogger>();
        var services = new ServiceCollection();
        services.AddSingleton<IConfiguration>(configuration);
        services.AddSingleton(logger.Object);
        services.AddKcmMultiTierCaching(configuration);
        var provider = services.BuildServiceProvider();

        return (
            provider.GetRequiredService<ISharedChecklistMultiTierCacheConfigurationResolver>(),
            provider.GetRequiredService<IMultiTierCacheProfileResolver>(),
            logger);
    }
}
