using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;

namespace KinkConsentManager.Core.Domain.DTOs.Account;

/// <summary>Corpo opcional do desvínculo de identidade externa.</summary>
/// <param name="RefreshToken">Refresh token da sessão atual, preservado quando as demais sessões são revogadas.</param>
/// <param name="ExternalProvider">Provedor da reautenticação, exigido só quando o desvínculo apaga a conta (conta sem senha).</param>
/// <param name="ExternalIdToken">ID token recente do provedor (reautenticação); nunca persistido nem registrado em log.</param>
public sealed record UnlinkExternalLoginRequestDto(
    string? RefreshToken,
    ExternalIdentityProvider? ExternalProvider = null,
    string? ExternalIdToken = null)
{
    /// <inheritdoc />
    public override string ToString() =>
        $"UnlinkExternalLoginRequestDto {{ RefreshToken = ***, ExternalProvider = {ExternalProvider}, ExternalIdToken = *** }}";
}
