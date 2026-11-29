using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;

namespace KinkConsentManager.Core.Service.Cqrs.Checklists.Commands;

/// <summary>
/// Comando CQRS para habilitar, obter ou regenerar o token de compartilhamento do checklist.
/// </summary>
/// <param name="UserKinkId">Identificador do usuário autenticado.</param>
/// <param name="Request">Opções de geração/regeneração.</param>
public sealed record GenerateChecklistShareCommand(
    long UserKinkId,
    GenerateChecklistShareRequestDto Request) : ICommand<ChecklistShareDto>;

/// <summary>
/// Handler responsável por executar <see cref="GenerateChecklistShareCommand"/>.
/// </summary>
public sealed class GenerateChecklistShareCommandHandler
    : ICommandHandler<GenerateChecklistShareCommand, ChecklistShareDto>
{
    private readonly IUserKinkChecklistService _checklistService;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="GenerateChecklistShareCommandHandler"/>.
    /// </summary>
    public GenerateChecklistShareCommandHandler(IUserKinkChecklistService checklistService)
    {
        _checklistService = checklistService ?? throw new ArgumentNullException(nameof(checklistService));
    }

    /// <inheritdoc />
    public Task<ServiceResponse<ChecklistShareDto>> HandleAsync(
        GenerateChecklistShareCommand command,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(command);
        return _checklistService.GenerateShareTokenAsync(command.UserKinkId, command.Request, cancellationToken);
    }
}
