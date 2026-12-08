using System.Globalization;
using System.Security.Cryptography;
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
    private readonly string _databaseName = $"InMemoryTestDb-{Guid.NewGuid()}";
    private readonly string _jwtSecret = Convert.ToHexString(RandomNumberGenerator.GetBytes(40));
    private readonly string _aesGcmKey = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
    private readonly string _kcmPepperKey = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
    private readonly string _kcmKekKey = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
    private readonly Dictionary<string, string?> _previousEnvironmentValues = new();
    private readonly int _externalAuthPermitLimit;

    /// <param name="externalAuthPermitLimit">Limite da policy <c>external-auth</c> (alto por padrão para não interferir).</param>
    public CustomWebApplicationFactory(int externalAuthPermitLimit = 10_000)
    {
        _externalAuthPermitLimit = externalAuthPermitLimit;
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
            ["SecuritySettings:CryptoType"] = "AesGcm",
            ["SecuritySettings:AesGcmSettings:Key"] = _aesGcmKey,
            ["KcmCrypto:Provider"] = "Configuration",
            ["KcmCrypto:Pepper:CurrentVersion"] = "1",
            ["KcmCrypto:Pepper:Keys:1"] = _kcmPepperKey,
            ["KcmCrypto:Kek:CurrentVersion"] = "1",
            ["KcmCrypto:Kek:Keys:1"] = _kcmKekKey,
            ["ChecklistProtection:EnableCompress"] = "true",
            ["ChecklistProtection:EnableCryptography"] = "true",
            ["ChecklistProtection:CryptoAlgorithm"] = "AesGcm",
            ["Compression:Algorithm"] = "Zstd",
            ["Localization:FunctionalMessages:DefaultCulture"] = "en-US",
            ["Localization:FunctionalMessages:AllowQueryCulture"] = "true",
            ["ApplicationUrls:FrontendPublicBaseUrl"] = "http://localhost:4200",
            // Keep recovery e-mails deterministic in Testing (prod appsettings uses .com).
            ["PasswordRecovery:SupportEmail"] = "support@kinkconsentmanager.local",
            ["Authentication:ExternalIdentity:Providers:Google:Enabled"] = "true",
            ["Authentication:ExternalIdentity:Providers:Google:ClientIds:0"] = "kcm-tests.apps.googleusercontent.com",
            ["Authentication:ExternalIdentity:Providers:Microsoft:Enabled"] = "true",
            ["Authentication:ExternalIdentity:Providers:Microsoft:ClientIds:0"] = "00000000-0000-0000-0000-000000000001",
            ["RateLimiting:ExternalAuth:Enabled"] = "true",
            ["RateLimiting:ExternalAuth:PermitLimit"] = _externalAuthPermitLimit.ToString(CultureInfo.InvariantCulture),
            ["RateLimiting:ExternalAuth:WindowSeconds"] = "60"
        };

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
