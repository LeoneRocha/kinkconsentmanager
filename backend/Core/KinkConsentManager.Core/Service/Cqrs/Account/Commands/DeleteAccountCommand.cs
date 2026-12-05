using KinkConsentManager.Core.Domain.DTOs.Account;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;

namespace KinkConsentManager.Core.Service.Cqrs.Account.Commands;

/// <summary>
/// Comando CQRS para exclusão definitiva da conta do usuário autenticado (LGPD).
/// </summary>
/// <param name="UserKinkId">Identificador do usuário autenticado.</param>
/// <param name="Request">Payload com senha atual e confirmação literal <c>DELETE</c>.</param>
public sealed record DeleteAccountCommand(
    long UserKinkId,
    DeleteAccountRequestDto Request) : ICommand<bool>;

/// <summary>
/// Handler responsável por executar <see cref="DeleteAccountCommand"/> via <see cref="IAccountService"/>.
/// </summary>
public sealed class DeleteAccountCommandHandler : ICommandHandler<DeleteAccountCommand, bool>
{
    private readonly IAccountService _accountService;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="DeleteAccountCommandHandler"/>.
    /// </summary>
    public DeleteAccountCommandHandler(IAccountService accountService)
    {
        _accountService = accountService ?? throw new ArgumentNullException(nameof(accountService));
    }

    /// <inheritdoc />
    public Task<ServiceResponse<bool>> HandleAsync(
        DeleteAccountCommand command,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(command);
        return _accountService.DeleteAccountAsync(command.UserKinkId, command.Request, cancellationToken);
    }
}
