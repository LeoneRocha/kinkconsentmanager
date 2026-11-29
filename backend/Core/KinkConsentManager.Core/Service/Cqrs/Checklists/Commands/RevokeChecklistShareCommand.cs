using KinkConsentManager.Core.Domain.Interfaces.Services;
using SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;

namespace KinkConsentManager.Core.Service.Cqrs.Checklists.Commands;

/// <summary>
/// Comando CQRS para revogar o compartilhamento público do checklist do usuário autenticado.
/// </summary>
/// <param name="UserKinkId">Identificador do usuário autenticado.</param>
public sealed record RevokeChecklistShareCommand(long UserKinkId) : ICommand<bool>;

/// <summary>
/// Handler responsável por executar <see cref="RevokeChecklistShareCommand"/>.
/// </summary>
public sealed class RevokeChecklistShareCommandHandler
    : ICommandHandler<RevokeChecklistShareCommand, bool>
{
    private readonly IUserKinkChecklistService _checklistService;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="RevokeChecklistShareCommandHandler"/>.
    /// </summary>
    public RevokeChecklistShareCommandHandler(IUserKinkChecklistService checklistService)
    {
        _checklistService = checklistService ?? throw new ArgumentNullException(nameof(checklistService));
    }

    /// <inheritdoc />
    public Task<ServiceResponse<bool>> HandleAsync(
        RevokeChecklistShareCommand command,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(command);
        return _checklistService.RevokeShareTokenAsync(command.UserKinkId, cancellationToken);
    }
}
