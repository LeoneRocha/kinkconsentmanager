using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Models.Checklists;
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
    /// <param name="userKinkId">Identificador do usuário autenticado.</param>
    /// <param name="cancellationToken">Token para cancelar a operação assíncrona.</param>
    /// <param name="answersFormat">Formato do <c>AnswersJson</c> devolvido (v1 por padrão, v2 quando pedido pelo cliente).</param>
    Task<ServiceResponse<UserKinkChecklistDto>> GetCurrentAsync(
        long userKinkId,
        CancellationToken cancellationToken = default,
        ChecklistAnswersFormat answersFormat = ChecklistAnswersFormat.Legacy);

    /// <summary>
    /// Cria ou atualiza o checklist <c>current</c> do usuário autenticado, avaliando completude no servidor.
    /// </summary>
    /// <param name="userKinkId">Identificador do usuário autenticado.</param>
    /// <param name="request">Dados do checklist; <c>ExpectedVersion</c> habilita a detecção de conflito.</param>
    /// <param name="cancellationToken">Token para cancelar a operação assíncrona.</param>
    /// <param name="answersFormat">Formato do <c>AnswersJson</c> devolvido (v1 por padrão, v2 quando pedido pelo cliente).</param>
    Task<ServiceResponse<UserKinkChecklistDto>> UpsertCurrentAsync(
        long userKinkId,
        UpsertUserKinkChecklistRequestDto request,
        CancellationToken cancellationToken = default,
        ChecklistAnswersFormat answersFormat = ChecklistAnswersFormat.Legacy);

    /// <summary>
    /// Inicia uma nova sessão de checklist vazia como <c>current</c>, respeitando o limite do plano.
    /// </summary>
    /// <param name="userKinkId">Identificador do usuário autenticado.</param>
    /// <param name="request">Schema e idioma opcionais; a política create/replace é interna.</param>
    /// <param name="cancellationToken">Token para cancelar a operação assíncrona.</param>
    /// <param name="answersFormat">Formato do <c>AnswersJson</c> devolvido (v1 por padrão, v2 quando pedido pelo cliente).</param>
    Task<ServiceResponse<UserKinkChecklistDto>> StartNewAsync(
        long userKinkId,
        StartNewUserKinkChecklistRequestDto request,
        CancellationToken cancellationToken = default,
        ChecklistAnswersFormat answersFormat = ChecklistAnswersFormat.Legacy);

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
    /// <param name="shareToken">Token público opaco do compartilhamento.</param>
    /// <param name="cancellationToken">Token para cancelar a operação assíncrona.</param>
    /// <param name="answersFormat">Formato do <c>AnswersJson</c> devolvido (v1 por padrão, v2 quando pedido pelo cliente).</param>
    Task<ServiceResponse<SharedChecklistPublicDto>> GetSharedByTokenAsync(
        Guid shareToken,
        CancellationToken cancellationToken = default,
        ChecklistAnswersFormat answersFormat = ChecklistAnswersFormat.Legacy);
}
