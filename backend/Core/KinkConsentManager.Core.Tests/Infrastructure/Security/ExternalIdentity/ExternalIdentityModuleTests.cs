using KinkConsentManager.Core.Domain.Security.ExternalIdentity;
using KinkConsentManager.Core.Infrastructure.Security.ExternalIdentity;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using NUnit.Framework;

namespace KinkConsentManager.Core.Tests.Infrastructure.Security.ExternalIdentity;

[TestFixture]
public sealed class ExternalIdentityModuleTests
{
    [Test]
    public void ExternalIdentityProvider_PersistedValues_ShouldNeverChange()
    {
        // Objetivo: valores smallint persistidos e idênticos ao SDK (nunca renumerar).
        using (Assert.EnterMultipleScope())
        {
            ((short)ExternalIdentityProvider.None).Should().Be(0);
            ((short)ExternalIdentityProvider.Google).Should().Be(1);
            ((short)ExternalIdentityProvider.Microsoft).Should().Be(2);
            ((short)ExternalIdentityProvider.Apple).Should().Be(3);
        }
    }

    [TestCase("google", ExternalIdentityProvider.Google)]
    [TestCase("GOOGLE", ExternalIdentityProvider.Google)]
    [TestCase("Microsoft", ExternalIdentityProvider.Microsoft)]
    public void ProviderParser_WhenNameIsKnown_ShouldParse(string value, ExternalIdentityProvider expected)
    {
        ExternalIdentityProviderParser.TryParse(value, out var provider).Should().BeTrue();
        provider.Should().Be(expected);
    }

    [TestCase(null)]
    [TestCase("")]
    [TestCase("none")]
    [TestCase("1")]
    [TestCase("google1")]
    [TestCase("facebook")]
    public void ProviderParser_WhenValueIsInvalid_ShouldReturnFalseAndNone(string? value)
    {
        ExternalIdentityProviderParser.TryParse(value, out var provider).Should().BeFalse();
        provider.Should().Be(ExternalIdentityProvider.None);
    }

    [Test]
    public void Factory_WhenProviderEnabled_ShouldCreateAdapterAndListIt()
    {
        var google = new FakeAdapter(ExternalIdentityProvider.Google);
        var microsoft = new FakeAdapter(ExternalIdentityProvider.Microsoft);
        var factory = new ExternalIdentityProviderFactory([google, microsoft], Monitor(
            (ExternalIdentityProvider.Google, true),
            (ExternalIdentityProvider.Microsoft, false)));

        using (Assert.EnterMultipleScope())
        {
            factory.TryCreate(ExternalIdentityProvider.Google, out var adapter).Should().BeTrue();
            adapter.Should().BeSameAs(google);
            factory.TryCreate(ExternalIdentityProvider.Microsoft, out _).Should().BeFalse();
            factory.TryCreate(ExternalIdentityProvider.Apple, out _).Should().BeFalse();
            factory.TryCreate(ExternalIdentityProvider.None, out _).Should().BeFalse();
            factory.IsRegistered(ExternalIdentityProvider.Microsoft).Should().BeTrue();
            factory.IsRegistered(ExternalIdentityProvider.Apple).Should().BeFalse();
            factory.EnabledProviders.Should().Equal(ExternalIdentityProvider.Google);
        }
    }

    [Test]
    public void Factory_WhenDuplicateOrNoneAdapter_ShouldThrow()
    {
        var duplicate = () => new ExternalIdentityProviderFactory(
            [new FakeAdapter(ExternalIdentityProvider.Google), new FakeAdapter(ExternalIdentityProvider.Google)],
            Monitor());
        var none = () => new ExternalIdentityProviderFactory([new FakeAdapter(ExternalIdentityProvider.None)], Monitor());

        duplicate.Should().Throw<InvalidOperationException>();
        none.Should().Throw<InvalidOperationException>();
    }

    [Test]
    public async Task Facade_ShouldMapNotRegisteredDisabledAndUnexpectedErrors()
    {
        var throwing = new FakeAdapter(ExternalIdentityProvider.Microsoft, _ => throw new InvalidOperationException("boom"));
        var factory = new ExternalIdentityProviderFactory(
            [new FakeAdapter(ExternalIdentityProvider.Google), throwing],
            Monitor((ExternalIdentityProvider.Google, false), (ExternalIdentityProvider.Microsoft, true)));
        var sut = new ExternalIdentityService(factory, NullLogger<ExternalIdentityService>.Instance);

        var none = await sut.ValidateAsync(ExternalIdentityProvider.None, "t");
        var notRegistered = await sut.ValidateAsync(ExternalIdentityProvider.Apple, "t");
        var disabled = await sut.ValidateAsync(ExternalIdentityProvider.Google, "t");
        var unexpected = await sut.ValidateAsync(ExternalIdentityProvider.Microsoft, "t");

        using (Assert.EnterMultipleScope())
        {
            none.FailureReason.Should().Be(ExternalIdentityFailureReason.ProviderNotSupported);
            notRegistered.FailureReason.Should().Be(ExternalIdentityFailureReason.ProviderNotSupported);
            disabled.FailureReason.Should().Be(ExternalIdentityFailureReason.ProviderDisabled);
            unexpected.FailureReason.Should().Be(ExternalIdentityFailureReason.ProviderUnavailable);
            sut.EnabledProviders.Should().Equal(ExternalIdentityProvider.Microsoft);
        }
    }

    [Test]
    public async Task Facade_WhenAdapterSucceeds_ShouldReturnPrincipalAndLogNothingSensitive()
    {
        var logger = new CapturingLogger<ExternalIdentityService>();
        var factory = new ExternalIdentityProviderFactory(
            [new FakeAdapter(ExternalIdentityProvider.Google, t => t == "good"
                ? ExternalIdentityValidationResult.Success(new ExternalIdentityPrincipal(ExternalIdentityProvider.Google, "sub-x", DateTimeOffset.UtcNow))
                : ExternalIdentityValidationResult.Failure(ExternalIdentityFailureReason.InvalidToken))],
            Monitor((ExternalIdentityProvider.Google, true)));
        var sut = new ExternalIdentityService(factory, logger);

        var ok = await sut.ValidateAsync(ExternalIdentityProvider.Google, "good");
        var bad = await sut.ValidateAsync(ExternalIdentityProvider.Google, "bad-token-value");

        using (Assert.EnterMultipleScope())
        {
            ok.Principal!.Subject.Should().Be("sub-x");
            bad.FailureReason.Should().Be(ExternalIdentityFailureReason.InvalidToken);
            string.Join('\n', logger.Messages).Should().NotContain("bad-token-value").And.NotContain("sub-x");
        }
    }

    [Test]
    public void AddKcmExternalIdentity_AddGoogle_ShouldBindConfigurationAndApplyDefaults()
    {
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Authentication:ExternalIdentity:Providers:Google:Enabled"] = "true",
                ["Authentication:ExternalIdentity:Providers:Google:ClientIds:0"] = "client-1",
                ["Authentication:ExternalIdentity:Providers:Google:ClockSkew"] = "00:01:00"
            })
            .Build();
        var services = new ServiceCollection();
        services.AddLogging();

        services.AddKcmExternalIdentity(configuration).AddGoogle();

        using var provider = services.BuildServiceProvider(new ServiceProviderOptions { ValidateOnBuild = true, ValidateScopes = true });
        var options = provider.GetRequiredService<IOptions<ExternalIdentityOptions>>().Value.Get(ExternalIdentityProvider.Google)!;
        var service = provider.GetRequiredService<IExternalIdentityService>();

        using (Assert.EnterMultipleScope())
        {
            options.Enabled.Should().BeTrue();
            options.ClientIds.Should().Equal("client-1");
            options.ClockSkew.Should().Be(TimeSpan.FromMinutes(1));
            options.MetadataAddress.Should().Be(GoogleOidcDefaults.MetadataAddress);
            options.ValidIssuers.Should().Contain("accounts.google.com");
            service.EnabledProviders.Should().Equal(ExternalIdentityProvider.Google);
            provider.GetServices<IExternalIdentityProviderAdapter>().Should().ContainSingle()
                .Which.Should().BeOfType<GoogleIdTokenAdapter>();
        }
    }

    [Test]
    public void AddKcmExternalIdentity_WithoutConfiguration_ShouldKeepGoogleDisabled()
    {
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddKcmExternalIdentity(new ConfigurationBuilder().Build()).AddGoogle().AddGoogle();

        using var provider = services.BuildServiceProvider();

        provider.GetRequiredService<IExternalIdentityService>().EnabledProviders.Should().BeEmpty();
        provider.GetServices<IExternalIdentityProviderAdapter>().Should().ContainSingle();
    }

    [Test]
    public async Task Extensibility_NewProviderViaAddProvider_ShouldWorkWithoutChangingServices()
    {
        // Objetivo: RNF-EX-10 — novo provedor = novo adapter + configuração; facade/factory intactos.
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Authentication:ExternalIdentity:Providers:Microsoft:Enabled"] = "true",
                ["Authentication:ExternalIdentity:Providers:Microsoft:ClientIds:0"] = "ms-client"
            })
            .Build();
        var services = new ServiceCollection();
        services.AddLogging();

        services.AddKcmExternalIdentity(configuration)
            .AddGoogle()
            .AddProvider<MicrosoftFakeAdapter>(ExternalIdentityProvider.Microsoft, o => o.MetadataAddress = "https://login.microsoftonline.com/common/v2.0/.well-known/openid-configuration");

        using var provider = services.BuildServiceProvider();
        var facade = provider.GetRequiredService<IExternalIdentityService>();

        var result = await facade.ValidateAsync(ExternalIdentityProvider.Microsoft, "abc");

        using (Assert.EnterMultipleScope())
        {
            facade.EnabledProviders.Should().Equal(ExternalIdentityProvider.Microsoft);
            result.Succeeded.Should().BeTrue();
            result.Principal!.Provider.Should().Be(ExternalIdentityProvider.Microsoft);
        }
    }

    [Test]
    public void Builder_AddProviderNone_ShouldThrow()
    {
        var builder = new ExternalIdentityBuilder(new ServiceCollection());

        var act = () => builder.AddProvider<MicrosoftFakeAdapter>(ExternalIdentityProvider.None);

        act.Should().Throw<ArgumentOutOfRangeException>();
    }

    [Test]
    public void ValidationResult_Failure_WithNone_ShouldNormalizeToInvalidToken()
    {
        ExternalIdentityValidationResult.Failure(ExternalIdentityFailureReason.None)
            .FailureReason.Should().Be(ExternalIdentityFailureReason.InvalidToken);
    }

    private static TestOptionsMonitor<ExternalIdentityOptions> Monitor(params (ExternalIdentityProvider Provider, bool Enabled)[] providers)
    {
        var options = new ExternalIdentityOptions();
        foreach (var (provider, enabled) in providers)
        {
            options.Providers[provider] = new OidcProviderOptions { Enabled = enabled, ClientIds = ["client"] };
        }

        return new TestOptionsMonitor<ExternalIdentityOptions>(options);
    }

    private sealed class MicrosoftFakeAdapter : IExternalIdentityProviderAdapter
    {
        public ExternalIdentityProvider Provider => ExternalIdentityProvider.Microsoft;

        public Task<ExternalIdentityValidationResult> ValidateIdTokenAsync(string idToken, CancellationToken cancellationToken = default) =>
            Task.FromResult(ExternalIdentityValidationResult.Success(
                new ExternalIdentityPrincipal(ExternalIdentityProvider.Microsoft, "ms-" + idToken, DateTimeOffset.UtcNow)));
    }
}
