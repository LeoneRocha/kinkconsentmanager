using KinkConsentManager.Core.Domain.DTOs.Account;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;

namespace KinkConsentManager.Core.Service.Cqrs.Account.Commands;

/// <summary>
/// Comando CQRS para alteração de senha do usuário autenticado.
/// </summary>
/// <param name="UserKinkId">Identificador do usuário autenticado.</param>
/// <param name="Request">Payload com senha atual, nova senha e confirmação.</param>
public sealed record ChangePasswordCommand(
    long UserKinkId,
    ChangePasswordRequestDto Request) : ICommand<bool>;

/// <summary>
/// Handler responsável por executar <see cref="ChangePasswordCommand"/> via <see cref="IAccountService"/>.
/// </summary>
public sealed class ChangePasswordCommandHandler : ICommandHandler<ChangePasswordCommand, bool>
{
    private readonly IAccountService _accountService;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="ChangePasswordCommandHandler"/>.
    /// </summary>
    public ChangePasswordCommandHandler(IAccountService accountService)
    {
        _accountService = accountService ?? throw new ArgumentNullException(nameof(accountService));
    }

    /// <inheritdoc />
    public Task<ServiceResponse<bool>> HandleAsync(
        ChangePasswordCommand command,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(command);
        return _accountService.ChangePasswordAsync(command.UserKinkId, command.Request, cancellationToken);
    }
}
