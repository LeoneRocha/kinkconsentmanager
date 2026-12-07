using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Security.ExternalIdentity;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;

namespace KinkConsentManager.Core.Domain.Interfaces.Services;

/// <summary>
/// Contrato de autenticação por identidade externa (OIDC) sem e-mail: cria a conta no primeiro acesso.
/// </summary>
public interface IExternalAuthenticationService
{
    /// <summary>
    /// Valida o ID token do provedor e emite sessão para a conta vinculada (ou cria uma nova conta sem e-mail e sem senha).
    /// </summary>
    Task<ServiceResponse<ExternalLoginResponseDto>> LoginAsync(
        ExternalIdentityProvider provider,
        ExternalLoginRequestDto request,
        string? remoteIp = null,
        CancellationToken cancellationToken = default);
}
