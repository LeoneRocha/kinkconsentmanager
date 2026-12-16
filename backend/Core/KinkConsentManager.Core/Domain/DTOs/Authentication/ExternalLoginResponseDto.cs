using SmartCoreHub.Core.SDK.Service.API.Authentication.Cookies;

namespace KinkConsentManager.Core.Domain.DTOs.Authentication;

/// <summary>Resposta do login por identidade externa: sessão emitida + indicação de conta recém-criada.</summary>
/// <param name="AccessToken">JWT de acesso.</param>
/// <param name="RefreshToken">Refresh token bruto (somente o hash é persistido).</param>
/// <param name="ExpiresAtUtc">Expiração do access token (UTC).</param>
/// <param name="RefreshTokenExpiresAtUtc">Expiração do refresh token (UTC).</param>
/// <param name="User">Dados públicos do usuário.</param>
/// <param name="IsNewAccount">Indica que a conta foi criada neste login.</param>
/// <param name="TokenType">Tipo do token de acesso.</param>
public sealed record ExternalLoginResponseDto(
    string AccessToken,
    string RefreshToken,
    DateTime ExpiresAtUtc,
    DateTime RefreshTokenExpiresAtUtc,
    UserKinkDto User,
    bool IsNewAccount,
    string TokenType = "Bearer")
    : IRefreshTokenCarrier<ExternalLoginResponseDto>
{
    /// <inheritdoc />
    public ExternalLoginResponseDto WithoutRefreshToken() => this with { RefreshToken = string.Empty };
}
