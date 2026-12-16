using KinkConsentManager.Core.Domain.DTOs.Account;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Service.API.Authentication.Cookies;

namespace KinkConsentManager.Core.Service.Cqrs.Account.Commands;

/// <summary>
/// Comando CQRS para desvincular uma identidade externa da conta autenticada.
/// </summary>
/// <param name="UserKinkId">Identificador do usuário autenticado.</param>
/// <param name="Provider">Nome do provedor como veio na rota (case-insensitive); resolvido no handler.</param>
/// <param name="Request">Corpo opcional: refresh token da sessão atual e reautenticação da exclusão.</param>
/// <param name="ConfirmAccountDeletion">Query <c>confirmAccountDeletion</c>: autoriza excluir a conta se for a última forma de login (D-09).</param>
public sealed record UnlinkExternalLoginCommand(
    long UserKinkId,
    string Provider,
    UnlinkExternalLoginRequestDto? Request = null,
    bool ConfirmAccountDeletion = false) : ICommand<UserKinkDto>
{
    /// <inheritdoc />
    public override string ToString() =>
        $"UnlinkExternalLoginCommand {{ UserKinkId = {UserKinkId}, Provider = {Provider}, ConfirmAccountDeletion = {ConfirmAccountDeletion} }}";
}

/// <summary>
/// Handler responsável por executar <see cref="UnlinkExternalLoginCommand"/> via <see cref="IExternalLoginAccountService"/>:
/// resolve o provedor, o refresh token atual (cookie <c>HttpOnly</c> primeiro) e a confirmação de exclusão.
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
    public async Task<ServiceResponse<UserKinkDto>> HandleAsync(
        UnlinkExternalLoginCommand command,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(command);
        var provider = ExternalProviderRouteResolver.ResolveOrNone(command.Provider);
        var currentRefreshToken = _authCookieService.ReadRefreshToken() ?? command.Request?.RefreshToken;
        var accountDeletion = AccountDeletionConfirmationDto.FromUnlinkRequest(command.ConfirmAccountDeletion, command.Request);

        var response = await _service.UnlinkAsync(command.UserKinkId, provider, currentRefreshToken, accountDeletion, cancellationToken);

        // Cenário: o desvínculo da última forma de login excluiu a conta (D-09); a sessão termina também no cookie.
        if (response.Success && response.Data?.AccountDeleted == true)
        {
            _authCookieService.ClearRefreshTokenCookie();
        }

        return response;
    }
}
