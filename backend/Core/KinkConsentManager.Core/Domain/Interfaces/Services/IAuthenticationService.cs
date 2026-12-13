using KinkConsentManager.Core.Domain.DTOs.Authentication;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;

namespace KinkConsentManager.Core.Domain.Interfaces.Services;

/// <summary>
/// Contrato do serviço de autenticação, cadastro, renovação JWT e encerramento de sessão.
/// </summary>
public interface IAuthenticationService
{
    /// <summary>Cadastra um novo usuário com validação de unicidade, aceite dos Termos de Uso e hash BCrypt.</summary>
    Task<ServiceResponse<UserKinkDto>> RegisterAsync(
        RegisterUserKinkRequestDto request,
        string? remoteIp = null,
        CancellationToken cancellationToken = default);

    /// <summary>Autentica por login ou e-mail e emite AccessToken HS512 e RefreshToken.</summary>
    Task<ServiceResponse<LoginResponseDto>> LoginAsync(
        LoginDto request,
        string? remoteIp = null,
        CancellationToken cancellationToken = default);

    /// <summary>Renova a sessão aplicando Refresh Token Rotation e Reuse Detection.</summary>
    Task<ServiceResponse<LoginResponseDto>> RefreshTokenAsync(
        RefreshTokenDto request,
        string? remoteIp = null,
        CancellationToken cancellationToken = default);

    /// <summary>Revoga o refresh token atual ou todas as sessões ativas do usuário autenticado.</summary>
    Task<ServiceResponse<bool>> LogoutAsync(
        long userKinkId,
        LogoutRequestDto request,
        CancellationToken cancellationToken = default);

    /// <summary>Ativa a conta a partir do token recebido por e-mail (hash SHA-256 e expiração são verificados).</summary>
    Task<ServiceResponse<bool>> ActivateAccountAsync(
        ActivateAccountRequestDto request,
        CancellationToken cancellationToken = default);

    /// <summary>Reenvia o link de ativação; a resposta é sempre genérica (anti-enumeração).</summary>
    Task<ServiceResponse<bool>> ResendActivationAsync(
        ResendActivationRequestDto request,
        CancellationToken cancellationToken = default);

    /// <summary>Gera e envia senha temporária para contas ativas; a resposta é sempre genérica (anti-enumeração).</summary>
    Task<ServiceResponse<bool>> ForgotPasswordAsync(
        ForgotPasswordRequestDto request,
        CancellationToken cancellationToken = default);

    /// <summary>Troca a senha definitiva usando a senha temporária e revoga todos os refresh tokens.</summary>
    Task<ServiceResponse<bool>> ResetPasswordWithTemporaryAsync(
        ResetPasswordWithTemporaryRequestDto request,
        string? remoteIp = null,
        CancellationToken cancellationToken = default);

    /// <summary>Obtém os dados cadastrais do usuário autenticado.</summary>
    Task<ServiceResponse<UserKinkDto>> GetCurrentUserAsync(
        long userKinkId,
        CancellationToken cancellationToken = default);
}
