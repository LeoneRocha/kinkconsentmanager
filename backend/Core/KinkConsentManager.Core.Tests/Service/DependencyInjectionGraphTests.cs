using System.Security.Cryptography;
using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Account;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Options;
using KinkConsentManager.Core.Service.API.DI;
using KinkConsentManager.Core.Service.Notifications;
using KinkConsentManager.Core.Service.Services;
using Microsoft.AspNetCore.Builder;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions;
using SmartCoreHub.Core.SDK.Client.Notifications;
using SmartCoreHub.Core.SDK.Client.Notifications.Abstractions;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Compression;
using SmartCoreHub.Core.SDK.Domain.Security.Protection;

namespace KinkConsentManager.Core.Tests.Service;

[TestFixture]
public sealed class DependencyInjectionGraphTests
{
    [Test]
    public void Configure_WithValidSecretAndInMemoryProvider_ShouldResolveCoreServicesWithoutCircularDependencies()
    {
        // Cenário: Inicialização do grafo completo de DI via WebApplicationBuilderServicesConfigure.Configure com DatabaseProvider = INMEMORY e segredo >= 64 bytes.
        // Objetivo: Garantir que IAuthenticationService, IApplicationDispatcher, IValidationMessageService e IValidator<RegisterUserKinkRequestDto> sejam resolvidos sem erros.
        var tempKeysPath = Path.Combine(Path.GetTempPath(), $"kcm-dp-tests-{Guid.NewGuid():N}");
        try
        {
            var builder = WebApplication.CreateBuilder();
            builder.Configuration.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["DatabaseProvider"] = "INMEMORY",
                ["TokenConfigurations:Secret"] = new string('S', 64),
                ["TokenConfigurations:Issuer"] = "KinkConsentManager.API",
                ["TokenConfigurations:Audience"] = "KinkConsentManager.Client",
                ["TokenConfigurations:Minutes"] = "60",
                ["TokenConfigurations:DaysToExpiry"] = "7",
                ["KcmCrypto:Provider"] = "Configuration",
                ["KcmCrypto:Pepper:CurrentVersion"] = "1",
                ["KcmCrypto:Pepper:Keys:1"] = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)),
                ["KcmCrypto:Kek:CurrentVersion"] = "1",
                ["KcmCrypto:Kek:Keys:1"] = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)),
                ["Compression:Algorithm"] = "Zstd",
                ["Cors:AllowedOrigins:0"] = "http://localhost:4200",
                ["DataProtection:KeysPath"] = tempKeysPath,
                ["DataProtection:ApplicationName"] = "KinkConsentManager.Tests"
            });

            WebApplicationBuilderServicesConfigure.Configure(builder);

            using var app = builder.Build();
            using var scope = app.Services.CreateScope();
            var sp = scope.ServiceProvider;

            sp.GetRequiredService<IAuthenticationService>().Should().NotBeNull();
            sp.GetRequiredService<IAccountService>().Should().NotBeNull();
            // Dependências opcionais não registradas virariam null em silêncio (ex.: invalidação pós-commit).
            var accountPersistence = sp.GetRequiredService<AccountPersistenceDependencies>();
            accountPersistence.AuthIdentityCache.Should().NotBeNull();
            accountPersistence.Terms.TermsDocuments.Should().NotBeNull();
            accountPersistence.Terms.AcceptedTermRepository.Should().NotBeNull();
            accountPersistence.Mapper.Should().NotBeNull();
            sp.GetRequiredService<Core.Service.Services.AuthenticationPersistenceDependencies>()
                .AuthIdentityCache.Should().NotBeNull();
            sp.GetRequiredService<Core.Service.Services.ExternalAuthenticationDependencies>()
                .AuthIdentityCache.Should().NotBeNull();
            sp.GetRequiredService<IValidator<ChangePasswordRequestDto>>().Should().NotBeNull();
            sp.GetRequiredService<IValidator<DeleteAccountRequestDto>>().Should().NotBeNull();
            sp.GetRequiredService<IUserKinkChecklistRepository>().Should().NotBeNull();
            sp.GetRequiredService<IUserKinkChecklistService>().Should().NotBeNull();
            sp.GetRequiredService<IChecklistPlanLimitService>().Should().NotBeNull();
            sp.GetRequiredService<IChecklistSharePlanLimitService>().Should().NotBeNull();
            sp.GetRequiredService<IUserKinkChecklistShareRepository>().Should().NotBeNull();
            sp.GetRequiredService<ISharedChecklistCacheService>().Should().NotBeNull();
            sp.GetRequiredService<IAuthIdentityCacheService>().Should().NotBeNull();
            sp.GetRequiredService<IResilientMultiTierCacheService>().Should().NotBeNull();
            sp.GetRequiredService<Core.Infrastructure.Caching.MultiTier.IMultiTierCacheProfileResolver>().Should().NotBeNull();
            sp.GetRequiredService<Core.Infrastructure.Caching.MultiTier.IMultiTierCacheResiliencePolicyRegistry>().Should().NotBeNull();
            sp.GetRequiredService<Core.Infrastructure.Caching.ISharedChecklistMultiTierCacheConfigurationResolver>().Should().NotBeNull();
            sp.GetRequiredService<Core.Infrastructure.Caching.ISharedChecklistCacheResiliencePolicyRegistry>().Should().NotBeNull();
            sp.GetRequiredService<SmartCoreHub.Core.SDK.Domain.Interfaces.Common.ICacheService>().Should().NotBeNull();
            sp.GetRequiredService<ICompressionService>().Should().NotBeNull();
            sp.GetRequiredService<SmartCoreHub.Core.SDK.Domain.Interfaces.Common.ICachePayloadTransformService>().Should().NotBeNull();
            sp.GetServices<Microsoft.Extensions.Hosting.IHostedService>()
                .Should().ContainSingle(s => s is Core.Infrastructure.Caching.SharedChecklistCacheStartupCheck);
            sp.GetRequiredService<IChecklistPayloadProtector>().Should().NotBeNull();
            sp.GetRequiredService<IApplicationDispatcher>().Should().NotBeNull();
            sp.GetRequiredService<IValidationMessageService>().Should().NotBeNull();
            sp.GetRequiredService<IValidator<RegisterUserKinkRequestDto>>().Should().NotBeNull();
            sp.GetRequiredService<IValidator<ActivateAccountRequestDto>>().Should().NotBeNull();
            sp.GetRequiredService<IValidator<ResendActivationRequestDto>>().Should().NotBeNull();
            sp.GetRequiredService<IValidator<ForgotPasswordRequestDto>>().Should().NotBeNull();
            sp.GetRequiredService<IValidator<ResetPasswordWithTemporaryRequestDto>>().Should().NotBeNull();
            sp.GetRequiredService<IAccountEmailDispatchService>().Should().NotBeNull();
            sp.GetRequiredService<IOpaqueTokenGenerator>().Should().NotBeNull();
            sp.GetRequiredService<IRandomPasswordGenerator>().Should().NotBeNull();
            sp.GetRequiredService<IOptions<AccountActivationOptions>>().Value.TemplateKey
                .Should().Be("kcm_UserRegisteredWelcome");
            var passwordRecoveryOptions = sp.GetRequiredService<IOptions<PasswordRecoveryOptions>>().Value;
            passwordRecoveryOptions.TemplateKey.Should().Be("kcm_UserPasswordRecovery");
            passwordRecoveryOptions.PasswordChangedTemplateKey.Should().Be("kcm_PasswordChangedConfirmation");
            passwordRecoveryOptions.SupportEmail.Should().Be("support@kinkconsentmanager.local");
            sp.GetRequiredService<INotificationDispatchClient>().Should().BeOfType<NullNotificationDispatchClient>();
            sp.GetRequiredService<SmartCoreHub.Core.SDK.Domain.Interfaces.Resilience.IResiliencePolicyConfig>()
                .Should().NotBeNull();
            sp.GetRequiredService<IValidator<UpsertUserKinkChecklistRequestDto>>().Should().NotBeNull();
            sp.GetRequiredService<IChecklistSchemaCatalog>().GetSchema("2.0").Should().NotBeNull();
            sp.GetRequiredService<IChecklistAnswerKeyResolver>().Should().NotBeNull();
            sp.GetRequiredService<IChecklistProfilePrefillService>().Should().BeOfType<ChecklistProfilePrefillService>();
            sp.GetServices<IChecklistCatalogProvider>().Should().ContainSingle(p => p.Kind == "embedded");
            sp.GetRequiredService<IOptions<ChecklistCatalogOptions>>().Value.Source.Should().Be("embedded");
            var formatOptions = sp.GetRequiredService<IOptions<ChecklistFormatOptions>>().Value;
            formatOptions.PersistOnRead.Should().BeFalse();
            formatOptions.AcceptLegacyWrites.Should().BeTrue();
            sp.GetRequiredService<Core.Service.Services.UserKinkChecklistFormatDependencies>().Should().NotBeNull();
        }
        finally
        {
            if (Directory.Exists(tempKeysPath))
            {
                Directory.Delete(tempKeysPath, recursive: true);
            }
        }
    }

    [Test]
    public void Configure_WhenNotificationDispatchIsConfigured_ShouldRegisterSdkClientInsteadOfNullClient()
    {
        // Cenário: SmartCoreHub:NotificationDispatch com ServiceEndpointUrl e ApiKey preenchidos.
        // Objetivo: Registrar o client real do SDK (AddSmartCoreHubNotificationDispatch) em vez do NullNotificationDispatchClient.
        var tempKeysPath = Path.Combine(Path.GetTempPath(), $"kcm-dp-notif-{Guid.NewGuid():N}");
        try
        {
            var builder = WebApplication.CreateBuilder();
            builder.Configuration.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["DatabaseProvider"] = "INMEMORY",
                ["TokenConfigurations:Secret"] = new string('S', 64),
                ["TokenConfigurations:Issuer"] = "KinkConsentManager.API",
                ["TokenConfigurations:Audience"] = "KinkConsentManager.Client",
                ["TokenConfigurations:Minutes"] = "60",
                ["TokenConfigurations:DaysToExpiry"] = "7",
                ["KcmCrypto:Provider"] = "Configuration",
                ["KcmCrypto:Pepper:CurrentVersion"] = "1",
                ["KcmCrypto:Pepper:Keys:1"] = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)),
                ["KcmCrypto:Kek:CurrentVersion"] = "1",
                ["KcmCrypto:Kek:Keys:1"] = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)),
                ["Compression:Algorithm"] = "Zstd",
                ["Cors:AllowedOrigins:0"] = "http://localhost:4200",
                ["DataProtection:KeysPath"] = tempKeysPath,
                ["DataProtection:ApplicationName"] = "KinkConsentManager.Tests",
                ["SmartCoreHub:NotificationDispatch:ServiceEndpointUrl"] = "https://smartcorehub.example.com",
                ["SmartCoreHub:NotificationDispatch:ApiKey"] = "test-api-key-not-a-secret",
                ["SmartCoreHub:NotificationDispatch:CryptographyType"] = "None",
                ["SmartCoreHub:NotificationDispatch:TimeoutSeconds"] = "30"
            });

            WebApplicationBuilderServicesConfigure.Configure(builder);

            using var app = builder.Build();
            using var scope = app.Services.CreateScope();

            var client = scope.ServiceProvider.GetRequiredService<INotificationDispatchClient>();
            client.Should().BeOfType<NotificationDispatchClient>();
            scope.ServiceProvider.GetRequiredService<IAccountEmailDispatchService>().Should().NotBeNull();
        }
        finally
        {
            if (Directory.Exists(tempKeysPath))
            {
                Directory.Delete(tempKeysPath, recursive: true);
            }
        }
    }

    [Test]
    public void Configure_WhenJwtSecretIsShorterThan64Bytes_ShouldThrowInvalidOperationException()
    {
        // Cenário: Configuração de startup informando TokenConfigurations:Secret com menos de 64 bytes (512 bits) exigidos para HS512.
        // Objetivo: Garantir falha imediata no startup com InvalidOperationException.
        var tempKeysPath = Path.Combine(Path.GetTempPath(), $"kcm-dp-short-{Guid.NewGuid():N}");
        try
        {
            var builder = WebApplication.CreateBuilder();
            builder.Configuration.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["DatabaseProvider"] = "INMEMORY",
                ["TokenConfigurations:Secret"] = new string('S', 63),
                ["TokenConfigurations:Issuer"] = "KinkConsentManager.API",
                ["TokenConfigurations:Audience"] = "KinkConsentManager.Client",
                ["TokenConfigurations:Minutes"] = "60",
                ["TokenConfigurations:DaysToExpiry"] = "7",
                ["KcmCrypto:Provider"] = "Configuration",
                ["KcmCrypto:Pepper:CurrentVersion"] = "1",
                ["KcmCrypto:Pepper:Keys:1"] = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)),
                ["KcmCrypto:Kek:CurrentVersion"] = "1",
                ["KcmCrypto:Kek:Keys:1"] = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)),
                ["Cors:AllowedOrigins:0"] = "http://localhost:4200",
                ["DataProtection:KeysPath"] = tempKeysPath
            });

            var act = () => WebApplicationBuilderServicesConfigure.Configure(builder);

            act.Should().Throw<InvalidOperationException>()
                .WithMessage("*64 bytes*");
        }
        finally
        {
            if (Directory.Exists(tempKeysPath))
            {
                Directory.Delete(tempKeysPath, recursive: true);
            }
        }
    }
}
