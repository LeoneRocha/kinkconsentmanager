using KinkConsentManager.Core.Domain.DTOs.Authentication;
using SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;
using SmartCoreHub.Core.SDK.Service.API.Authentication.Cookies;

namespace KinkConsentManager.Core.Service.Cqrs.Authentication.Commands;

/// <summary>
/// Comando CQRS para trocar um código temporário de uso único pela sessão autenticada completa.
/// </summary>
/// <param name="Request">Payload contendo o código opaco recebido após redirecionamento externo.</param>
public sealed record ExchangeExternalCodeCommand(ExternalRedirectExchangeRequestDto? Request)
    : ICommand<ExternalLoginResponseDto>;

/// <summary>
/// Handler responsável por validar e consumir o código externo de uso único, emitir o cookie <c>HttpOnly</c>
/// e sanitizar a resposta JSON da sessão.
/// </summary>
public sealed class ExchangeExternalCodeCommandHandler : ICommandHandler<ExchangeExternalCodeCommand, ExternalLoginResponseDto>
{
    private readonly IExternalRedirectCodeStore<ExternalLoginResponseDto> _redirectCodeStore;
    private readonly IAuthCookieService _authCookieService;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="ExchangeExternalCodeCommandHandler"/>.
    /// </summary>
    public ExchangeExternalCodeCommandHandler(
        IExternalRedirectCodeStore<ExternalLoginResponseDto> redirectCodeStore,
        IAuthCookieService authCookieService)
    {
        _redirectCodeStore = redirectCodeStore ?? throw new ArgumentNullException(nameof(redirectCodeStore));
        _authCookieService = authCookieService ?? throw new ArgumentNullException(nameof(authCookieService));
    }

    /// <inheritdoc />
    public Task<ServiceResponse<ExternalLoginResponseDto>> HandleAsync(
        ExchangeExternalCodeCommand command,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(command);

        if (command.Request is null ||
            string.IsNullOrWhiteSpace(command.Request.Code) ||
            !_redirectCodeStore.TryConsume(command.Request.Code.Trim(), out var session) ||
            session is null)
        {
            return Task.FromResult(
                ServiceResponse<ExternalLoginResponseDto>.UnauthorizedResponse(
                    "External sign-in code is invalid or expired."));
        }

        var response = ServiceResponse<ExternalLoginResponseDto>.Ok(session, "Signed in successfully.");
        _authCookieService.ApplySessionCookieAndSanitize(response);
        return Task.FromResult(response);
    }
}
