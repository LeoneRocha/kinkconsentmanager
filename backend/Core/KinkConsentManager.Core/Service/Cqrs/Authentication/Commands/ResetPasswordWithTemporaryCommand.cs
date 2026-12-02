using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;

namespace KinkConsentManager.Core.Service.Cqrs.Authentication.Commands;

/// <summary>
/// Comando CQRS para troca de senha usando a senha temporária enviada por e-mail.
/// </summary>
/// <param name="Request">Dados de entrada da operação.</param>
public sealed record ResetPasswordWithTemporaryCommand(ResetPasswordWithTemporaryRequestDto Request) : ICommand<bool>;

/// <summary>
/// Handler responsável por executar <see cref="ResetPasswordWithTemporaryCommand"/> via <see cref="IAuthenticationService"/>.
/// </summary>
public sealed class ResetPasswordWithTemporaryCommandHandler : ICommandHandler<ResetPasswordWithTemporaryCommand, bool>
{
    private readonly IAuthenticationService _authenticationService;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="ResetPasswordWithTemporaryCommandHandler"/>.
    /// </summary>
    /// <param name="authenticationService">Serviço de autenticação de usuários.</param>
    public ResetPasswordWithTemporaryCommandHandler(IAuthenticationService authenticationService)
    {
        _authenticationService = authenticationService ?? throw new ArgumentNullException(nameof(authenticationService));
    }

    /// <inheritdoc />
    public Task<ServiceResponse<bool>> HandleAsync(
        ResetPasswordWithTemporaryCommand command,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(command);
        return _authenticationService.ResetPasswordWithTemporaryAsync(command.Request, cancellationToken);
    }
}