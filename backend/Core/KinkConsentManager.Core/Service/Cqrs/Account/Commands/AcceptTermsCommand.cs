using KinkConsentManager.Core.Domain.DTOs.Account;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;

namespace KinkConsentManager.Core.Service.Cqrs.Account.Commands;

/// <summary>
/// Comando CQRS para registrar o aceite explícito dos Termos de Uso pela conta autenticada.
/// </summary>
/// <param name="UserKinkId">Identificador do usuário autenticado.</param>
/// <param name="Request">Payload com confirmação e versão opcional dos termos.</param>
/// <param name="RemoteIp">IP de origem da requisição para registro auditável.</param>
public sealed record AcceptTermsCommand(
    long UserKinkId,
    AcceptTermsRequestDto Request,
    string? RemoteIp = null)
    : ICommand<UserKinkDto>;

/// <summary>
/// Handler responsável por executar <see cref="AcceptTermsCommand"/> via <see cref="IAccountService"/>.
/// </summary>
public sealed class AcceptTermsCommandHandler : ICommandHandler<AcceptTermsCommand, UserKinkDto>
{
    private readonly IAccountService _accountService;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="AcceptTermsCommandHandler"/>.
    /// </summary>
    /// <param name="accountService">Serviço de conta responsável pelo registro do aceite.</param>
    public AcceptTermsCommandHandler(IAccountService accountService)
    {
        _accountService = accountService ?? throw new ArgumentNullException(nameof(accountService));
    }

    /// <inheritdoc />
    public Task<ServiceResponse<UserKinkDto>> HandleAsync(
        AcceptTermsCommand command,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(command);
        return _accountService.AcceptTermsAsync(
            command.UserKinkId,
            command.Request,
            command.RemoteIp,
            cancellationToken);
    }
}
