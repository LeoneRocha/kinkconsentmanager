using System.Security.Cryptography;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Protocols;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using Microsoft.IdentityModel.Tokens;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;
using SmartCoreHub.Core.SDK.Infrastructure.Security.ExternalIdentity;

namespace KinkConsentManager.Core.Tests.Infrastructure.Security.ExternalIdentity;

[TestFixture]
public sealed class MicrosoftIdTokenAdapterTests : IDisposable
{
    private const string PersonalTenantId = "9188040d-6c67-4c5b-b112-36a304b66dad";
    private const string OrgTenantId = "72f988bf-86f1-41af-91ab-2d7cd011db47";
    private const string MsClientId = "00000000-0000-0000-0000-000000000001";

    private readonly RSA _rsa = RSA.Create(2048);
    private readonly RsaSecurityKey _signingKey;

    public MicrosoftIdTokenAdapterTests()
    {
        _signingKey = new RsaSecurityKey(_rsa) { KeyId = "ms-test-kid" };
    }

    public void Dispose() => _rsa.Dispose();

    [Test]
    public async Task ValidateIdTokenAsync_WhenPersonalMicrosoftAccountTokenValid_ShouldReturnOnlySub()
    {
        var sut = CreateSut(enabled: true);
        var issuer = $"https://login.microsoftonline.com/{PersonalTenantId}/v2.0";
        var token = CreateToken(sub: "ms-sub-001", issuer: issuer, tid: PersonalTenantId);

        var result = await sut.ValidateIdTokenAsync(token);

        using (Assert.EnterMultipleScope())
        {
            result.Succeeded.Should().BeTrue();
            result.Principal!.Provider.Should().Be(ExternalIdentityProvider.Microsoft);
            result.Principal.Subject.Should().Be("ms-sub-001");
        }
    }

    [Test]
    public async Task ValidateIdTokenAsync_WhenOrganizationalTenantTokenValid_ShouldReturnOnlySub()
    {
        var sut = CreateSut(enabled: true);
        var issuer = $"https://login.microsoftonline.com/{OrgTenantId}/v2.0";
        var token = CreateToken(sub: "ms-org-002", issuer: issuer, tid: OrgTenantId);

        var result = await sut.ValidateIdTokenAsync(token);

        result.Succeeded.Should().BeTrue();
        result.Principal!.Subject.Should().Be("ms-org-002");
    }

    [Test]
    public async Task ValidateIdTokenAsync_WhenIssuerDoesNotMatchTid_ShouldReturnInvalidToken()
    {
        var sut = CreateSut(enabled: true);
        var issuer = $"https://login.microsoftonline.com/{OrgTenantId}/v2.0";
        var token = CreateToken(sub: "ms-sub-001", issuer: issuer, tid: PersonalTenantId);

        var result = await sut.ValidateIdTokenAsync(token);

        result.FailureReason.Should().Be(ExternalIdentityFailureReason.InvalidToken);
    }

    [Test]
    public async Task ValidateIdTokenAsync_WhenTidMissing_ShouldReturnInvalidToken()
    {
        var sut = CreateSut(enabled: true);
        var issuer = $"https://login.microsoftonline.com/{PersonalTenantId}/v2.0";
        var token = CreateToken(sub: "ms-sub-001", issuer: issuer, tid: null);

        var result = await sut.ValidateIdTokenAsync(token);

        result.FailureReason.Should().Be(ExternalIdentityFailureReason.InvalidToken);
    }

    [Test]
    public void ValidateCommonIssuer_WhenIssuerMatchesTid_ShouldReturnIssuer()
    {
        var issuer = $"https://login.microsoftonline.com/{PersonalTenantId}/v2.0";
        var raw = CreateToken(sub: "sub-1", issuer: issuer, tid: PersonalTenantId);
        var jwt = new JsonWebToken(raw);

        var validated = MicrosoftOidcDefaults.ValidateCommonIssuer(issuer, jwt, new TokenValidationParameters());

        validated.Should().Be(issuer);
    }

    [Test]
    public void ValidateCommonIssuer_WhenTidIsInvalidGuid_ShouldThrow()
    {
        var issuer = "https://login.microsoftonline.com/not-a-guid/v2.0";
        var raw = CreateToken(sub: "sub-1", issuer: issuer, tid: "not-a-guid");
        var jwt = new JsonWebToken(raw);

        var act = () => MicrosoftOidcDefaults.ValidateCommonIssuer(issuer, jwt, new TokenValidationParameters());

        act.Should().Throw<SecurityTokenInvalidIssuerException>();
    }

    private MicrosoftIdTokenAdapter CreateSut(bool enabled)
    {
        var options = new ExternalIdentityOptions
        {
            Providers =
            {
                [ExternalIdentityProvider.Microsoft] = new OidcProviderOptions
                {
                    Enabled = enabled,
                    ClientIds = [MsClientId],
                    MetadataAddress = MicrosoftOidcDefaults.MetadataAddress
                }
            }
        };

        return new MicrosoftIdTokenAdapter(
            new StaticOptionsMonitor(options),
            new StaticConfigProvider(_signingKey),
            NullLogger<MicrosoftIdTokenAdapter>.Instance);
    }

    private string CreateToken(string sub, string issuer, string? tid)
    {
        var claims = new Dictionary<string, object>
        {
            ["sub"] = sub,
            ["email"] = "ignored@example.com",
            ["name"] = "Ignored Name"
        };
        if (tid is not null)
        {
            claims["tid"] = tid;
        }

        var now = DateTime.UtcNow;
        var descriptor = new SecurityTokenDescriptor
        {
            Issuer = issuer,
            Audience = MsClientId,
            Claims = claims,
            IssuedAt = now,
            NotBefore = now,
            Expires = now.AddMinutes(30),
            SigningCredentials = new SigningCredentials(_signingKey, SecurityAlgorithms.RsaSha256)
        };

        return new JsonWebTokenHandler { SetDefaultTimesOnTokenCreation = false }.CreateToken(descriptor);
    }

    private sealed class StaticOptionsMonitor(ExternalIdentityOptions currentValue) : IOptionsMonitor<ExternalIdentityOptions>
    {
        public ExternalIdentityOptions CurrentValue => currentValue;
        public ExternalIdentityOptions Get(string? name) => currentValue;
        public IDisposable? OnChange(Action<ExternalIdentityOptions, string?> listener) => null;
    }

    private sealed class StaticConfigProvider(SecurityKey key) : IOidcConfigurationManagerProvider
    {
        public IConfigurationManager<OpenIdConnectConfiguration> GetConfigurationManager(
            ExternalIdentityProvider provider,
            OidcProviderOptions options)
        {
            var config = new OpenIdConnectConfiguration { Issuer = MicrosoftOidcDefaults.Authority };
            config.SigningKeys.Add(key);
            return new StaticConfigManager(config);
        }
    }

    private sealed class StaticConfigManager(OpenIdConnectConfiguration config) : IConfigurationManager<OpenIdConnectConfiguration>
    {
        public Task<OpenIdConnectConfiguration> GetConfigurationAsync(CancellationToken cancel) => Task.FromResult(config);
        public void RequestRefresh() { }
    }
}
