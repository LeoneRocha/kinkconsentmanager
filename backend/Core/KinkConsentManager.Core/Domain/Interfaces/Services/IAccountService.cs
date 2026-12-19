using KinkConsentManager.Core.Domain.DTOs.Account;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;

namespace KinkConsentManager.Core.Domain.Interfaces.Services;

/// <summary>
/// Contrato de aplicação para operações autenticadas de segurança e eliminação da conta (LGPD).
/// </summary>
public interface IAccountService
{
    /// <summary>
    /// Altera a senha do usuário autenticado, limpa eventual senha temporária e revoga todos os refresh tokens ativos.
    /// </summary>
    Task<ServiceResponse<bool>> ChangePasswordAsync(
        long userKinkId,
        ChangePasswordRequestDto request,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Executa a exclusão física definitiva da conta do usuário autenticado e de seus dados (LGPD), mantendo apenas
    /// o registro do aceite dos Termos (data, versão, IP e login) como prova.
    /// </summary>
    Task<ServiceResponse<bool>> DeleteAccountAsync(
        long userKinkId,
        DeleteAccountRequestDto request,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Registra o aceite explícito e versionado dos Termos de Uso pelo usuário autenticado (sem snapshots de login/e-mail).
    /// </summary>
    Task<ServiceResponse<UserKinkDto>> AcceptTermsAsync(
        long userKinkId,
        AcceptTermsRequestDto request,
        string? remoteIp = null,
        CancellationToken cancellationToken = default);
}
