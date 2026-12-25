using System.Text.Json.Serialization;
using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Options;
using KinkConsentManager.Core.Domain.Validators.Authentication;
using KinkConsentManager.Core.Infrastructure.Caching;
using KinkConsentManager.Core.Infrastructure.Data;
using KinkConsentManager.Core.Infrastructure.DataSeed;
using KinkConsentManager.Core.Infrastructure.Terms;
using KinkConsentManager.Core.Infrastructure.Jobs;
using KinkConsentManager.Core.Infrastructure.Repositories;
using KinkConsentManager.Core.Infrastructure.Schemas;
using KinkConsentManager.Core.Infrastructure.Schemas.Providers;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;
using SmartCoreHub.Core.SDK.Infrastructure.Security.ExternalIdentity;
using SmartCoreHub.Core.SDK.Service.API.DI.Security.Extensions;
using KinkConsentManager.Core.Service.Localization;
using KinkConsentManager.Core.Service.Mappings;
using KinkConsentManager.Core.Service.Security;
using KinkConsentManager.Core.Service.Services;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using SmartCoreHub.Core.SDK.Application.Cqrs.MediatR;
using SmartCoreHub.Core.SDK.Domain.Interfaces;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Infrastructure.DependencyInjection;
using SmartCoreHub.Core.SDK.Infrastructure.Filters;
using SmartCoreHub.Core.SDK.Infrastructure.Repositories.Generic;
using SmartCoreHub.Core.SDK.Infrastructure.Security;
using SmartCoreHub.Core.SDK.Service.API.DI.Documentation.Extensions;
using SmartCoreHub.Core.SDK.Service.API.DI.Hosting.Extensions;
using SmartCoreHub.Core.SDK.Service.API.DI.Observability.Extensions;
using SmartCoreHub.Core.SDK.Service.API.DI.Performance.Extensions;
using SmartCoreHub.Core.SDK.Service.API.DI.Performance.Options;
using SmartCoreHub.Core.SDK.Service.API.DI.Primitives.Extensions;
using SmartCoreHub.Core.SDK.Service.DependenciesCollection.Extensions;
using SmartCoreHub.Core.SDK.Service.Security;
using SmartCoreHub.Core.SDK.Service.API.Authentication.Cookies;
using SmartCoreHub.Core.SDK.Service.API.DI.Cors.Extensions;
using SmartCoreHub.Core.SDK.Service.API.DI.Cors.Options;
using SmartCoreHub.Core.SDK.Infrastructure.Data.DependencyInjection;
using SmartCoreHub.Core.SDK.Infrastructure.Data.Configurations;
using SmartCoreHub.Core.SDK.Infrastructure.Jobs;

namespace KinkConsentManager.Core.Service.API.DI;

/// <summary>
/// Centraliza a composição e o registro de todos os serviços da aplicação no <see cref="WebApplicationBuilder"/>.
/// </summary>
public static class WebApplicationBuilderServicesConfigure
{
    /// <summary>
    /// Registra os serviços de hosting, aplicação, segurança JWT, persistência, CQRS,
    /// localização, documentação OpenAPI/Swagger, CORS, observabilidade e validação do grafo DI.
    /// </summary>
    /// <param name="builder">Builder da aplicação web.</param>
    public static void Configure(WebApplicationBuilder builder)
    {
        ArgumentNullException.ThrowIfNull(builder);

        // Hosting, Performance, Insights, ForwardedHeaders, DataProtection (Core.SDK)
        builder.Services.AddAspNetCoreApiBasics();
        builder.Services.AddSdkCorePrimitives(includeNullAppLogger: false);
        builder.AddApplicationInsightsIfConfigured();
        builder.AddApiPerformance(BuildApiPerformanceOptions(builder.Configuration));
        builder.Services.AddForwardedHeadersFromConfiguration(builder.Configuration, builder.Environment);
        builder.Services.AddFileSystemDataProtection(builder.Configuration, builder.Environment);

        // Resiliência de startup (Core.SDK): BackgroundServiceExceptionBehavior.Ignore, DatabaseResilienceOptions,
        // estado de recuperação compartilhado com /ready e worker de auto-recuperação do banco em modo degradado.
        builder.AddHostStartupResilience<KinkConsentManagerDbContext>();

        // Cache resiliente em 2 níveis (L1 Memory + L2 Redis TCP/TLS via SmartCoreHub.Core.SDK)
        builder.Services.AddSdkCachingFromConfiguration(builder.Configuration);
        builder.Services.Configure<ChecklistSharingCacheOptions>(
            builder.Configuration.GetSection(ChecklistSharingCacheOptions.SectionName));
        builder.Services.Configure<ChecklistSharingMultiTierCacheOptions>(
            builder.Configuration.GetSection(ChecklistSharingMultiTierCacheOptions.SectionName));
        builder.Services.AddSingleton<ISharedChecklistMultiTierCacheConfigurationResolver, SharedChecklistMultiTierCacheConfigurationResolver>();
        builder.Services.AddSingleton<ISharedChecklistCacheResiliencePolicyRegistry, SharedChecklistCacheResiliencePolicyRegistry>();
        builder.Services.AddScoped<ISharedChecklistCacheService>(sp => new SharedChecklistCacheService(
            sp.GetRequiredService<ICacheService>(),
            sp.GetRequiredService<ISharedChecklistMultiTierCacheConfigurationResolver>(),
            sp.GetRequiredService<ISharedChecklistCacheResiliencePolicyRegistry>(),
            sp.GetService<IAppLogger>(),
            sp.GetRequiredService<ICachePayloadTransformService>()));
        // Emite os logs de configuração do cache na subida (RN-17 / RN-27) e aquece a conexão do L2 em segundo plano.
        builder.Services.AddHostedService<SharedChecklistCacheStartupCheck>();
        builder.Services.Configure<ExternalLinkingOptions>(
            builder.Configuration.GetSection(ExternalLinkingOptions.SectionName));
        // Cookie de refresh token do SDK com o nome e as chaves atuais do KCM (seção AuthCookie inalterada).
        builder.Services.AddSmartCoreHubAuthCookies<KcmAuthCookieOptions>(builder.Configuration);

        // Localização Centralizada, FluentValidation, CQRS MediatRAdapter (Core.SDK), Banco Supabase, JWT
        builder.Services.AddSmartCoreHubFunctionalMessages(
            options => builder.Configuration.GetSection("Localization:FunctionalMessages").Bind(options),
            typeof(KinkConsentManagerDbContext).Assembly,
            "KinkConsentManager.Core.Infrastructure.Localization.Resources");
        builder.Services.AddScoped<IValidationMessageService, ValidationMessageService>();
        builder.Services.AddScoped<IErrorGetLocalizationService>(sp =>
            (ValidationMessageService)sp.GetRequiredService<IValidationMessageService>());
        builder.Services.AddValidatorsFromAssemblyContaining<RegisterUserKinkRequestValidator>();
        builder.Services.AddSmartCoreHubMediatRAdapter(typeof(WebApplicationBuilderServicesConfigure).Assembly);
        builder.Services.AddDatabase(builder.Configuration);
        builder.Services.AddMigrationHistoryProtectionTrigger(KcmMigrationHistoryProtection.CreateOptions());
        builder.Services.AddScoped<ISecurityTokenAdapterFactory, SecurityTokenAdapterFactory>();
        builder.Services.AddScoped<IJwtAccessTokenService, JwtAccessTokenService>();
        builder.Services.AddScoped<IJwtTokenService, JwtTokenService>();
        builder.Services.AddScoped(typeof(IGenericRepository<>), typeof(KinkConsentManagerGenericRepository<>));
        builder.Services.AddScoped<IUserKinkRepository, UserKinkRepository>();
        builder.Services.AddScoped<IUserKinkAcceptedTermRepository, UserKinkAcceptedTermRepository>();
        builder.Services.AddSingleton<ILegalDocumentCatalog, LegalDocumentCatalog>();
        builder.Services.AddScoped<ITermsDocumentService, TermsDocumentService>();
        // Registra as versões efetivas e falha a subida se faltar algum dos 6 .md embutidos (Termos e Política vigentes por idioma).
        builder.Services.AddHostedService<TermsStartupCheck>();
        builder.Services.AddScoped<IUserKinkRefreshTokenRepository, UserKinkRefreshTokenRepository>();
        // Versões desconhecidas ou mínima maior que a vigente impedem a subida (ValidateOnStart).
        builder.Services.AddSingleton<IValidateOptions<TermsOfUseOptions>, TermsOfUseOptionsValidator>();
        builder.Services.AddOptions<TermsOfUseOptions>()
            .Bind(builder.Configuration.GetSection(TermsOfUseOptions.SectionName))
            .ValidateOnStart();
        builder.Services.AddScoped<IUserKinkChecklistRepository, UserKinkChecklistRepository>();
        builder.Services.AddScoped<IUserKinkChecklistShareRepository, UserKinkChecklistShareRepository>();
        builder.Services.AddScoped<IUserKinkProfileRepository, UserKinkProfileRepository>();
        builder.Services.AddScoped<IRefreshTokenCleanupService, RefreshTokenCleanupService>();
        builder.Services.AddSingleton<IRefreshTokenCleanupScheduler, RefreshTokenCleanupScheduler>();
        // Motor de jobs do SDK: gatilho anti-stampede + ciclo periódico opcional (seção RefreshTokenCleanup inalterada).
        builder.Services.AddThrottledBackgroundJob<RefreshTokenCleanupJob, RefreshTokenCleanupOptions>(
            builder.Configuration,
            RefreshTokenCleanupOptions.SectionName);
        builder.Services.AddScoped<AuthenticationPersistenceDependencies>();
        builder.Services.AddScoped<AuthenticationSecurityDependencies>();
        builder.Services.AddScoped<AuthenticationValidationDependencies>();
        builder.Services.AddAccountNotifications(builder.Configuration);
        builder.Services.AddScoped<IAuthenticationService, AuthenticationService>();
        builder.Services.AddScoped<AccountPersistenceDependencies>();
        builder.Services.AddScoped<AccountValidationDependencies>();
        builder.Services.AddScoped<AccountExternalIdentityDependencies>();
        builder.Services.AddScoped<IAccountService, AccountService>();

        // Identidade externa (OIDC genérico via SmartCoreHub.Core.SDK; Google/Microsoft habilitados somente via configuração) e rate limiting dedicado.
        builder.Services.AddSmartCoreHubExternalIdentity(builder.Configuration)
            .AddGoogle()
            .AddMicrosoft();
        builder.Services.PostConfigure<ExternalIdentityOptions>(options =>
        {
            var msConfig = builder.Configuration
                .GetSection(MicrosoftOidcAuthenticationOptions.SectionName)
                .Get<MicrosoftOidcAuthenticationOptions>();
            if (msConfig is { IsConfigured: true } &&
                options.Providers.TryGetValue(ExternalIdentityProvider.Microsoft, out var msProvider) &&
                msProvider is not null &&
                msProvider.ClientIds is not { Length: > 0 })
            {
                msProvider.Enabled = true;
                msProvider.ClientIds = [msConfig.ClientId.Trim()];
            }
        });
        builder.Services.AddScoped<IUserKinkExternalLoginRepository, UserKinkExternalLoginRepository>();
        builder.Services.AddScoped<IUserSessionIssuer, UserSessionIssuer>();
        builder.Services.AddSingleton<IExternalRedirectCodeStore<ExternalLoginResponseDto>, InMemoryExternalRedirectCodeStore<ExternalLoginResponseDto>>();
        builder.Services.AddScoped<ExternalAuthenticationPersistenceDependencies>();
        builder.Services.AddScoped<ExternalAuthenticationSecurityDependencies>();
        builder.Services.AddScoped<ExternalAuthenticationValidationDependencies>();
        builder.Services.AddScoped<ExternalAuthenticationDependencies>();
        builder.Services.AddScoped<IExternalAuthenticationService, ExternalAuthenticationService>();
        builder.Services.AddScoped<IExternalLoginAccountService, ExternalLoginAccountService>();
        builder.Services.AddSmartCoreHubExternalAuthRateLimiting(builder.Configuration);
        builder.Services.AddSmartCoreHubNamedRateLimiting<KcmRateLimitPolicyOptions>(
            builder.Configuration,
            ApiRateLimitPolicies.Defaults);
        builder.Services.Configure<ChecklistCatalogOptions>(
            builder.Configuration.GetSection(ChecklistCatalogOptions.SectionName));
        builder.Services.Configure<ChecklistFormatOptions>(
            builder.Configuration.GetSection(ChecklistFormatOptions.SectionName));
        builder.Services.AddSingleton<IChecklistCatalogProvider, EmbeddedChecklistCatalogProvider>();
        builder.Services.AddSingleton<IChecklistSchemaCatalog, ChecklistSchemaCatalog>();
        builder.Services.AddSingleton<IChecklistAnswerKeyResolver, ChecklistAnswerKeyResolver>();
        builder.Services.Configure<ChecklistAnswersBackfillOptions>(
            builder.Configuration.GetSection(ChecklistAnswersBackfillOptions.SectionName));
        builder.Services.AddSingleton<ChecklistAnswersFormatBackfillJob>();
        builder.Services.AddHostedService<ChecklistAnswersFormatBackfillHostedService>();
        builder.Services.AddScoped<IChecklistCompletionService, ChecklistCompletionService>();
        builder.Services.AddScoped<IChecklistProfilePrefillService, ChecklistProfilePrefillService>();
        builder.Services.AddScoped<IChecklistPlanLimitService, ChecklistPlanLimitService>();
        builder.Services.AddScoped<IChecklistSharePlanLimitService, ChecklistSharePlanLimitService>();
        builder.Services.AddScoped<UserKinkChecklistPersistenceDependencies>();
        builder.Services.AddScoped<UserKinkChecklistPolicyDependencies>();
        builder.Services.AddScoped<UserKinkChecklistValidationDependencies>();
        builder.Services.AddScoped<UserKinkChecklistFormatDependencies>();
        builder.Services.AddScoped<IUserKinkChecklistService, UserKinkChecklistService>();
        builder.Services.AddScoped<UserKinkProfileValidationDependencies>();
        builder.Services.AddScoped<IUserKinkProfileService, UserKinkProfileService>();
        builder.Services.AddApplicationCompression(builder.Configuration);
        builder.Services.AddKcmCrypto(builder.Configuration);
        builder.Services.AddDataMigrationAssistant(builder.Configuration);
        builder.Services.AddJwtAuthentication(builder.Configuration);

        // Enums tipados no wire JSON (snake_case via JsonStringEnumMemberName; AccountKind/PlanTier = PascalCase).
        builder.Services.Configure<JsonOptions>(options =>
        {
            options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
        });

        // Registra o filtro do Core.SDK para traduzir envelopes ServiceResponse/ErrorResponse na resposta HTTP
        builder.Services.Configure<MvcOptions>(options =>
        {
            options.Filters.AddService<FunctionalMessageResultFilter>();
        });

        // Superfície HTTP: Swagger, OpenAPI, CORS (Core.SDK)
        var docs = KinkConsentManagerDocumentationOptions.Branding.CreateDocumentation(builder.Configuration);
        builder.Services.AddSingleton(docs);
        builder.Services.AddCustomSwagger(docs);
        builder.Services.AddCustomOpenApi(docs);
        builder.Services.AddCredentialedCors(
            builder.Configuration,
            new CredentialedCorsOptions
            {
                PolicyName = KinkConsentManagerDocumentationOptions.Branding.CorsPrivatePolicyName ?? "AllowFrontendApp"
            });
        builder.Services.AddApiSecurityHeaders(
            builder.Configuration,
            options => options.SensitiveNoStoreRoutePrefixes.Add(KcmApiRoutes.SharedChecklistRoutePrefix));

        // Cross-cutting: Serilog, Mapperly Adapter (Apache-2.0), validação de grafo DI (Core.SDK)
        builder.Services.AddSerilogAppLogger();
        builder.Services.AddKinkConsentManagerMapper();
        builder.Services.ValidateNoCircularDependencies();
    }

    /// <summary>
    /// Lê os limites de rate limiting de <c>PerformanceTuning:RateLimiting</c>, com fallback para 100 requisições por 60 segundos quando ausentes ou inválidos.
    /// </summary>
    private static ApiPerformanceOptions BuildApiPerformanceOptions(ConfigurationManager configuration)
    {
        var rateLimitSection = configuration.GetSection("PerformanceTuning:RateLimiting");
        var permitLimit = rateLimitSection.GetValue("PermitLimit", 100);
        var windowSeconds = rateLimitSection.GetValue("WindowSeconds", 60);

        return new ApiPerformanceOptions
        {
            PermitLimit = permitLimit > 0 ? permitLimit : 100,
            Window = TimeSpan.FromSeconds(windowSeconds > 0 ? windowSeconds : 60)
        };
    }
}
