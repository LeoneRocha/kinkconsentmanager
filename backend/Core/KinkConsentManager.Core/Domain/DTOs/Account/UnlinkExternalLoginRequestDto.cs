namespace KinkConsentManager.Core.Domain.DTOs.Account;

/// <summary>Corpo opcional do desvínculo de identidade externa.</summary>
/// <param name="RefreshToken">Refresh token da sessão atual, preservado quando as demais sessões são revogadas.</param>
public sealed record UnlinkExternalLoginRequestDto(string? RefreshToken)
{
    /// <inheritdoc />
    public override string ToString() => "UnlinkExternalLoginRequestDto { RefreshToken = *** }";
}
