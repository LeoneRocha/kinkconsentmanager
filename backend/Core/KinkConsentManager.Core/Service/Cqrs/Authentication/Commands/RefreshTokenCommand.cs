using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using Microsoft.AspNetCore.Http;
using SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Service.API.Authentication.Cookies;

namespace KinkConsentManager.Core.Service.Cqrs.Authentication.Commands;

/// <summary>
/// Comando CQRS para renovação de sessão utilizando rotação de refresh token e detecção de reúso.
/// </summary>
/// <param name="Request">Corpo opcional contendo o refresh token quando não trafegado apenas via cookie <c>HttpOnly</c>.</param>
/// <param name="RemoteIp">Endereço IP de origem do cliente, quando disponível.</param>
public sealed record RefreshTokenCommand(RefreshTokenDto? Request = null, string? RemoteIp = null)
    : ICommand<LoginResponseDto>;

/// <summary>
/// Handler responsável por executar <see cref="RefreshTokenCommand"/> via <see cref="IAuthenticationService"/>,
/// lendo e rotacionando o cookie <c>HttpOnly</c> de refresh token.
/// </summary>
public sealed class RefreshTokenCommandHandler : ICommandHandler<RefreshTokenCommand, LoginResponseDto>
{
    private const string InvalidTokenMessage = "The authentication token is invalid or missing.";

    private readonly IAuthenticationService _authenticationService;
    private readonly IAuthCookieService _authCookieService;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="RefreshTokenCommandHandler"/>.
    /// </summary>
    /// <param name="authenticationService">Serviço de autenticação e rotação de tokens.</param>
    /// <param name="authCookieService">Serviço responsável pelo cookie <c>HttpOnly</c> de refresh token.</param>
    public RefreshTokenCommandHandler(
        IAuthenticationService authenticationService,
        IAuthCookieService authCookieService)
    {
        _authenticationService = authenticationService ?? throw new ArgumentNullException(nameof(authenticationService));
        _authCookieService = authCookieService ?? throw new ArgumentNullException(nameof(authCookieService));
    }

    /// <inheritdoc />
    public async Task<ServiceResponse<LoginResponseDto>> HandleAsync(
        RefreshTokenCommand command,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(command);

        var token = _authCookieService.ReadRefreshToken() ?? command.Request?.Token;
        if (string.IsNullOrWhiteSpace(token))
        {
            _authCookieService.ClearRefreshTokenCookie();
            return ServiceResponse<LoginResponseDto>.UnauthorizedResponse(InvalidTokenMessage);
        }

        var response = await _authenticationService.RefreshTokenAsync(
            new RefreshTokenDto { Token = token },
            command.RemoteIp,
            cancellationToken);

        if (response.Success && response.Data is not null)
        {
            _authCookieService.ApplySessionCookieAndSanitize(response);
        }
        else if (response.StatusCode == StatusCodes.Status401Unauthorized)
        {
            _authCookieService.ClearRefreshTokenCookie();
        }

        return response;
    }
}
