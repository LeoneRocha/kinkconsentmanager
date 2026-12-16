using KinkConsentManager.Core.Domain.DTOs.Account;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;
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
    /// Remove o vínculo do provedor e revoga as demais sessões (preservando a sessão do <paramref name="currentRefreshToken"/>).
    /// Se a conta não tem senha e ficaria sem forma de login: sem <paramref name="accountDeletion"/> responde 422; com ela,
    /// exclui a conta (D-09).
    /// </summary>
    Task<ServiceResponse<UserKinkDto>> UnlinkAsync(
        long userKinkId,
        ExternalIdentityProvider provider,
        string? currentRefreshToken,
        AccountDeletionConfirmationDto? accountDeletion = null,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Remove todos os vínculos externos da conta (mesma regra de última forma de login do <see cref="UnlinkAsync"/>).
    /// </summary>
    Task<ServiceResponse<UserKinkDto>> UnlinkAllAsync(
        long userKinkId,
        string? currentRefreshToken,
        AccountDeletionConfirmationDto? accountDeletion = null,
        CancellationToken cancellationToken = default);

    /// <summary>Altera o login da conta autenticada.</summary>
    Task<ServiceResponse<UserKinkDto>> ChangeLoginAsync(
        long userKinkId,
        ChangeLoginRequestDto request,
        CancellationToken cancellationToken = default);
}
