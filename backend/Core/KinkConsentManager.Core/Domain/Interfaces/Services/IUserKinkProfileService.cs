using KinkConsentManager.Core.Domain.DTOs.Profiles;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;

namespace KinkConsentManager.Core.Domain.Interfaces.Services;

/// <summary>
/// Contrato de aplicação para leitura e upsert do perfil do usuário autenticado.
/// </summary>
public interface IUserKinkProfileService
{
    /// <summary>
    /// Obtém o perfil do usuário; retorna 404 quando ainda não existe.
    /// </summary>
    Task<ServiceResponse<UserKinkProfileDto>> GetAsync(
        long userKinkId,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Cria ou atualiza o perfil do usuário autenticado.
    /// </summary>
    Task<ServiceResponse<UserKinkProfileDto>> UpsertAsync(
        long userKinkId,
        UpsertUserKinkProfileRequestDto request,
        CancellationToken cancellationToken = default);
}
