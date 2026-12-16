using KinkConsentManager.Core.Domain.DTOs.Account;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Service.API.Authentication.Cookies;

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
/// Handler responsável por executar <see cref="DeleteAccountCommand"/> via <see cref="IAccountService"/>
/// e remover o cookie de refresh token quando a exclusão é concluída.
/// </summary>
public sealed class DeleteAccountCommandHandler : ICommandHandler<DeleteAccountCommand, bool>
{
    private readonly IAccountService _accountService;
    private readonly IAuthCookieService _authCookieService;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="DeleteAccountCommandHandler"/>.
    /// </summary>
    public DeleteAccountCommandHandler(
        IAccountService accountService,
        IAuthCookieService authCookieService)
    {
        _accountService = accountService ?? throw new ArgumentNullException(nameof(accountService));
        _authCookieService = authCookieService ?? throw new ArgumentNullException(nameof(authCookieService));
    }

    /// <inheritdoc />
    public async Task<ServiceResponse<bool>> HandleAsync(
        DeleteAccountCommand command,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(command);
        var response = await _accountService.DeleteAccountAsync(command.UserKinkId, command.Request, cancellationToken);
        _authCookieService.ClearRefreshTokenCookieOnSuccess(response);
        return response;
    }
}
