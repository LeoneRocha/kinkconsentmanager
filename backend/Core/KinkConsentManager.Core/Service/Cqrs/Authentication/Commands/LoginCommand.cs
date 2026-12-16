using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Service.API.Authentication.Cookies;

namespace KinkConsentManager.Core.Service.Cqrs.Authentication.Commands;

/// <summary>
/// Comando CQRS para autenticação por login ou e-mail e emissão de tokens JWT.
/// </summary>
/// <param name="Request">Credenciais de login.</param>
/// <param name="RemoteIp">Endereço IP de origem do cliente, quando disponível.</param>
public sealed record LoginCommand(LoginDto Request, string? RemoteIp = null)
    : ICommand<LoginResponseDto>, IHasValidationPayload<LoginDto>
{
    /// <inheritdoc />
    public LoginDto Payload => Request;
}

/// <summary>
/// Handler responsável por executar <see cref="LoginCommand"/> via <see cref="IAuthenticationService"/>,
/// gravar o cookie <c>HttpOnly</c> de refresh token e sanitizar a resposta.
/// </summary>
public sealed class LoginCommandHandler : ICommandHandler<LoginCommand, LoginResponseDto>
{
    private readonly IAuthenticationService _authenticationService;
    private readonly IAuthCookieService _authCookieService;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="LoginCommandHandler"/>.
    /// </summary>
    /// <param name="authenticationService">Serviço de autenticação de usuários.</param>
    /// <param name="authCookieService">Serviço responsável pelo cookie de refresh token e sanitização do DTO.</param>
    public LoginCommandHandler(
        IAuthenticationService authenticationService,
        IAuthCookieService authCookieService)
    {
        _authenticationService = authenticationService ?? throw new ArgumentNullException(nameof(authenticationService));
        _authCookieService = authCookieService ?? throw new ArgumentNullException(nameof(authCookieService));
    }

    /// <inheritdoc />
    public async Task<ServiceResponse<LoginResponseDto>> HandleAsync(
        LoginCommand command,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(command);
        var response = await _authenticationService.LoginAsync(command.Request, command.RemoteIp, cancellationToken);
        _authCookieService.ApplySessionCookieAndSanitize(response);
        return response;
    }
}
