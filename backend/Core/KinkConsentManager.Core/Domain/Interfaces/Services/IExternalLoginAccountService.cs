using KinkConsentManager.Core.Domain.DTOs.Account;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Security.ExternalIdentity;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;

namespace KinkConsentManager.Core.Domain.Interfaces.Services;

/// <summary>
/// Contrato de gestão, pela conta autenticada, das identidades externas vinculadas e do login.
/// </summary>
public interface IExternalLoginAccountService
{
    /// <summary>Vincula a identidade externa (validada pelo ID token) à conta autenticada.</summary>
    Task<ServiceResponse<UserKinkDto>> LinkAsync(
        long userKinkId,
        ExternalIdentityProvider provider,
        LinkExternalLoginRequestDto request,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Remove o vínculo do provedor, desde que a conta mantenha outro meio de acesso, e revoga as demais sessões
    /// (preservando a sessão do <paramref name="currentRefreshToken"/>, quando informado).
    /// </summary>
    Task<ServiceResponse<UserKinkDto>> UnlinkAsync(
        long userKinkId,
        ExternalIdentityProvider provider,
        string? currentRefreshToken,
        CancellationToken cancellationToken = default);

    /// <summary>Altera o login da conta autenticada.</summary>
    Task<ServiceResponse<UserKinkDto>> ChangeLoginAsync(
        long userKinkId,
        ChangeLoginRequestDto request,
        CancellationToken cancellationToken = default);
}
