using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Security.ExternalIdentity;
using SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;

namespace KinkConsentManager.Core.Service.Cqrs.Authentication.Commands;

/// <summary>
/// Comando CQRS para login por identidade externa (cria a conta sem e-mail no primeiro acesso).
/// </summary>
/// <param name="Provider">Provedor externo.</param>
/// <param name="Request">ID token emitido pelo provedor.</param>
/// <param name="RemoteIp">Endereço IP de origem do cliente, quando disponível.</param>
public sealed record ExternalLoginCommand(
    ExternalIdentityProvider Provider,
    ExternalLoginRequestDto Request,
    string? RemoteIp = null) : ICommand<ExternalLoginResponseDto>;

/// <summary>
/// Handler responsável por executar <see cref="ExternalLoginCommand"/> via <see cref="IExternalAuthenticationService"/>.
/// </summary>
public sealed class ExternalLoginCommandHandler : ICommandHandler<ExternalLoginCommand, ExternalLoginResponseDto>
{
    private readonly IExternalAuthenticationService _externalAuthenticationService;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="ExternalLoginCommandHandler"/>.
    /// </summary>
    public ExternalLoginCommandHandler(IExternalAuthenticationService externalAuthenticationService)
    {
        _externalAuthenticationService = externalAuthenticationService
            ?? throw new ArgumentNullException(nameof(externalAuthenticationService));
    }

    /// <inheritdoc />
    public Task<ServiceResponse<ExternalLoginResponseDto>> HandleAsync(
        ExternalLoginCommand command,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(command);
        return _externalAuthenticationService.LoginAsync(command.Provider, command.Request, command.RemoteIp, cancellationToken);
    }
}
