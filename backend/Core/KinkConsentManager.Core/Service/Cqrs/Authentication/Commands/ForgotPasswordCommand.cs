using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;

namespace KinkConsentManager.Core.Service.Cqrs.Authentication.Commands;

/// <summary>
/// Comando CQRS para solicitação de recuperação de senha por senha temporária.
/// </summary>
/// <param name="Request">Dados de entrada da operação.</param>
public sealed record ForgotPasswordCommand(ForgotPasswordRequestDto Request) : ICommand<bool>;

/// <summary>
/// Handler responsável por executar <see cref="ForgotPasswordCommand"/> via <see cref="IAuthenticationService"/>.
/// </summary>
public sealed class ForgotPasswordCommandHandler : ICommandHandler<ForgotPasswordCommand, bool>
{
    private readonly IAuthenticationService _authenticationService;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="ForgotPasswordCommandHandler"/>.
    /// </summary>
    /// <param name="authenticationService">Serviço de autenticação de usuários.</param>
    public ForgotPasswordCommandHandler(IAuthenticationService authenticationService)
    {
        _authenticationService = authenticationService ?? throw new ArgumentNullException(nameof(authenticationService));
    }

    /// <inheritdoc />
    public Task<ServiceResponse<bool>> HandleAsync(
        ForgotPasswordCommand command,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(command);
        return _authenticationService.ForgotPasswordAsync(command.Request, cancellationToken);
    }
}