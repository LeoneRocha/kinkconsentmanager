using System.Security.Cryptography;
using KinkConsentManager.Core.Domain.Security.ExternalIdentity;
using KinkConsentManager.Core.Infrastructure.Security.ExternalIdentity;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Protocols;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using Microsoft.IdentityModel.Tokens;

namespace KinkConsentManager.Core.Tests.Infrastructure.Security.ExternalIdentity;

/// <summary>
/// Utilitários de teste OIDC: chaves RSA locais, emissão de ID tokens e metadados estáticos (sem rede).
/// </summary>
internal sealed class OidcTestKit : IDisposable
{
    internal const string ClientId = "kcm-test-client.apps.googleusercontent.com";
    internal const string Issuer = "https://accounts.google.com";

    private readonly RSA _rsa = RSA.Create(2048);
    private readonly RSA _otherRsa = RSA.Create(2048);

    internal OidcTestKit()
    {
        SigningKey = new RsaSecurityKey(_rsa) { KeyId = "kid-current" };
        OtherKey = new RsaSecurityKey(_otherRsa) { KeyId = "kid-other" };
    }

    internal RsaSecurityKey SigningKey { get; }

    internal RsaSecurityKey OtherKey { get; }

    internal static OidcProviderOptions GoogleOptions(bool enabled = true) => new()
    {
        Enabled = enabled,
        ClientIds = [ClientId],
        MetadataAddress = GoogleOidcDefaults.MetadataAddress,
        ValidIssuers = [.. GoogleOidcDefaults.ValidIssuers]
    };

    internal OpenIdConnectConfiguration Configuration(params SecurityKey[] keys)
    {
        var configuration = new OpenIdConnectConfiguration { Issuer = Issuer };
        foreach (var key in keys.Length == 0 ? [SigningKey] : keys)
        {
            configuration.SigningKeys.Add(key);
        }

        return configuration;
    }

    internal string CreateToken(
        string? subject = "google-sub-123",
        string audience = ClientId,
        string issuer = Issuer,
        DateTime? expiresUtc = null,
        DateTime? issuedAtUtc = null,
        SecurityKey? signingKey = null,
        IDictionary<string, object>? extraClaims = null)
    {
        var now = DateTime.UtcNow;
        var claims = new Dictionary<string, object>
        {
            ["email"] = "person@example.com",
            ["name"] = "Person Name",
            ["picture"] = "https://example.com/p.png"
        };

        if (subject is not null)
        {
            claims["sub"] = subject;
        }

        if (extraClaims is not null)
        {
            foreach (var (key, value) in extraClaims)
            {
                claims[key] = value;
            }
        }

        var issuedAt = issuedAtUtc ?? now;
        var descriptor = new SecurityTokenDescriptor
        {
            Issuer = issuer,
            Audience = audience,
            Claims = claims,
            IssuedAt = issuedAt,
            NotBefore = issuedAt,
            Expires = expiresUtc ?? now.AddMinutes(30),
            SigningCredentials = new SigningCredentials(signingKey ?? SigningKey, SecurityAlgorithms.RsaSha256)
        };

        return new JsonWebTokenHandler { SetDefaultTimesOnTokenCreation = false }.CreateToken(descriptor);
    }

    public void Dispose()
    {
        _rsa.Dispose();
        _otherRsa.Dispose();
    }
}

/// <summary>Gerenciador de configuração scriptável (retorna configurações em sequência ou lança).</summary>
internal sealed class ScriptedConfigurationManager : IConfigurationManager<OpenIdConnectConfiguration>
{
    private readonly Queue<Func<OpenIdConnectConfiguration>> _afterRefresh = new();
    private Func<OpenIdConnectConfiguration> _current;

    internal ScriptedConfigurationManager(Func<OpenIdConnectConfiguration> current)
    {
        _current = current;
    }

    internal int RefreshRequests { get; private set; }

    internal void EnqueueAfterRefresh(Func<OpenIdConnectConfiguration> next) => _afterRefresh.Enqueue(next);

    public Task<OpenIdConnectConfiguration> GetConfigurationAsync(CancellationToken cancel) => Task.FromResult(_current());

    public void RequestRefresh()
    {
        RefreshRequests++;
        if (_afterRefresh.Count > 0)
        {
            _current = _afterRefresh.Dequeue();
        }
    }
}

/// <summary>Provider de configuração que devolve sempre o mesmo gerenciador.</summary>
internal sealed class FixedConfigurationManagerProvider : IOidcConfigurationManagerProvider
{
    private readonly IConfigurationManager<OpenIdConnectConfiguration> _manager;

    internal FixedConfigurationManagerProvider(IConfigurationManager<OpenIdConnectConfiguration> manager)
    {
        _manager = manager;
    }

    public IConfigurationManager<OpenIdConnectConfiguration> GetConfigurationManager(
        ExternalIdentityProvider provider,
        OidcProviderOptions options) => _manager;
}

/// <summary>Monitor de opções mutável para testes.</summary>
internal sealed class TestOptionsMonitor<T> : IOptionsMonitor<T>
    where T : class
{
    internal TestOptionsMonitor(T value)
    {
        CurrentValue = value;
    }

    public T CurrentValue { get; set; }

    public T Get(string? name) => CurrentValue;

    public IDisposable? OnChange(Action<T, string?> listener) => null;
}

/// <summary>Adapter fake genérico (usado nos testes de factory, facade e extensibilidade).</summary>
internal sealed class FakeAdapter : IExternalIdentityProviderAdapter
{
    private readonly Func<string, ExternalIdentityValidationResult> _validate;

    internal FakeAdapter(ExternalIdentityProvider provider, Func<string, ExternalIdentityValidationResult>? validate = null)
    {
        Provider = provider;
        _validate = validate ?? (token => ExternalIdentityValidationResult.Success(
            new ExternalIdentityPrincipal(provider, $"sub-{token}", DateTimeOffset.UtcNow)));
    }

    public ExternalIdentityProvider Provider { get; }

    public Task<ExternalIdentityValidationResult> ValidateIdTokenAsync(string idToken, CancellationToken cancellationToken = default) =>
        Task.FromResult(_validate(idToken));
}

/// <summary>Logger que captura mensagens formatadas (verificação Zero-PII).</summary>
internal sealed class CapturingLogger<T> : Microsoft.Extensions.Logging.ILogger<T>
{
    internal List<string> Messages { get; } = [];

    public IDisposable? BeginScope<TState>(TState state)
        where TState : notnull => null;

    public bool IsEnabled(Microsoft.Extensions.Logging.LogLevel logLevel) => true;

    public void Log<TState>(
        Microsoft.Extensions.Logging.LogLevel logLevel,
        Microsoft.Extensions.Logging.EventId eventId,
        TState state,
        Exception? exception,
        Func<TState, Exception?, string> formatter)
    {
        Messages.Add(formatter(state, exception) + (exception is null ? string.Empty : " | " + exception));
    }
}