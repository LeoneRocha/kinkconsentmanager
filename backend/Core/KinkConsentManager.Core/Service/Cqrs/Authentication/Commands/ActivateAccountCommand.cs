using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;

namespace KinkConsentManager.Core.Service.Cqrs.Authentication.Commands;

/// <summary>
/// Comando CQRS para ativação de conta a partir do token recebido por e-mail.
/// </summary>
/// <param name="Request">Dados de entrada da operação.</param>
public sealed record ActivateAccountCommand(ActivateAccountRequestDto Request) : ICommand<bool>;

/// <summary>
/// Handler responsável por executar <see cref="ActivateAccountCommand"/> via <see cref="IAuthenticationService"/>.
/// </summary>
public sealed class ActivateAccountCommandHandler : ICommandHandler<ActivateAccountCommand, bool>
{
    private readonly IAuthenticationService _authenticationService;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="ActivateAccountCommandHandler"/>.
    /// </summary>
    /// <param name="authenticationService">Serviço de autenticação de usuários.</param>
    public ActivateAccountCommandHandler(IAuthenticationService authenticationService)
    {
        _authenticationService = authenticationService ?? throw new ArgumentNullException(nameof(authenticationService));
    }

    /// <inheritdoc />
    public Task<ServiceResponse<bool>> HandleAsync(
        ActivateAccountCommand command,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(command);
        return _authenticationService.ActivateAccountAsync(command.Request, cancellationToken);
    }
}