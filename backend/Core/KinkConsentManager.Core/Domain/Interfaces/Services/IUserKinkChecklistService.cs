using KinkConsentManager.Core.Domain.DTOs.Checklists;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;

namespace KinkConsentManager.Core.Domain.Interfaces.Services;

/// <summary>
/// Contrato de aplicação para leitura, upsert com concorrência otimista, start-new, exclusão e compartilhamento do checklist do usuário.
/// </summary>
public interface IUserKinkChecklistService
{
    /// <summary>
    /// Obtém o checklist <c>current</c> salvo on-line para o usuário autenticado.
    /// </summary>
    Task<ServiceResponse<UserKinkChecklistDto>> GetCurrentAsync(long userKinkId, CancellationToken cancellationToken = default);

    /// <summary>
    /// Cria ou atualiza o checklist <c>current</c> do usuário autenticado, avaliando completude no servidor.
    /// </summary>
    Task<ServiceResponse<UserKinkChecklistDto>> UpsertCurrentAsync(
        long userKinkId,
        UpsertUserKinkChecklistRequestDto request,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Inicia uma nova sessão de checklist vazia como <c>current</c>, respeitando o limite do plano.
    /// </summary>
    Task<ServiceResponse<UserKinkChecklistDto>> StartNewAsync(
        long userKinkId,
        StartNewUserKinkChecklistRequestDto request,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Exclui de forma idempotente o checklist <c>current</c> salvo on-line para o usuário autenticado.
    /// </summary>
    Task<ServiceResponse<bool>> DeleteCurrentAsync(long userKinkId, CancellationToken cancellationToken = default);

    /// <summary>
    /// Habilita, obtém ou regenera o token GUID de compartilhamento do checklist completo.
    /// </summary>
    Task<ServiceResponse<ChecklistShareDto>> GenerateShareTokenAsync(
        long userKinkId,
        GenerateChecklistShareRequestDto request,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Atualiza apenas rótulo e/ou expiração do link ativo (plano pago).
    /// </summary>
    Task<ServiceResponse<ChecklistShareDto>> UpdateShareMetadataAsync(
        long userKinkId,
        UpdateChecklistShareMetadataRequestDto request,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Revoga de forma idempotente o compartilhamento público do checklist do usuário.
    /// </summary>
    Task<ServiceResponse<bool>> RevokeShareTokenAsync(long userKinkId, CancellationToken cancellationToken = default);

    /// <summary>
    /// Obtém o payload Zero-PII do checklist compartilhado pelo token público.
    /// </summary>
    Task<ServiceResponse<SharedChecklistPublicDto>> GetSharedByTokenAsync(
        Guid shareToken,
        CancellationToken cancellationToken = default);
}
