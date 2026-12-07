using KinkConsentManager.Core.Domain.Security.ExternalIdentity;
using KinkConsentManager.Core.Infrastructure.Security.ExternalIdentity;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using NUnit.Framework;

namespace KinkConsentManager.Core.Tests.Infrastructure.Security.ExternalIdentity;

[TestFixture]
public sealed class GoogleIdTokenAdapterTests
{
    private OidcTestKit _kit = null!;
    private ScriptedConfigurationManager _configurationManager = null!;
    private TestOptionsMonitor<ExternalIdentityOptions> _options = null!;
    private CapturingLogger<GoogleIdTokenAdapter> _logger = null!;
    private GoogleIdTokenAdapter _sut = null!;

    [SetUp]
    public void SetUp()
    {
        _kit = new OidcTestKit();
        _configurationManager = new ScriptedConfigurationManager(() => _kit.Configuration());
        _options = new TestOptionsMonitor<ExternalIdentityOptions>(new ExternalIdentityOptions
        {
            Providers = { [ExternalIdentityProvider.Google] = OidcTestKit.GoogleOptions() }
        });
        _logger = new CapturingLogger<GoogleIdTokenAdapter>();
        _sut = new GoogleIdTokenAdapter(_options, new FixedConfigurationManagerProvider(_configurationManager), _logger);
    }

    [TearDown]
    public void TearDown() => _kit.Dispose();

    [Test]
    public async Task ValidateIdTokenAsync_WhenTokenIsValid_ShouldReturnOnlySubjectAndIgnoreProfileClaims()
    {
        // Cenário: ID token Google válido contendo email, name e picture.
        // Objetivo: RNF-EX-01 — somente provedor, sub e iat são retornados.
        var issuedAt = DateTime.UtcNow.AddSeconds(-30);
        var token = _kit.CreateToken(subject: "1098765432109876543210", issuedAtUtc: issuedAt);

        var result = await _sut.ValidateIdTokenAsync(token);

        using (Assert.EnterMultipleScope())
        {
            result.Succeeded.Should().BeTrue();
            result.FailureReason.Should().Be(ExternalIdentityFailureReason.None);
            result.Principal!.Provider.Should().Be(ExternalIdentityProvider.Google);
            result.Principal.Subject.Should().Be("1098765432109876543210");
            result.Principal.IssuedAtUtc.Should().BeCloseTo(new DateTimeOffset(issuedAt), TimeSpan.FromSeconds(1));
            result.Principal.ToString().Should().NotContain("1098765432109876543210");
        }
    }

    [Test]
    public async Task ValidateIdTokenAsync_WhenIssuerHasNoScheme_ShouldBeAccepted()
    {
        // Cenário: Google emite iss "accounts.google.com" (sem https).
        // Objetivo: aceitar as duas formas documentadas do emissor.
        var token = _kit.CreateToken(issuer: "accounts.google.com");

        var result = await _sut.ValidateIdTokenAsync(token);

        result.Succeeded.Should().BeTrue();
    }

    [TestCase("wrong-audience")]
    public async Task ValidateIdTokenAsync_WhenAudienceIsWrong_ShouldReturnInvalidToken(string audience)
    {
        var token = _kit.CreateToken(audience: audience);

        var result = await _sut.ValidateIdTokenAsync(token);

        result.FailureReason.Should().Be(ExternalIdentityFailureReason.InvalidToken);
    }

    [Test]
    public async Task ValidateIdTokenAsync_WhenIssuerIsWrong_ShouldReturnInvalidToken()
    {
        var token = _kit.CreateToken(issuer: "https://evil.example.com");

        var result = await _sut.ValidateIdTokenAsync(token);

        result.FailureReason.Should().Be(ExternalIdentityFailureReason.InvalidToken);
    }

    [Test]
    public async Task ValidateIdTokenAsync_WhenTokenIsExpired_ShouldReturnInvalidToken()
    {
        var issuedAt = DateTime.UtcNow.AddHours(-2);
        var token = _kit.CreateToken(issuedAtUtc: issuedAt, expiresUtc: issuedAt.AddMinutes(30));

        var result = await _sut.ValidateIdTokenAsync(token);

        result.FailureReason.Should().Be(ExternalIdentityFailureReason.InvalidToken);
    }

    [Test]
    public async Task ValidateIdTokenAsync_WhenSignatureKeyIsUnknown_ShouldRefreshOnceAndReturnInvalidToken()
    {
        // Cenário: token assinado por chave que não consta no JWKS (nem após refresh).
        // Objetivo: um único RequestRefresh e falha InvalidToken.
        var token = _kit.CreateToken(signingKey: _kit.OtherKey);

        var result = await _sut.ValidateIdTokenAsync(token);

        result.FailureReason.Should().Be(ExternalIdentityFailureReason.InvalidToken);
        _configurationManager.RefreshRequests.Should().Be(1);
    }

    [Test]
    public async Task ValidateIdTokenAsync_WhenKeyRotated_ShouldRefreshJwksAndSucceed()
    {
        // Cenário: cache contém apenas a chave antiga; o JWKS atualizado contém a nova chave.
        // Objetivo: RNF-EX-03 — rotação de chaves com retry único.
        _configurationManager = new ScriptedConfigurationManager(() => _kit.Configuration(_kit.OtherKey));
        _configurationManager.EnqueueAfterRefresh(() => _kit.Configuration(_kit.OtherKey, _kit.SigningKey));
        _sut = new GoogleIdTokenAdapter(_options, new FixedConfigurationManagerProvider(_configurationManager), _logger);

        var result = await _sut.ValidateIdTokenAsync(_kit.CreateToken());

        result.Succeeded.Should().BeTrue();
        _configurationManager.RefreshRequests.Should().Be(1);
    }

    [Test]
    public async Task ValidateIdTokenAsync_WhenSubjectIsMissing_ShouldReturnInvalidToken()
    {
        var token = _kit.CreateToken(subject: null);

        var result = await _sut.ValidateIdTokenAsync(token);

        result.FailureReason.Should().Be(ExternalIdentityFailureReason.InvalidToken);
    }

    [Test]
    public async Task ValidateIdTokenAsync_WhenSubjectExceeds255Characters_ShouldReturnInvalidToken()
    {
        var token = _kit.CreateToken(subject: new string('1', 256));

        var result = await _sut.ValidateIdTokenAsync(token);

        result.FailureReason.Should().Be(ExternalIdentityFailureReason.InvalidToken);
    }

    [Test]
    public async Task ValidateIdTokenAsync_WhenProviderDisabled_ShouldReturnProviderDisabled()
    {
        _options.CurrentValue = new ExternalIdentityOptions
        {
            Providers = { [ExternalIdentityProvider.Google] = OidcTestKit.GoogleOptions(enabled: false) }
        };

        var result = await _sut.ValidateIdTokenAsync(_kit.CreateToken());

        result.FailureReason.Should().Be(ExternalIdentityFailureReason.ProviderDisabled);
    }

    [Test]
    public async Task ValidateIdTokenAsync_WhenEnabledWithoutClientIds_ShouldReturnProviderDisabled()
    {
        var options = OidcTestKit.GoogleOptions();
        options.ClientIds = [];
        _options.CurrentValue = new ExternalIdentityOptions { Providers = { [ExternalIdentityProvider.Google] = options } };

        var result = await _sut.ValidateIdTokenAsync(_kit.CreateToken());

        result.FailureReason.Should().Be(ExternalIdentityFailureReason.ProviderDisabled);
    }

    [TestCase("")]
    [TestCase("   ")]
    public async Task ValidateIdTokenAsync_WhenTokenIsBlank_ShouldReturnInvalidToken(string token)
    {
        var result = await _sut.ValidateIdTokenAsync(token);

        result.FailureReason.Should().Be(ExternalIdentityFailureReason.InvalidToken);
    }

    [Test]
    public async Task ValidateIdTokenAsync_WhenTokenExceedsMaxLength_ShouldReturnInvalidTokenWithoutFetchingMetadata()
    {
        var calls = 0;
        _configurationManager = new ScriptedConfigurationManager(() =>
        {
            calls++;
            return _kit.Configuration();
        });
        _sut = new GoogleIdTokenAdapter(_options, new FixedConfigurationManagerProvider(_configurationManager), _logger);

        var result = await _sut.ValidateIdTokenAsync(new string('a', 4097));

        result.FailureReason.Should().Be(ExternalIdentityFailureReason.InvalidToken);
        calls.Should().Be(0);
    }

    [Test]
    public async Task ValidateIdTokenAsync_WhenMetadataUnavailable_ShouldReturnProviderUnavailable()
    {
        _configurationManager = new ScriptedConfigurationManager(
            () => throw new InvalidOperationException("IDX20803: Unable to obtain configuration"));
        _sut = new GoogleIdTokenAdapter(_options, new FixedConfigurationManagerProvider(_configurationManager), _logger);

        var result = await _sut.ValidateIdTokenAsync(_kit.CreateToken());

        result.FailureReason.Should().Be(ExternalIdentityFailureReason.ProviderUnavailable);
    }

    [Test]
    public async Task ValidateIdTokenAsync_WhenAnyOutcome_ShouldNeverLogTokenSubjectOrEmail()
    {
        // Cenário: sucesso e falhas variadas com logger capturando mensagens.
        // Objetivo: RN-EX-12 — logs sem id_token, sub ou e-mail.
        var valid = _kit.CreateToken(subject: "secret-sub-999");
        var wrongAudience = _kit.CreateToken(subject: "secret-sub-999", audience: "other");
        var unknownKey = _kit.CreateToken(subject: "secret-sub-999", signingKey: _kit.OtherKey);

        await _sut.ValidateIdTokenAsync(valid);
        await _sut.ValidateIdTokenAsync(wrongAudience);
        await _sut.ValidateIdTokenAsync(unknownKey);

        var allLogs = string.Join('\n', _logger.Messages);
        using (Assert.EnterMultipleScope())
        {
            allLogs.Should().NotContain("secret-sub-999");
            allLogs.Should().NotContain("person@example.com");
            allLogs.Should().NotContain(valid);
            allLogs.Should().NotContain(wrongAudience.Split('.')[1]);
        }
    }

    [Test]
    public void Provider_ShouldBeGoogle()
    {
        _sut.Provider.Should().Be(ExternalIdentityProvider.Google);
    }

    [Test]
    public void GoogleOidcDefaults_Apply_ShouldFillOnlyMissingValues()
    {
        var empty = new OidcProviderOptions();
        var custom = new OidcProviderOptions { MetadataAddress = "https://custom/.well-known", ValidIssuers = ["custom"] };

        GoogleOidcDefaults.Apply(empty);
        GoogleOidcDefaults.Apply(custom);

        using (Assert.EnterMultipleScope())
        {
            empty.MetadataAddress.Should().Be(GoogleOidcDefaults.MetadataAddress);
            empty.ValidIssuers.Should().BeEquivalentTo("accounts.google.com", "https://accounts.google.com");
            custom.MetadataAddress.Should().Be("https://custom/.well-known");
            custom.ValidIssuers.Should().Equal("custom");
        }
    }

    [Test]
    public void OidcConfigurationManagerProvider_ShouldCacheOneManagerPerProviderAndRejectMissingMetadata()
    {
        var provider = new OidcConfigurationManagerProvider(new StubHttpClientFactory());
        var options = OidcTestKit.GoogleOptions();

        var first = provider.GetConfigurationManager(ExternalIdentityProvider.Google, options);
        var second = provider.GetConfigurationManager(ExternalIdentityProvider.Google, options);
        var act = () => provider.GetConfigurationManager(ExternalIdentityProvider.Google, new OidcProviderOptions());

        first.Should().BeSameAs(second);
        first.Should().BeAssignableTo<Microsoft.IdentityModel.Protocols.IConfigurationManager<OpenIdConnectConfiguration>>();
        act.Should().Throw<InvalidOperationException>();
    }

    [Test]
    public async Task ValidateIdTokenAsync_WhenSubjectClaimTypeIsCustom_ShouldUseConfiguredClaim()
    {
        // Cenário: provedor configurado para usar outra claim como identificador (ex.: Microsoft "oid").
        var options = OidcTestKit.GoogleOptions();
        options.SubjectClaimType = "oid";
        _options.CurrentValue = new ExternalIdentityOptions { Providers = { [ExternalIdentityProvider.Google] = options } };
        var token = _kit.CreateToken(subject: "pairwise-sub", extraClaims: new Dictionary<string, object> { ["oid"] = "object-id-1" });

        var result = await _sut.ValidateIdTokenAsync(token);

        result.Principal!.Subject.Should().Be("object-id-1");
    }

    [Test]
    public async Task ValidateIdTokenAsync_WhenExtractSubjectIsOverridden_ShouldPersistComposedIdentifier()
    {
        // Objetivo: gancho ExtractSubject permite compor tid:oid (Microsoft multi-tenant) sem alterar a base.
        _options.CurrentValue = new ExternalIdentityOptions
        {
            Providers = { [ExternalIdentityProvider.Microsoft] = OidcTestKit.GoogleOptions() }
        };
        var sut = new TenantObjectIdAdapter(_options, new FixedConfigurationManagerProvider(_configurationManager));
        var withTenant = _kit.CreateToken(extraClaims: new Dictionary<string, object> { ["tid"] = "tenant-1", ["oid"] = "object-1" });
        var withoutTenant = _kit.CreateToken(extraClaims: new Dictionary<string, object> { ["oid"] = "object-1" });

        var ok = await sut.ValidateIdTokenAsync(withTenant);
        var rejected = await sut.ValidateIdTokenAsync(withoutTenant);

        using (Assert.EnterMultipleScope())
        {
            ok.Principal!.Subject.Should().Be("tenant-1:object-1");
            ok.Principal.Provider.Should().Be(ExternalIdentityProvider.Microsoft);
            rejected.FailureReason.Should().Be(ExternalIdentityFailureReason.InvalidToken);
        }
    }

    private sealed class TenantObjectIdAdapter(
        Microsoft.Extensions.Options.IOptionsMonitor<ExternalIdentityOptions> options,
        IOidcConfigurationManagerProvider configurationManagerProvider)
        : OidcIdTokenAdapterBase(options, configurationManagerProvider, Microsoft.Extensions.Logging.Abstractions.NullLogger.Instance)
    {
        public override ExternalIdentityProvider Provider => ExternalIdentityProvider.Microsoft;

        protected override string? ExtractSubject(System.Security.Claims.ClaimsIdentity identity, OidcProviderOptions options)
        {
            var tenantId = identity.FindFirst("tid")?.Value;
            var objectId = identity.FindFirst("oid")?.Value;
            return string.IsNullOrEmpty(tenantId) || string.IsNullOrEmpty(objectId) ? null : $"{tenantId}:{objectId}";
        }
    }

    private sealed class StubHttpClientFactory : IHttpClientFactory
    {
        public HttpClient CreateClient(string name) => new();
    }
}
