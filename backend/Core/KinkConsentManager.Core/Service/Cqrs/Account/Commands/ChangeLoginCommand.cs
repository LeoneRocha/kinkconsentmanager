using KinkConsentManager.Core.Domain.DTOs.Account;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;

namespace KinkConsentManager.Core.Service.Cqrs.Account.Commands;

/// <summary>
/// Comando CQRS para alterar o login da conta autenticada.
/// </summary>
/// <param name="UserKinkId">Identificador do usuário autenticado.</param>
/// <param name="Request">Novo login.</param>
public sealed record ChangeLoginCommand(long UserKinkId, ChangeLoginRequestDto Request) : ICommand<UserKinkDto>;

/// <summary>
/// Handler responsável por executar <see cref="ChangeLoginCommand"/> via <see cref="IExternalLoginAccountService"/>.
/// </summary>
public sealed class ChangeLoginCommandHandler : ICommandHandler<ChangeLoginCommand, UserKinkDto>
{
    private readonly IExternalLoginAccountService _service;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="ChangeLoginCommandHandler"/>.
    /// </summary>
    public ChangeLoginCommandHandler(IExternalLoginAccountService service)
    {
        _service = service ?? throw new ArgumentNullException(nameof(service));
    }

    /// <inheritdoc />
    public Task<ServiceResponse<UserKinkDto>> HandleAsync(
        ChangeLoginCommand command,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(command);
        return _service.ChangeLoginAsync(command.UserKinkId, command.Request, cancellationToken);
    }
}
