using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Models.Checklists;
using SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;

namespace KinkConsentManager.Core.Service.Cqrs.Checklists.Queries;

/// <summary>
/// Query CQRS para recuperar o checklist compartilhado pelo token público GUID.
/// </summary>
/// <param name="ShareToken">Token GUID opaco de compartilhamento.</param>
/// <param name="AnswersFormat">Formato de <c>answersJson</c> pedido na resposta (cabeçalho <c>X-KCM-Answers-Format</c>).</param>
public sealed record GetSharedChecklistByTokenQuery(
    Guid ShareToken,
    ChecklistAnswersFormat AnswersFormat = ChecklistAnswersFormat.Legacy) : IQuery<SharedChecklistPublicDto>;

/// <summary>
/// Handler responsável por executar <see cref="GetSharedChecklistByTokenQuery"/>.
/// </summary>
public sealed class GetSharedChecklistByTokenQueryHandler
    : IQueryHandler<GetSharedChecklistByTokenQuery, SharedChecklistPublicDto>
{
    private readonly IUserKinkChecklistService _checklistService;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="GetSharedChecklistByTokenQueryHandler"/>.
    /// </summary>
    public GetSharedChecklistByTokenQueryHandler(IUserKinkChecklistService checklistService)
    {
        _checklistService = checklistService ?? throw new ArgumentNullException(nameof(checklistService));
    }

    /// <inheritdoc />
    public Task<ServiceResponse<SharedChecklistPublicDto>> HandleAsync(
        GetSharedChecklistByTokenQuery query,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(query);
        return _checklistService.GetSharedByTokenAsync(query.ShareToken, cancellationToken, query.AnswersFormat);
    }
}
