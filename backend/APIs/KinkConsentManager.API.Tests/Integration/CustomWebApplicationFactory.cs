using System.Globalization;
using System.Security.Cryptography;
using KinkConsentManager.Core.Domain.Options;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;
using KinkConsentManager.Core.Infrastructure.Data;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using SmartCoreHub.Core.SDK.Client.Notifications.Abstractions;
using SmartCoreHub.Core.SDK.Infrastructure.Data.DependencyInjection;

namespace KinkConsentManager.API.Tests.Integration;

public sealed class CustomWebApplicationFactory : WebApplicationFactory<Program>
{
    private readonly string _databaseName;
    private readonly string _jwtSecret = Convert.ToHexString(RandomNumberGenerator.GetBytes(40));
    private readonly string _kcmPepperKey = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
    private readonly string _kcmKekKey = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
    private readonly Dictionary<string, string?> _previousEnvironmentValues = new();
    private readonly int _externalAuthPermitLimit;
    private readonly int _authPermitLimit;
    private readonly int _sharedPublicPermitLimit;
    private readonly bool _multipleProvidersEnabled;
    private readonly Action<Dictionary<string, string?>>? _configureSettings;
    private readonly Action<IServiceCollection>? _configureExtraServices;

    /// <param name="externalAuthPermitLimit">Limite da policy <c>external-auth</c> (alto por padrão para não interferir).</param>
    /// <param name="authPermitLimit">Limite da policy <c>auth</c> (alto por padrão para não interferir).</param>
    /// <param name="sharedPublicPermitLimit">Limite da policy <c>shared-public</c> (alto por padrão para não interferir).</param>
    /// <param name="multipleProvidersEnabled">
    /// Valor de <c>Authentication:ExternalLinking:MultipleProvidersEnabled</c> (aplicado também como variável de ambiente
    /// <c>Authentication__ExternalLinking__MultipleProvidersEnabled</c>); padrão <c>false</c>.
    /// </param>
    /// <param name="sharedDatabaseName">Nome opcional de banco em memória para compartilhar entre duas réplicas no mesmo teste.</param>
    /// <param name="configureSettings">Hook opcional para sobrescrever settings antes da inicialização do host.</param>
    /// <param name="configureExtraServices">Hook opcional para substituir serviços no DI do host de teste.</param>
    public CustomWebApplicationFactory(
        int externalAuthPermitLimit = 10_000,
        int authPermitLimit = 10_000,
        int sharedPublicPermitLimit = 10_000,
        bool multipleProvidersEnabled = false,
        string? sharedDatabaseName = null,
        Action<Dictionary<string, string?>>? configureSettings = null,
        Action<IServiceCollection>? configureExtraServices = null)
    {
        _databaseName = string.IsNullOrWhiteSpace(sharedDatabaseName)
            ? $"InMemoryTestDb-{Guid.NewGuid()}"
            : sharedDatabaseName;
        _multipleProvidersEnabled = multipleProvidersEnabled;
        _externalAuthPermitLimit = externalAuthPermitLimit;
        _authPermitLimit = authPermitLimit;
        _sharedPublicPermitLimit = sharedPublicPermitLimit;
        _configureSettings = configureSettings;
        _configureExtraServices = configureExtraServices;
    }

    /// <summary>Despachos de e-mail capturados (ativação e senha temporária) durante os testes.</summary>
    public CapturingNotificationDispatchClient Notifications { get; } = new();

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");

        var testSettings = new Dictionary<string, string?>
        {
            ["DatabaseProvider"] = "INMEMORY",
            ["Database:SkipInitialization"] = "true",
            ["ConnectionStrings:DefaultConnection"] = _databaseName,
            ["TokenConfigurations:Secret"] = _jwtSecret,
            ["TokenConfigurations:Issuer"] = "KinkConsentManager.API.Tests",
            ["TokenConfigurations:Audience"] = "KinkConsentManager.Client.Tests",
            ["TokenConfigurations:Minutes"] = "60",
            ["TokenConfigurations:DaysToExpiry"] = "7",
            ["AuthCookie:CookieName"] = "kcm_refresh_token",
            ["AuthCookie:Path"] = "/api/v1",
            ["AuthCookie:SameSite"] = "Strict",
            ["AuthCookie:Secure"] = "true",
            ["AuthCookie:ExposeRefreshTokenInBody"] = "false",
            ["Cors:AllowedOrigins:0"] = "http://localhost:4200",
            ["KcmCrypto:Provider"] = "Configuration",
            ["KcmCrypto:Pepper:CurrentVersion"] = "1",
            ["KcmCrypto:Pepper:Keys:1"] = _kcmPepperKey,
            ["KcmCrypto:Kek:CurrentVersion"] = "1",
            ["KcmCrypto:Kek:Keys:1"] = _kcmKekKey,
            ["Compression:Algorithm"] = "Zstd",
            ["DataMigration:Enabled"] = "false",
            ["DataMigration:RunOnStartup"] = "false",
            ["Localization:FunctionalMessages:DefaultCulture"] = "en-US",
            ["Localization:FunctionalMessages:AllowQueryCulture"] = "true",
            ["ApplicationUrls:FrontendPublicBaseUrl"] = "http://localhost:4200",
            // Keep recovery e-mails deterministic in Testing (prod appsettings uses .com).
            ["PasswordRecovery:SupportEmail"] = "support@kinkconsentmanager.local",
            ["Authentication:ExternalIdentity:Providers:Google:Enabled"] = "true",
            ["Authentication:ExternalIdentity:Providers:Google:ClientIds:0"] = "kcm-tests.apps.googleusercontent.com",
            ["Authentication:ExternalIdentity:Providers:Microsoft:Enabled"] = "true",
            ["Authentication:ExternalIdentity:Providers:Microsoft:ClientIds:0"] = "00000000-0000-0000-0000-000000000001",
            ["Authentication:ExternalLinking:MultipleProvidersEnabled"] = _multipleProvidersEnabled ? "true" : "false",
            ["RateLimiting:ExternalAuth:Enabled"] = "true",
            ["RateLimiting:ExternalAuth:PermitLimit"] = _externalAuthPermitLimit.ToString(CultureInfo.InvariantCulture),
            ["RateLimiting:ExternalAuth:WindowSeconds"] = "60",
            ["RateLimiting:Policies:0:Policy"] = nameof(ApiRateLimitPolicyType.Auth),
            ["RateLimiting:Policies:0:Enabled"] = "true",
            ["RateLimiting:Policies:0:PermitLimit"] = _authPermitLimit.ToString(CultureInfo.InvariantCulture),
            ["RateLimiting:Policies:0:WindowSeconds"] = "60",
            ["RateLimiting:Policies:1:Policy"] = nameof(ApiRateLimitPolicyType.SharedPublic),
            ["RateLimiting:Policies:1:Enabled"] = "true",
            ["RateLimiting:Policies:1:PermitLimit"] = _sharedPublicPermitLimit.ToString(CultureInfo.InvariantCulture),
            ["RateLimiting:Policies:1:WindowSeconds"] = "60"
        };

        _configureSettings?.Invoke(testSettings);

        // Program.cs constrói o WebApplicationBuilder e chama Configure(builder) antes de builder.Build(),
        // aplicando AddJsonFile("appsettings.json") seguido de AddEnvironmentVariables().
        // Definir as variáveis de ambiente antes do startup garante que o container DI receba as
        // configurações de teste (INMEMORY, SkipInitialization e Secret >= 64 bytes) na inicialização.
        ApplyEnvironmentVariables(testSettings);

        foreach (var (key, value) in testSettings)
        {
            builder.UseSetting(key, value);
        }

        builder.ConfigureAppConfiguration((_, configBuilder) =>
        {
            configBuilder.AddInMemoryCollection(testSettings);
        });

        builder.ConfigureServices(services =>
        {
            // Garante isolamento real do banco em memória por instância de factory,
            // mesmo quando DatabaseExtensions utiliza nome fixo para INMEMORY.
            services.RemoveAll<DbContextOptions<KinkConsentManagerDbContext>>();
            services.RemoveAll<DbContextOptions>();
            services.RemoveAll<KinkConsentManagerDbContext>();
            services.RemoveAll<DbContext>();

            services.AddConfiguredDbContext<KinkConsentManagerDbContext>(options =>
                options.UseInMemoryDatabase(_databaseName));

            // Nenhum e-mail real é despachado: o dublê captura token de ativação e senha temporária.
            services.RemoveAll<INotificationDispatchClient>();
            services.AddSingleton<INotificationDispatchClient>(Notifications);

            // Validação OIDC real exige rede/JWKS: os adapters externos são substituídos por dublês determinísticos.
            services.RemoveAll<IExternalIdentityProviderAdapter>();
            services.AddSingleton<IExternalIdentityProviderAdapter, FakeGoogleIdentityAdapter>();
            services.AddSingleton<IExternalIdentityProviderAdapter, FakeMicrosoftIdentityAdapter>();

            _configureExtraServices?.Invoke(services);
        });
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing)
        {
            foreach (var (envKey, previousValue) in _previousEnvironmentValues)
            {
                Environment.SetEnvironmentVariable(envKey, previousValue);
            }

            _previousEnvironmentValues.Clear();
        }

        base.Dispose(disposing);
    }

    private void ApplyEnvironmentVariables(Dictionary<string, string?> testSettings)
    {
        var envOverrides = new Dictionary<string, string?>(testSettings.Count + 1)
        {
            ["ASPNETCORE_ENVIRONMENT"] = "Testing"
        };

        foreach (var (key, value) in testSettings)
        {
            envOverrides[key.Replace(":", "__", StringComparison.Ordinal)] = value;
        }

        foreach (var (envKey, value) in envOverrides)
        {
            if (!_previousEnvironmentValues.ContainsKey(envKey))
            {
                _previousEnvironmentValues[envKey] = Environment.GetEnvironmentVariable(envKey);
            }

            Environment.SetEnvironmentVariable(envKey, value);
        }
    }
}
