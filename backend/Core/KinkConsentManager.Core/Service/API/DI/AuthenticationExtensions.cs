using System.Security.Claims;
using System.Text;
using KinkConsentManager.Core.Domain.Options;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authentication.OpenIdConnect;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using SmartCoreHub.Core.SDK.Infrastructure.Security.ExternalIdentity;
using SmartCoreHub.Core.SDK.Service.API.DI.Security.Extensions;

namespace KinkConsentManager.Core.Service.API.DI;

/// <summary>
/// Registro e validação dos esquemas de autenticação JWT Bearer (HS512) e provedores OIDC externos no container de DI.
/// </summary>
public static class AuthenticationExtensions
{
    private const string BearerPolicyName = "Bearer";

    /// <summary>
    /// Configura <c>TokenConfigurations</c>, valida a chave mínima de 64 bytes para assinatura HS512,
    /// registra o esquema <see cref="JwtBearerDefaults.AuthenticationScheme"/>, a política <c>Bearer</c>
    /// e, quando configurado em <c>Authentication:Microsoft</c>, o esquema OpenID Connect <c>Microsoft</c> (Zero-PII).
    /// </summary>
    /// <param name="services">Coleção de serviços da aplicação.</param>
    /// <param name="configuration">Configuração da aplicação contendo <c>TokenConfigurations</c> e <c>Authentication:Microsoft</c>.</param>
    /// <returns>A mesma coleção de serviços para encadeamento.</returns>
    /// <exception cref="InvalidOperationException">
    /// Lançada quando <c>TokenConfigurations:Secret</c> está ausente, vazio ou possui menos de 64 bytes (512 bits).
    /// </exception>
    public static IServiceCollection AddJwtAuthentication(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(services);
        ArgumentNullException.ThrowIfNull(configuration);

        var tokenConfigurations = services.AddTokenConfiguration(configuration);

        // Falha cedo no startup se TokenConfigurations:Secret estiver vazio (evita IDX10703).
        TokenConfigurationServiceCollectionExtensions.EnsureSigningSecret(tokenConfigurations);

        if (Encoding.UTF8.GetByteCount(tokenConfigurations.Secret) < 64)
        {
            throw new InvalidOperationException(
                "TokenConfigurations:Secret must be at least 64 bytes (512 bits) for HS512 signing.");
        }

        var microsoftSection = configuration.GetSection(MicrosoftOidcAuthenticationOptions.SectionName);
        services.Configure<MicrosoftOidcAuthenticationOptions>(microsoftSection);
        var microsoftOptions = microsoftSection.Get<MicrosoftOidcAuthenticationOptions>() ?? new MicrosoftOidcAuthenticationOptions();

        var authBuilder = services.AddAuthentication(options =>
        {
            options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
            options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
        }).AddJwtBearer(options =>
        {
            options.TokenValidationParameters =
                TokenConfigurationServiceCollectionExtensions.CreateTokenValidationParameters(tokenConfigurations);
        });

        if (microsoftOptions.IsConfigured)
        {
            ConfigureMicrosoftOpenIdConnect(authBuilder, microsoftOptions);
        }

        services.AddAuthenticatedUserPolicy(BearerPolicyName, JwtBearerDefaults.AuthenticationScheme);
        return services;
    }

    [Obsolete(
        "Migrar para SmartCoreHub.Core.SDK.Service.API.DI.Security.Extensions (AddSmartCoreHubJwtAuthentication / AddSmartCoreHubMicrosoftOidc) ao publicar a próxima versão do SDK.",
        DiagnosticId = "KCMEXT003")]
    private static void ConfigureMicrosoftOpenIdConnect(
        Microsoft.AspNetCore.Authentication.AuthenticationBuilder authBuilder,
        MicrosoftOidcAuthenticationOptions microsoftOptions)
    {
        var callbackPath = string.IsNullOrWhiteSpace(microsoftOptions.CallbackPath)
            ? MicrosoftOidcAuthenticationOptions.DefaultCallbackPath
            : microsoftOptions.CallbackPath.Trim();

        authBuilder
            .AddCookie(MicrosoftOidcAuthenticationOptions.ExternalCookieScheme, cookieOptions =>
            {
                cookieOptions.Cookie.Name = ".kcm.ext.ms";
                cookieOptions.Cookie.HttpOnly = true;
                cookieOptions.Cookie.SecurePolicy = CookieSecurePolicy.Always;
                cookieOptions.Cookie.SameSite = SameSiteMode.Lax;
                cookieOptions.ExpireTimeSpan = TimeSpan.FromMinutes(5);
                cookieOptions.SlidingExpiration = false;
            })
            .AddOpenIdConnect(MicrosoftOidcAuthenticationOptions.SchemeName, options =>
            {
                options.SignInScheme = MicrosoftOidcAuthenticationOptions.ExternalCookieScheme;
                options.Authority = MicrosoftOidcDefaults.Authority;
                options.ClientId = microsoftOptions.ClientId.Trim();
                options.ClientSecret = microsoftOptions.ClientSecret.Trim();
                options.ResponseType = OpenIdConnectResponseType.Code;
                options.UsePkce = true;
                options.PushedAuthorizationBehavior = PushedAuthorizationBehavior.Disable;
                options.CallbackPath = callbackPath;
                options.GetClaimsFromUserInfoEndpoint = false;
                options.SaveTokens = false;
                options.MapInboundClaims = false;

                options.Scope.Clear();
                options.Scope.Add("openid");

                options.CorrelationCookie.HttpOnly = true;
                options.CorrelationCookie.SecurePolicy = CookieSecurePolicy.Always;
                options.CorrelationCookie.SameSite = SameSiteMode.None;
                options.NonceCookie.HttpOnly = true;
                options.NonceCookie.SecurePolicy = CookieSecurePolicy.Always;
                options.NonceCookie.SameSite = SameSiteMode.None;

                options.TokenValidationParameters.ValidateIssuer = true;
                options.TokenValidationParameters.IssuerValidator = MicrosoftOidcDefaults.ValidateCommonIssuer;

                options.Events = new OpenIdConnectEvents
                {
                    OnTokenValidated = context =>
                    {
                        var sub = context.Principal?.FindFirst("sub")?.Value
                            ?? context.Principal?.FindFirst(ClaimTypes.NameIdentifier)?.Value;

                        if (string.IsNullOrWhiteSpace(sub))
                        {
                            context.Fail("Microsoft ID token does not contain a valid 'sub' claim.");
                            return Task.CompletedTask;
                        }

                        // Zero-PII: preserva exclusivamente o identificador anônimo imutável (sub) no cookie temporário.
                        var minimalIdentity = new ClaimsIdentity(
                            [new Claim(ClaimTypes.NameIdentifier, sub), new Claim("sub", sub)],
                            MicrosoftOidcAuthenticationOptions.ExternalCookieScheme);
                        context.Principal = new ClaimsPrincipal(minimalIdentity);
                        return Task.CompletedTask;
                    },
                    OnRemoteFailure = context =>
                    {
                        var urlOptions = context.HttpContext.RequestServices
                            .GetService<IOptions<ApplicationUrlsOptions>>()?.Value;
                        var frontendBase = (urlOptions?.FrontendPublicBaseUrl ?? string.Empty).Trim().TrimEnd('/');
                        context.Response.Redirect($"{frontendBase}{ApplicationUrlsOptions.LoginPath}#ext_error=failed");
                        context.HandleResponse();
                        return Task.CompletedTask;
                    }
                };
            });
    }
}
