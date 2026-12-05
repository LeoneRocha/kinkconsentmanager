using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;

namespace KinkConsentManager.Core.Service.Cqrs.Checklists.Commands;

/// <summary>
/// Comando CQRS para atualizar Label e/ou ExpiresAtUtc do link ativo (plano pago).
/// </summary>
/// <param name="UserKinkId">Identificador do usuário autenticado.</param>
/// <param name="Request">Campos mutáveis de metadados.</param>
public sealed record UpdateChecklistShareMetadataCommand(
    long UserKinkId,
    UpdateChecklistShareMetadataRequestDto Request) : ICommand<ChecklistShareDto>;

/// <summary>
/// Handler responsável por executar <see cref="UpdateChecklistShareMetadataCommand"/>.
/// </summary>
public sealed class UpdateChecklistShareMetadataCommandHandler
    : ICommandHandler<UpdateChecklistShareMetadataCommand, ChecklistShareDto>
{
    private readonly IUserKinkChecklistService _checklistService;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="UpdateChecklistShareMetadataCommandHandler"/>.
    /// </summary>
    public UpdateChecklistShareMetadataCommandHandler(IUserKinkChecklistService checklistService)
    {
        _checklistService = checklistService ?? throw new ArgumentNullException(nameof(checklistService));
    }

    /// <inheritdoc />
    public Task<ServiceResponse<ChecklistShareDto>> HandleAsync(
        UpdateChecklistShareMetadataCommand command,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(command);
        return _checklistService.UpdateShareMetadataAsync(
            command.UserKinkId,
            command.Request,
            cancellationToken);
    }
}
