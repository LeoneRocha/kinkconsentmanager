using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;

namespace KinkConsentManager.Core.Service.Cqrs.Authentication.Commands;

/// <summary>
/// Comando CQRS para reenvio do link de ativação de conta.
/// </summary>
/// <param name="Request">Dados de entrada da operação.</param>
public sealed record ResendActivationCommand(ResendActivationRequestDto Request) : ICommand<bool>;

/// <summary>
/// Handler responsável por executar <see cref="ResendActivationCommand"/> via <see cref="IAuthenticationService"/>.
/// </summary>
public sealed class ResendActivationCommandHandler : ICommandHandler<ResendActivationCommand, bool>
{
    private readonly IAuthenticationService _authenticationService;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="ResendActivationCommandHandler"/>.
    /// </summary>
    /// <param name="authenticationService">Serviço de autenticação de usuários.</param>
    public ResendActivationCommandHandler(IAuthenticationService authenticationService)
    {
        _authenticationService = authenticationService ?? throw new ArgumentNullException(nameof(authenticationService));
    }

    /// <inheritdoc />
    public Task<ServiceResponse<bool>> HandleAsync(
        ResendActivationCommand command,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(command);
        return _authenticationService.ResendActivationAsync(command.Request, cancellationToken);
    }
}