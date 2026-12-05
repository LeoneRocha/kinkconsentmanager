using KinkConsentManager.Core.Domain.DTOs.Account;
using KinkConsentManager.Core.Service.Cqrs.Account.Commands;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.Security;
using SmartCoreHub.Core.SDK.Service.API.Generic;

namespace KinkConsentManager.API.Controllers.V1;

/// <summary>
/// Controlador v1 responsável pela alteração de senha autenticada e exclusão definitiva da conta (LGPD).
/// </summary>
[Authorize]
[Route("api/v1/account")]
[Produces("application/json")]
public sealed class AccountsController : BaseApiController
{
    private readonly IApplicationDispatcher _dispatcher;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="AccountsController"/>.
    /// </summary>
    /// <param name="dispatcher">Despachante CQRS utilizado para enviar commands da conta.</param>
    public AccountsController(IApplicationDispatcher dispatcher)
    {
        _dispatcher = dispatcher ?? throw new ArgumentNullException(nameof(dispatcher));
    }

    /// <summary>
    /// Altera a senha do usuário autenticado e revoga todos os refresh tokens ativos.
    /// </summary>
    /// <param name="request">Payload com senha atual, nova senha e confirmação.</param>
    /// <param name="cancellationToken">Token para cancelar a operação assíncrona.</param>
    /// <returns>Envelope indicando sucesso ou falha na validação/verificação da senha.</returns>
    [HttpPost("password")]
    [ProducesResponseType(typeof(ServiceResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ServiceResponse<bool>), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ServiceResponse<bool>), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ServiceResponse<bool>), StatusCodes.Status422UnprocessableEntity)]
    public async Task<IActionResult> ChangePassword(
        [FromBody] ChangePasswordRequestDto request,
        CancellationToken cancellationToken = default)
    {
        var userKinkId = UserClaimsHelper.TryGetUserId(User).GetValueOrDefault();

        var response = await _dispatcher.SendAsync(
            new ChangePasswordCommand(userKinkId, request),
            cancellationToken);

        return StatusCode(response.StatusCode, response);
    }

    /// <summary>
    /// Exclui definitivamente a conta do usuário autenticado e todos os dados pessoais associados (LGPD).
    /// </summary>
    /// <param name="request">Payload com senha atual e confirmação literal <c>DELETE</c>.</param>
    /// <param name="cancellationToken">Token para cancelar a operação assíncrona.</param>
    /// <returns>Envelope indicando sucesso ou erro sem apagar dados em caso de falha.</returns>
    [HttpDelete]
    [ProducesResponseType(typeof(ServiceResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ServiceResponse<bool>), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ServiceResponse<bool>), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ServiceResponse<bool>), StatusCodes.Status422UnprocessableEntity)]
    public async Task<IActionResult> DeleteAccount(
        [FromBody] DeleteAccountRequestDto request,
        CancellationToken cancellationToken = default)
    {
        var userKinkId = UserClaimsHelper.TryGetUserId(User).GetValueOrDefault();

        var response = await _dispatcher.SendAsync(
            new DeleteAccountCommand(userKinkId, request),
            cancellationToken);

        return StatusCode(response.StatusCode, response);
    }
}
