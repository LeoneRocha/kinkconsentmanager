using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Service.API.Security;
using SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;

namespace KinkConsentManager.Core.Service.Cqrs.Account.Commands;

/// <summary>
/// Comando CQRS para desvincular uma identidade externa da conta autenticada.
/// </summary>
/// <param name="UserKinkId">Identificador do usuário autenticado.</param>
/// <param name="Provider">Provedor externo.</param>
/// <param name="CurrentRefreshToken">Refresh token da sessão atual (preservado na revogação), quando informado.</param>
public sealed record UnlinkExternalLoginCommand(
    long UserKinkId,
    ExternalIdentityProvider Provider,
    string? CurrentRefreshToken = null) : ICommand<UserKinkDto>
{
    /// <inheritdoc />
    public override string ToString() => $"UnlinkExternalLoginCommand {{ UserKinkId = {UserKinkId}, Provider = {Provider} }}";
}

/// <summary>
/// Handler responsável por executar <see cref="UnlinkExternalLoginCommand"/> via <see cref="IExternalLoginAccountService"/>
/// resolvendo o refresh token atual a partir do cookie <c>HttpOnly</c> quando presente.
/// </summary>
public sealed class UnlinkExternalLoginCommandHandler : ICommandHandler<UnlinkExternalLoginCommand, UserKinkDto>
{
    private readonly IExternalLoginAccountService _service;
    private readonly IAuthCookieService _authCookieService;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="UnlinkExternalLoginCommandHandler"/>.
    /// </summary>
    public UnlinkExternalLoginCommandHandler(
        IExternalLoginAccountService service,
        IAuthCookieService authCookieService)
    {
        _service = service ?? throw new ArgumentNullException(nameof(service));
        _authCookieService = authCookieService ?? throw new ArgumentNullException(nameof(authCookieService));
    }

    /// <inheritdoc />
    public Task<ServiceResponse<UserKinkDto>> HandleAsync(
        UnlinkExternalLoginCommand command,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(command);
        var currentRefreshToken = _authCookieService.ReadRefreshToken() ?? command.CurrentRefreshToken;
        return _service.UnlinkAsync(command.UserKinkId, command.Provider, currentRefreshToken, cancellationToken);
    }
}
