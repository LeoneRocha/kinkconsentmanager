using KinkConsentManager.Core.Domain.DTOs.Account;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Service.API.Authentication.Cookies;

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
/// Handler responsável por executar <see cref="ChangePasswordCommand"/> via <see cref="IAccountService"/>
/// e revogar o cookie de refresh token quando a alteração é concluída.
/// </summary>
public sealed class ChangePasswordCommandHandler : ICommandHandler<ChangePasswordCommand, bool>
{
    private readonly IAccountService _accountService;
    private readonly IAuthCookieService _authCookieService;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="ChangePasswordCommandHandler"/>.
    /// </summary>
    public ChangePasswordCommandHandler(
        IAccountService accountService,
        IAuthCookieService authCookieService)
    {
        _accountService = accountService ?? throw new ArgumentNullException(nameof(accountService));
        _authCookieService = authCookieService ?? throw new ArgumentNullException(nameof(authCookieService));
    }

    /// <inheritdoc />
    public async Task<ServiceResponse<bool>> HandleAsync(
        ChangePasswordCommand command,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(command);
        var response = await _accountService.ChangePasswordAsync(command.UserKinkId, command.Request, cancellationToken);
        _authCookieService.ClearRefreshTokenCookieOnSuccess(response);
        return response;
    }
}
