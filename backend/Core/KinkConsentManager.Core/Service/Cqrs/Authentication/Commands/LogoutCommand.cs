using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Service.API.Authentication.Cookies;

namespace KinkConsentManager.Core.Service.Cqrs.Authentication.Commands;

/// <summary>
/// Comando CQRS para encerramento de sessão e revogação de refresh token(s) do usuário autenticado.
/// </summary>
/// <param name="UserKinkId">Identificador do usuário autenticado.</param>
/// <param name="Request">Parâmetros opcionais de revogação da sessão.</param>
public sealed record LogoutCommand(long UserKinkId, LogoutRequestDto? Request = null) : ICommand<bool>;

/// <summary>
/// Handler responsável por executar <see cref="LogoutCommand"/> via <see cref="IAuthenticationService"/>
/// e limpar o cookie <c>HttpOnly</c> de refresh token.
/// </summary>
public sealed class LogoutCommandHandler : ICommandHandler<LogoutCommand, bool>
{
    private readonly IAuthenticationService _authenticationService;
    private readonly IAuthCookieService _authCookieService;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="LogoutCommandHandler"/>.
    /// </summary>
    /// <param name="authenticationService">Serviço de autenticação de usuários.</param>
    /// <param name="authCookieService">Serviço responsável pelo cookie <c>HttpOnly</c> de refresh token.</param>
    public LogoutCommandHandler(
        IAuthenticationService authenticationService,
        IAuthCookieService authCookieService)
    {
        _authenticationService = authenticationService ?? throw new ArgumentNullException(nameof(authenticationService));
        _authCookieService = authCookieService ?? throw new ArgumentNullException(nameof(authCookieService));
    }

    /// <inheritdoc />
    public async Task<ServiceResponse<bool>> HandleAsync(
        LogoutCommand command,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(command);

        var cookieToken = _authCookieService.ReadRefreshToken();
        var resolvedToken = cookieToken ?? command.Request?.RefreshToken;
        var logoutRequest = new LogoutRequestDto(resolvedToken, command.Request?.RevokeAllSessions ?? false);

        var response = await _authenticationService.LogoutAsync(command.UserKinkId, logoutRequest, cancellationToken);
        _authCookieService.ClearRefreshTokenCookie();
        return response;
    }
}
