using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Options;
using KinkConsentManager.Core.Infrastructure.Jobs;
using KinkConsentManager.Core.Infrastructure.Terms;
using KinkConsentManager.Core.Service.Security;
using KinkConsentManager.Core.Service.Services;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;
using SmartCoreHub.Core.SDK.Infrastructure.Jobs;
using SmartCoreHub.Core.SDK.Infrastructure.Security;
using SmartCoreHub.Core.SDK.Infrastructure.Security.ExternalIdentity;
using SmartCoreHub.Core.SDK.Service.API.Authentication.Cookies;
using SmartCoreHub.Core.SDK.Service.API.DI.Security.Extensions;
using SmartCoreHub.Core.SDK.Service.Security;

namespace KinkConsentManager.Core.Service.API.DI;

/// <summary>
/// Categoria 6 — Autenticação JWT/cookies, Termos de Uso, limpeza de refresh tokens, conta e identidade externa (Google/Microsoft).
/// </summary>
public static class AuthAndAccountExtensions
{
    /// <summary>
    /// Registra autenticação JWT e cookies de refresh token, validação e catálogo dos Termos de Uso/Privacidade,
    /// job periódico de limpeza de refresh tokens, serviços de autenticação/conta e login social (OIDC).
    /// </summary>
    /// <param name="services">Coleção de serviços.</param>
    /// <param name="configuration">Configuração da aplicação.</param>
    /// <returns>A própria coleção <paramref name="services"/>.</returns>
    public static IServiceCollection AddKcmAuthAndAccount(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(services);
        ArgumentNullException.ThrowIfNull(configuration);

        // Cookies de refresh token (seção AuthCookie) e autenticação JWT Bearer
        services.AddSmartCoreHubAuthCookies<KcmAuthCookieOptions>(configuration);
        services.AddJwtAuthentication(configuration);
        services.AddScoped<ISecurityTokenAdapterFactory, SecurityTokenAdapterFactory>();
        services.AddScoped<IJwtAccessTokenService, JwtAccessTokenService>();
        services.AddScoped<IJwtTokenService, JwtTokenService>();

        // Termos de Uso e Política de Privacidade (versionamento validado na subida)
        services.AddSingleton<IValidateOptions<TermsOfUseOptions>, TermsOfUseOptionsValidator>();
        services.AddOptions<TermsOfUseOptions>()
            .Bind(configuration.GetSection(TermsOfUseOptions.SectionName))
            .ValidateOnStart();
        services.AddSingleton<ILegalDocumentCatalog, LegalDocumentCatalog>();
        services.AddScoped<ITermsDocumentService, TermsDocumentService>();
        services.AddHostedService<TermsStartupCheck>();

        // Limpeza de refresh tokens (gatilho anti-stampede + ciclo periódico opcional via SDK)
        services.AddScoped<IRefreshTokenCleanupService, RefreshTokenCleanupService>();
        services.AddSingleton<IRefreshTokenCleanupScheduler, RefreshTokenCleanupScheduler>();
        services.AddThrottledBackgroundJob<RefreshTokenCleanupJob, RefreshTokenCleanupOptions>(
            configuration,
            RefreshTokenCleanupOptions.SectionName);

        // Serviços de autenticação (cadastro, login dual, recuperação de senha) e conta (senha, LGPD delete)
        services.AddAccountNotifications(configuration);
        services.AddScoped<AuthenticationPersistenceDependencies>();
        services.AddScoped<AuthenticationSecurityDependencies>();
        services.AddScoped<AuthenticationValidationDependencies>();
        services.AddScoped<IAuthenticationService, AuthenticationService>();
        services.AddScoped<AccountTermsDependencies>();
        services.AddScoped<AccountPersistenceDependencies>();
        services.AddScoped<AccountValidationDependencies>();
        services.AddScoped<AccountExternalIdentityDependencies>();
        services.AddScoped<IAccountService, AccountService>();

        // Identidade externa (OIDC genérico via SDK; Google/Microsoft habilitados somente via configuração)
        services.Configure<ExternalLinkingOptions>(
            configuration.GetSection(ExternalLinkingOptions.SectionName));
        services.AddSmartCoreHubExternalIdentity(configuration)
            .AddGoogle()
            .AddMicrosoft();
        services.PostConfigure<ExternalIdentityOptions>(options =>
        {
            var msConfig = configuration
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
        services.AddScoped<IUserSessionIssuer, UserSessionIssuer>();
        services.AddSingleton<IExternalRedirectCodeStore<ExternalLoginResponseDto>, InMemoryExternalRedirectCodeStore<ExternalLoginResponseDto>>();
        services.AddScoped<ExternalAuthenticationPersistenceDependencies>();
        services.AddScoped<ExternalAuthenticationSecurityDependencies>();
        services.AddScoped<ExternalAuthenticationValidationDependencies>();
        services.AddScoped<ExternalAuthenticationDependencies>();
        services.AddScoped<IExternalAuthenticationService, ExternalAuthenticationService>();
        services.AddScoped<IExternalLoginAccountService, ExternalLoginAccountService>();

        return services;
    }
}
