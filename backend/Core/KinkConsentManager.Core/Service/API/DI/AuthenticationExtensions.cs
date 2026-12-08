using KinkConsentManager.Core.Domain.Options;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using SmartCoreHub.Core.SDK.Infrastructure.Security.ExternalIdentity;
using SmartCoreHub.Core.SDK.Service.API.DI.Security.Extensions;

namespace KinkConsentManager.Core.Service.API.DI;

/// <summary>
/// Registro e validação dos esquemas de autenticação JWT Bearer (HS512) e provedores OIDC externos via <c>SmartCoreHub.Core.SDK</c>.
/// </summary>
public static class AuthenticationExtensions
{
    private const string BearerPolicyName = "Bearer";

    /// <summary>
    /// Configura <c>TokenConfigurations</c>, valida a chave mínima de 64 bytes para assinatura HS512,
    /// registra o esquema JWT Bearer, a política <c>Bearer</c> e o esquema OpenID Connect <c>Microsoft</c> (Zero-PII) via SDK.
    /// </summary>
    public static IServiceCollection AddJwtAuthentication(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(services);
        ArgumentNullException.ThrowIfNull(configuration);

        return services.AddSmartCoreHubJwtAuthentication(
            configuration,
            bearerPolicyName: BearerPolicyName,
            minimumSecretBytes: 64,
            resolveMicrosoftRemoteFailureRedirectUrl: httpContext =>
            {
                var urlOptions = httpContext.RequestServices
                    .GetService<IOptions<ApplicationUrlsOptions>>()?.Value;
                var signinBaseUrl = ExternalAuthRedirectHelper.BuildSigninBaseUrl(
                    urlOptions?.FrontendPublicBaseUrl,
                    ApplicationUrlsOptions.LoginPath);
                return ExternalAuthRedirectHelper.BuildErrorRedirectUrl(signinBaseUrl, "failed");
            });
    }
}
