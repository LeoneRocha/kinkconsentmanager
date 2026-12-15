using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Models.Checklists;
using SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;

namespace KinkConsentManager.Core.Service.Cqrs.Checklists.Commands;

/// <summary>
/// Comando CQRS para iniciar uma nova sessão de checklist (current vazio),
/// respeitando o limite do plano (create vs replace decididos no service).
/// </summary>
/// <param name="UserKinkId">Identificador do usuário autenticado.</param>
/// <param name="Request">Opções de start-new (schema/idioma opcionais).</param>
/// <param name="AnswersFormat">Formato de <c>answersJson</c> pedido na resposta (cabeçalho <c>X-KCM-Answers-Format</c>).</param>
public sealed record StartNewUserKinkChecklistCommand(
    long UserKinkId,
    StartNewUserKinkChecklistRequestDto Request,
    ChecklistAnswersFormat AnswersFormat = ChecklistAnswersFormat.Legacy)
    : ICommand<UserKinkChecklistDto>;

/// <summary>
/// Handler responsável por executar <see cref="StartNewUserKinkChecklistCommand"/> via <see cref="IUserKinkChecklistService"/>.
/// </summary>
public sealed class StartNewUserKinkChecklistCommandHandler
    : ICommandHandler<StartNewUserKinkChecklistCommand, UserKinkChecklistDto>
{
    private readonly IUserKinkChecklistService _checklistService;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="StartNewUserKinkChecklistCommandHandler"/>.
    /// </summary>
    /// <param name="checklistService">Serviço de aplicação do checklist on-line.</param>
    public StartNewUserKinkChecklistCommandHandler(IUserKinkChecklistService checklistService)
    {
        _checklistService = checklistService ?? throw new ArgumentNullException(nameof(checklistService));
    }

    /// <inheritdoc />
    public Task<ServiceResponse<UserKinkChecklistDto>> HandleAsync(
        StartNewUserKinkChecklistCommand command,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(command);
        return _checklistService.StartNewAsync(command.UserKinkId, command.Request, cancellationToken, command.AnswersFormat);
    }
}
