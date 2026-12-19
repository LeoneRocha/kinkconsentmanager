using KinkConsentManager.Core.Domain.DTOs.Account;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Service.Cqrs.Account.Commands;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding;
using Microsoft.AspNetCore.RateLimiting;
using SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.Security;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;
using SmartCoreHub.Core.SDK.Service.API.Generic;
using SmartCoreHub.Core.SDK.Service.API.Authentication.Cookies;

namespace KinkConsentManager.API.Controllers.V1;

/// <summary>
/// Controlador v1 responsável pela alteração de senha e login, vínculos de identidade externa
/// e exclusão definitiva da conta (LGPD).
/// </summary>
[Authorize]
[Route("api/v1/account")]
[Produces("application/json")]
public sealed class AccountsController : BaseApiController
{
    private const string InvalidTokenMessage = "The authentication token is invalid or missing.";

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
        if (TryGetAuthenticatedUserId(out var userKinkId) is { } unauthorized)
        {
            return unauthorized;
        }

        var response = await _dispatcher.SendAsync(
            new ChangePasswordCommand(userKinkId, request),
            cancellationToken);

        return StatusCode(response.StatusCode, response);
    }

    /// <summary>
    /// Vincula a identidade de um provedor externo (ex.: <c>google</c>) à conta autenticada.
    /// </summary>
    /// <param name="provider">Nome do provedor (case-insensitive).</param>
    /// <param name="request">ID token emitido pelo provedor.</param>
    /// <param name="cancellationToken">Token para cancelar a operação assíncrona.</param>
    /// <returns>Envelope com o usuário atualizado (<c>linkedProviders</c>).</returns>
    [HttpPost("external-logins/{provider}")]
    [EnableRateLimiting(ExternalAuthRateLimitOptions.PolicyName)]
    [ProducesResponseType(typeof(ServiceResponse<UserKinkDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ServiceResponse<UserKinkDto>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ServiceResponse<UserKinkDto>), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ServiceResponse<UserKinkDto>), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ServiceResponse<UserKinkDto>), StatusCodes.Status409Conflict)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    [ProducesResponseType(typeof(ServiceResponse<UserKinkDto>), StatusCodes.Status503ServiceUnavailable)]
    public async Task<IActionResult> LinkExternalLogin(
        [FromRoute] string provider,
        [FromBody] LinkExternalLoginRequestDto request,
        CancellationToken cancellationToken = default)
    {
        if (TryGetAuthenticatedUserId<UserKinkDto>(out var userKinkId) is { } unauthorized)
        {
            return unauthorized;
        }

        var response = await _dispatcher.SendAsync(
            new LinkExternalLoginCommand(userKinkId, provider, request),
            cancellationToken);

        return StatusCode(response.StatusCode, response);
    }

    /// <summary>
    /// Remove o vínculo com o provedor externo, desde que a conta mantenha outro meio de acesso,
    /// e revoga as demais sessões (preserva a sessão do refresh token atual).
    /// </summary>
    /// <param name="provider">Nome do provedor (case-insensitive).</param>
    /// <param name="confirmAccountDeletion">
    /// Query <c>?confirmAccountDeletion=true</c>: autoriza excluir a conta quando for a última forma de login (conta sem senha).
    /// Exige no corpo <c>externalProvider</c> + <c>externalIdToken</c> recente. Sem ela, a ação responde 422 e nada é removido.
    /// </param>
    /// <param name="request">Corpo opcional com o refresh token da sessão atual e a reautenticação da exclusão.</param>
    /// <param name="cancellationToken">Token para cancelar a operação assíncrona.</param>
    /// <returns>Envelope com o usuário atualizado (<c>linkedProviders</c>; <c>accountDeleted</c> quando a conta foi excluída).</returns>
    [HttpDelete("external-logins/{provider}")]
    [EnableRateLimiting(ExternalAuthRateLimitOptions.PolicyName)]
    [ProducesResponseType(typeof(ServiceResponse<UserKinkDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ServiceResponse<UserKinkDto>), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ServiceResponse<UserKinkDto>), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ServiceResponse<UserKinkDto>), StatusCodes.Status422UnprocessableEntity)]
    public async Task<IActionResult> UnlinkExternalLogin(
        [FromRoute] string provider,
        [FromBody(EmptyBodyBehavior = EmptyBodyBehavior.Allow)] UnlinkExternalLoginRequestDto? request,
        [FromQuery] bool confirmAccountDeletion = false,
        CancellationToken cancellationToken = default)
    {
        if (TryGetAuthenticatedUserId<UserKinkDto>(out var userKinkId) is { } unauthorized)
        {
            return unauthorized;
        }

        var response = await _dispatcher.SendAsync(
            new UnlinkExternalLoginCommand(userKinkId, provider, request, confirmAccountDeletion),
            cancellationToken);

        return StatusCode(response.StatusCode, response);
    }

    /// <summary>
    /// Remove todos os vínculos externos da conta e revoga as demais sessões (preserva a sessão atual).
    /// Conta sem senha: sem <c>?confirmAccountDeletion=true</c> responde 422; com ela (e reautenticação no corpo) exclui a conta.
    /// </summary>
    /// <param name="confirmAccountDeletion">Query que autoriza a exclusão da conta quando não resta forma de login.</param>
    /// <param name="request">Corpo opcional com o refresh token da sessão atual e a reautenticação da exclusão.</param>
    /// <param name="cancellationToken">Token para cancelar a operação assíncrona.</param>
    /// <returns>Envelope com o usuário atualizado (<c>accountDeleted</c> quando a conta foi excluída).</returns>
    [HttpDelete("external-logins")]
    [EnableRateLimiting(ExternalAuthRateLimitOptions.PolicyName)]
    [ProducesResponseType(typeof(ServiceResponse<UserKinkDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ServiceResponse<UserKinkDto>), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ServiceResponse<UserKinkDto>), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ServiceResponse<UserKinkDto>), StatusCodes.Status422UnprocessableEntity)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<IActionResult> UnlinkAllExternalLogins(
        [FromBody(EmptyBodyBehavior = EmptyBodyBehavior.Allow)] UnlinkExternalLoginRequestDto? request,
        [FromQuery] bool confirmAccountDeletion = false,
        CancellationToken cancellationToken = default)
    {
        if (TryGetAuthenticatedUserId<UserKinkDto>(out var userKinkId) is { } unauthorized)
        {
            return unauthorized;
        }

        var response = await _dispatcher.SendAsync(
            new UnlinkAllExternalLoginsCommand(userKinkId, request, confirmAccountDeletion),
            cancellationToken);

        return StatusCode(response.StatusCode, response);
    }

    /// <summary>
    /// Altera o login da conta autenticada (mesmas regras de formato e unicidade do cadastro).
    /// </summary>
    /// <param name="request">Novo login.</param>
    /// <param name="cancellationToken">Token para cancelar a operação assíncrona.</param>
    /// <returns>Envelope com o usuário atualizado.</returns>
    [HttpPatch("login")]
    [ProducesResponseType(typeof(ServiceResponse<UserKinkDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ServiceResponse<UserKinkDto>), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ServiceResponse<UserKinkDto>), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ServiceResponse<UserKinkDto>), StatusCodes.Status409Conflict)]
    [ProducesResponseType(typeof(ServiceResponse<UserKinkDto>), StatusCodes.Status422UnprocessableEntity)]
    public async Task<IActionResult> ChangeLogin(
        [FromBody] ChangeLoginRequestDto request,
        CancellationToken cancellationToken = default)
    {
        if (TryGetAuthenticatedUserId<UserKinkDto>(out var userKinkId) is { } unauthorized)
        {
            return unauthorized;
        }

        var response = await _dispatcher.SendAsync(
            new ChangeLoginCommand(userKinkId, request),
            cancellationToken);

        return StatusCode(response.StatusCode, response);
    }

    /// <summary>
    /// Exclui definitivamente a conta do usuário autenticado e seus dados (LGPD); só o registro do aceite dos Termos é mantido como prova.
    /// Contas com senha confirmam com a senha atual; contas sem senha confirmam com um ID token recente
    /// (no máximo 5 minutos) do provedor vinculado.
    /// </summary>
    /// <param name="request">Payload com senha atual <b>ou</b> provedor + ID token, e confirmação literal <c>DELETE</c>.</param>
    /// <param name="cancellationToken">Token para cancelar a operação assíncrona.</param>
    /// <returns>Envelope indicando sucesso ou erro sem apagar dados em caso de falha.</returns>
    [HttpDelete]
    [EnableRateLimiting(ExternalAuthRateLimitOptions.PolicyName)]
    [ProducesResponseType(typeof(ServiceResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ServiceResponse<bool>), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ServiceResponse<bool>), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ServiceResponse<bool>), StatusCodes.Status422UnprocessableEntity)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    [ProducesResponseType(typeof(ServiceResponse<bool>), StatusCodes.Status503ServiceUnavailable)]
    public async Task<IActionResult> DeleteAccount(
        [FromBody] DeleteAccountRequestDto request,
        CancellationToken cancellationToken = default)
    {
        if (TryGetAuthenticatedUserId(out var userKinkId) is { } unauthorized)
        {
            return unauthorized;
        }

        var response = await _dispatcher.SendAsync(
            new DeleteAccountCommand(userKinkId, request),
            cancellationToken);

        return StatusCode(response.StatusCode, response);
    }

    /// <summary>
    /// Registra o aceite explícito e versionado dos Termos de Uso pelo usuário autenticado.
    /// </summary>
    /// <param name="request">Confirmação obrigatória (<c>accepted = true</c>) e versão opcional.</param>
    /// <param name="cancellationToken">Token para cancelar a operação assíncrona.</param>
    /// <returns>Envelope com o usuário atualizado (<c>hasAcceptedCurrentTerms = true</c>).</returns>
    [HttpPost("terms/accept")]
    [ProducesResponseType(typeof(ServiceResponse<UserKinkDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ServiceResponse<UserKinkDto>), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ServiceResponse<UserKinkDto>), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ServiceResponse<UserKinkDto>), StatusCodes.Status422UnprocessableEntity)]
    public async Task<IActionResult> AcceptTerms(
        [FromBody] AcceptTermsRequestDto request,
        CancellationToken cancellationToken = default)
    {
        if (TryGetAuthenticatedUserId<UserKinkDto>(out var userKinkId) is { } unauthorized)
        {
            return unauthorized;
        }

        var response = await _dispatcher.SendAsync(
            new AcceptTermsCommand(userKinkId, request, GetApplicationIp()),
            cancellationToken);

        return StatusCode(response.StatusCode, response);
    }

    private UnauthorizedObjectResult? TryGetAuthenticatedUserId(out long userKinkId) =>
        TryGetAuthenticatedUserId<bool>(out userKinkId);

    private UnauthorizedObjectResult? TryGetAuthenticatedUserId<T>(out long userKinkId)
    {
        var parsed = UserClaimsHelper.TryGetUserId(User);
        if (parsed is null or <= 0)
        {
            userKinkId = 0;
            return Unauthorized(ServiceResponse<T>.UnauthorizedResponse(InvalidTokenMessage));
        }

        userKinkId = parsed.Value;
        return null;
    }
}
