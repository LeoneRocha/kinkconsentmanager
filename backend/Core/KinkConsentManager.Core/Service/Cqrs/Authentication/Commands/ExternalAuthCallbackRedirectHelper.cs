using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Options;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;
using SmartCoreHub.Core.SDK.Infrastructure.Security.ExternalIdentity;

namespace KinkConsentManager.Core.Service.Cqrs.Authentication.Commands;

/// <summary>
/// Helpers compartilhados pelos handlers de callback/conclusão de autenticação externa para construir URLs de redirecionamento.
/// </summary>
internal static class ExternalAuthCallbackRedirectHelper
{
    internal static string BuildSigninBaseUrl(ApplicationUrlsOptions urlOptions) =>
        ExternalAuthRedirectHelper.BuildSigninBaseUrl(urlOptions.FrontendPublicBaseUrl, ApplicationUrlsOptions.LoginPath);

    internal static ServiceResponse<string> BuildOutcomeResponse(
        string signinBaseUrl,
        IExternalRedirectCodeStore<ExternalLoginResponseDto> redirectCodeStore,
        ServiceResponse<ExternalLoginResponseDto> authResponse)
    {
        if (authResponse.Success && authResponse.Data is not null)
        {
            var code = redirectCodeStore.Store(authResponse.Data);
            return ServiceResponse<string>.Ok(
                ExternalAuthRedirectHelper.BuildSuccessRedirectUrl(signinBaseUrl, code));
        }

        var errorCode = ExternalAuthRedirectHelper.MapStatusCodeToErrorCode(authResponse.StatusCode);
        return ServiceResponse<string>.Ok(
            ExternalAuthRedirectHelper.BuildErrorRedirectUrl(signinBaseUrl, errorCode));
    }
}
