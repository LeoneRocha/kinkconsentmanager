using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;
using SmartCoreHub.Core.SDK.Service.API.Authentication.Cookies;

namespace KinkConsentManager.Core.Service.Cqrs.Authentication.Commands;

/// <summary>
/// Comando CQRS para login por identidade externa (cria a conta sem e-mail no primeiro acesso).
/// </summary>
/// <param name="Provider">Nome do provedor como veio na rota (case-insensitive); resolvido no handler.</param>
/// <param name="Request">ID token emitido pelo provedor.</param>
/// <param name="RemoteIp">Endereço IP de origem do cliente, quando disponível.</param>
public sealed record ExternalLoginCommand(
    string Provider,
    ExternalLoginRequestDto Request,
    string? RemoteIp = null) : ICommand<ExternalLoginResponseDto>;

/// <summary>
/// Handler responsável por executar <see cref="ExternalLoginCommand"/> via <see cref="IExternalAuthenticationService"/>,
/// emitir o cookie <c>HttpOnly</c> de refresh token e sanitizar a resposta JSON.
/// </summary>
public sealed class ExternalLoginCommandHandler : ICommandHandler<ExternalLoginCommand, ExternalLoginResponseDto>
{
    private readonly IExternalAuthenticationService _externalAuthenticationService;
    private readonly IAuthCookieService _authCookieService;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="ExternalLoginCommandHandler"/>.
    /// </summary>
    public ExternalLoginCommandHandler(
        IExternalAuthenticationService externalAuthenticationService,
        IAuthCookieService authCookieService)
    {
        _externalAuthenticationService = externalAuthenticationService
            ?? throw new ArgumentNullException(nameof(externalAuthenticationService));
        _authCookieService = authCookieService ?? throw new ArgumentNullException(nameof(authCookieService));
    }

    /// <inheritdoc />
    public async Task<ServiceResponse<ExternalLoginResponseDto>> HandleAsync(
        ExternalLoginCommand command,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(command);
        var response = await _externalAuthenticationService.LoginAsync(
            ExternalProviderRouteResolver.ResolveOrNone(command.Provider),
            command.Request,
            command.RemoteIp,
            cancellationToken);
        _authCookieService.ApplySessionCookieAndSanitize(response);
        return response;
    }
}
