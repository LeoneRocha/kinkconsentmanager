using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;

namespace KinkConsentManager.Core.Service.Cqrs.Authentication.Commands;

/// <summary>
/// Comando CQRS para login com identidade externa já validada no servidor (ex.: Microsoft OIDC Authorization Code + PKCE).
/// </summary>
/// <param name="Provider">Provedor externo.</param>
/// <param name="Subject">Identificador imutável (<c>sub</c>) extraído do <c>id_token</c>.</param>
/// <param name="RemoteIp">Endereço IP de origem do cliente, quando disponível.</param>
public sealed record ExternalPrincipalLoginCommand(
    ExternalIdentityProvider Provider,
    string Subject,
    string? RemoteIp = null) : ICommand<ExternalLoginResponseDto>;

/// <summary>
/// Handler responsável por executar <see cref="ExternalPrincipalLoginCommand"/> via <see cref="IExternalAuthenticationService"/>.
/// </summary>
public sealed class ExternalPrincipalLoginCommandHandler : ICommandHandler<ExternalPrincipalLoginCommand, ExternalLoginResponseDto>
{
    private readonly IExternalAuthenticationService _externalAuthenticationService;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="ExternalPrincipalLoginCommandHandler"/>.
    /// </summary>
    public ExternalPrincipalLoginCommandHandler(IExternalAuthenticationService externalAuthenticationService)
    {
        _externalAuthenticationService = externalAuthenticationService
            ?? throw new ArgumentNullException(nameof(externalAuthenticationService));
    }

    /// <inheritdoc />
    public Task<ServiceResponse<ExternalLoginResponseDto>> HandleAsync(
        ExternalPrincipalLoginCommand command,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(command);
        var principal = new ExternalIdentityPrincipal(command.Provider, command.Subject, DateTimeOffset.UtcNow);
        return _externalAuthenticationService.LoginWithValidatedPrincipalAsync(principal, command.RemoteIp, cancellationToken);
    }
}
