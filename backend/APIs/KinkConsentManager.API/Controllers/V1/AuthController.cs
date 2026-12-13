using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Options;
using KinkConsentManager.Core.Service.API.Security;
using KinkConsentManager.Core.Service.Cqrs.Authentication.Commands;
using KinkConsentManager.Core.Service.Cqrs.Authentication.Queries;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding;
using Microsoft.AspNetCore.RateLimiting;
using SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.Security;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;
using SmartCoreHub.Core.SDK.Service.API.Generic;

namespace KinkConsentManager.API.Controllers.V1;

/// <summary>
/// Controlador v1 responsável pelo cadastro, autenticação, renovação e encerramento de sessão de usuários.
/// </summary>
[Route("api/v1/[controller]")]
[Produces("application/json")]
public sealed class AuthController : BaseApiController
{
    private const string InvalidTokenMessage = "The authentication token is invalid or missing.";

    private readonly IApplicationDispatcher _dispatcher;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="AuthController"/>.
    /// </summary>
    /// <param name="dispatcher">Despachante CQRS utilizado para enviar commands e queries.</param>
    /// <exception cref="ArgumentNullException">Lançada quando <paramref name="dispatcher"/> for nulo.</exception>
    public AuthController(IApplicationDispatcher dispatcher)
    {
        _dispatcher = dispatcher ?? throw new ArgumentNullException(nameof(dispatcher));
    }

    /// <summary>
    /// Cadastra um novo usuário na plataforma.
    /// </summary>
    /// <param name="request">Dados cadastrais do novo usuário.</param>
    /// <param name="cancellationToken">Token para cancelar a operação assíncrona.</param>
    /// <returns>Envelope com os dados públicos do usuário criado ou detalhes de erro.</returns>
    [AllowAnonymous]
    [EnableRateLimiting(ApiRateLimitPolicies.Auth)]
    [HttpPost("register")]
    [ProducesResponseType(typeof(ServiceResponse<UserKinkDto>), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ServiceResponse<UserKinkDto>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ServiceResponse<UserKinkDto>), StatusCodes.Status409Conflict)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<IActionResult> Register(
        [FromBody] RegisterUserKinkRequestDto request,
        CancellationToken cancellationToken = default)
    {
        var response = await _dispatcher.SendAsync(
            new RegisterUserKinkCommand(request, GetApplicationIp()),
            cancellationToken);
        return StatusCode(response.StatusCode, response);
    }

    /// <summary>
    /// Autentica um usuário por login ou e-mail e emite os tokens JWT da sessão.
    /// </summary>
    /// <param name="loginDto">Credenciais de acesso (login ou e-mail e senha).</param>
    /// <param name="cancellationToken">Token para cancelar a operação assíncrona.</param>
    /// <returns>Envelope com access token, perfil do usuário e cookie <c>HttpOnly</c> de refresh token.</returns>
    [AllowAnonymous]
    [EnableRateLimiting(ApiRateLimitPolicies.Auth)]
    [HttpPost("login")]
    [ProducesResponseType(typeof(ServiceResponse<LoginResponseDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ServiceResponse<LoginResponseDto>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ServiceResponse<LoginResponseDto>), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ServiceResponse<LoginResponseDto>), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ServiceResponse<LoginResponseDto>), StatusCodes.Status429TooManyRequests)]
    public async Task<IActionResult> Login(
        [FromBody] LoginDto loginDto,
        CancellationToken cancellationToken = default)
    {
        var response = await _dispatcher.SendAsync(new LoginCommand(loginDto, GetApplicationIp()), cancellationToken);
        return StatusCode(response.StatusCode, response);
    }

    /// <summary>
    /// Autentica com o ID token de um provedor externo (ex.: <c>google</c>). No primeiro acesso cria a conta
    /// sem e-mail e sem senha, com login gerado; somente o identificador imutável do provedor é armazenado.
    /// </summary>
    /// <param name="provider">Nome do provedor (case-insensitive).</param>
    /// <param name="request">ID token emitido pelo provedor.</param>
    /// <param name="cancellationToken">Token para cancelar a operação assíncrona.</param>
    /// <returns>Envelope com a sessão emitida e a indicação de conta nova.</returns>
    [AllowAnonymous]
    [EnableRateLimiting(ExternalAuthRateLimitOptions.PolicyName)]
    [HttpPost("external/{provider}")]
    [ProducesResponseType(typeof(ServiceResponse<ExternalLoginResponseDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ServiceResponse<ExternalLoginResponseDto>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ServiceResponse<ExternalLoginResponseDto>), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ServiceResponse<ExternalLoginResponseDto>), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ServiceResponse<ExternalLoginResponseDto>), StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    [ProducesResponseType(typeof(ServiceResponse<ExternalLoginResponseDto>), StatusCodes.Status503ServiceUnavailable)]
    public async Task<IActionResult> ExternalLogin(
        [FromRoute] string provider,
        [FromBody] ExternalLoginRequestDto request,
        CancellationToken cancellationToken = default)
    {
        var parsedProvider = ExternalIdentityProviderParser.TryParse(provider, out var resolvedProvider)
            ? resolvedProvider
            : ExternalIdentityProvider.None;

        var response = await _dispatcher.SendAsync(
            new ExternalLoginCommand(parsedProvider, request, GetApplicationIp()),
            cancellationToken);
        return StatusCode(response.StatusCode, response);
    }

    /// <summary>
    /// Lista os provedores de autenticação externa habilitados no ambiente atual.
    /// </summary>
    /// <param name="cancellationToken">Token para cancelar a operação assíncrona.</param>
    /// <returns>Lista dos provedores ativos para exibição na tela de login.</returns>
    [AllowAnonymous]
    [HttpGet("external/providers")]
    [ProducesResponseType(typeof(ServiceResponse<ExternalProvidersResponseDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetExternalProviders(CancellationToken cancellationToken = default)
    {
        var response = await _dispatcher.QueryAsync(new GetExternalProvidersQuery(), cancellationToken);
        return StatusCode(response.StatusCode, response);
    }

    /// <summary>
    /// Inicia o fluxo OpenID Connect server-side (Authorization Code + PKCE) para provedores que usam redirecionamento
    /// gerenciado pelo backend (ex.: <c>microsoft</c>).
    /// </summary>
    /// <param name="provider">Nome do provedor (case-insensitive).</param>
    /// <param name="cancellationToken">Token para cancelar a operação assíncrona.</param>
    [AllowAnonymous]
    [EnableRateLimiting(ExternalAuthRateLimitOptions.PolicyName)]
    [HttpGet("external/{provider}/challenge")]
    [ProducesResponseType(StatusCodes.Status302Found)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<IActionResult> ExternalLoginChallenge(
        [FromRoute] string provider,
        CancellationToken cancellationToken = default)
    {
        var response = await _dispatcher.SendAsync(new StartExternalLoginChallengeCommand(provider), cancellationToken);
        var challenge = response.Data!;
        return challenge.ShouldChallenge && !string.IsNullOrWhiteSpace(challenge.SchemeName)
            ? Challenge(new AuthenticationProperties { RedirectUri = challenge.RedirectUri }, challenge.SchemeName)
            : Redirect(challenge.FallbackRedirectUrl!);
    }

    /// <summary>
    /// Conclui o fluxo OIDC da Microsoft após o middleware validar o <c>id_token</c>,
    /// lê exclusivamente o claim <c>sub</c>, limpa o cookie temporário e redireciona para o frontend com <c>#ext_code</c>.
    /// </summary>
    /// <param name="provider">Nome do provedor (case-insensitive).</param>
    /// <param name="cancellationToken">Token para cancelar a operação assíncrona.</param>
    [AllowAnonymous]
    [EnableRateLimiting(ExternalAuthRateLimitOptions.PolicyName)]
    [HttpGet("external/{provider}/complete")]
    [ProducesResponseType(StatusCodes.Status302Found)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<IActionResult> ExternalLoginComplete(
        [FromRoute] string provider,
        CancellationToken cancellationToken = default)
    {
        var response = await _dispatcher.SendAsync(
            new CompleteExternalLoginCommand(provider, GetApplicationIp()),
            cancellationToken);
        return Redirect(response.Data!);
    }

    /// <summary>
    /// Recebe o POST de formulário enviado pelo provedor OIDC no modo <c>ux_mode: 'redirect'</c>,
    /// valida o ID token e redireciona o navegador para o frontend com um código opaco de uso único.
    /// </summary>
    /// <param name="provider">Nome do provedor (case-insensitive).</param>
    /// <param name="credential">ID token enviado no formulário (<c>credential</c>).</param>
    /// <param name="csrfToken">Token double-submit CSRF (<c>g_csrf_token</c>) enviado no formulário.</param>
    /// <param name="cancellationToken">Token para cancelar a operação assíncrona.</param>
    /// <returns>Redirecionamento 302 para a página de login do frontend com <c>#ext_code</c> ou <c>#ext_error</c>.</returns>
    [AllowAnonymous]
    [EnableRateLimiting(ExternalAuthRateLimitOptions.PolicyName)]
    [HttpPost("external/{provider}/callback")]
    [Consumes("application/x-www-form-urlencoded")]
    [ProducesResponseType(StatusCodes.Status302Found)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<IActionResult> ExternalLoginCallback(
        [FromRoute] string provider,
        [FromForm(Name = "credential")] string? credential,
        [FromForm(Name = "g_csrf_token")] string? csrfToken,
        CancellationToken cancellationToken = default)
    {
        var response = await _dispatcher.SendAsync(
            new HandleExternalLoginCallbackCommand(provider, credential, csrfToken, GetApplicationIp()),
            cancellationToken);
        return Redirect(response.Data!);
    }

    /// <summary>
    /// Troca um código temporário de uso único gerado pelo callback redirect pela sessão autenticada completa.
    /// </summary>
    /// <param name="request">Objeto contendo o código recebido após o redirecionamento.</param>
    /// <param name="cancellationToken">Token para cancelar a operação assíncrona.</param>
    /// <returns>Envelope com os tokens JWT da sessão emitida.</returns>
    [AllowAnonymous]
    [EnableRateLimiting(ExternalAuthRateLimitOptions.PolicyName)]
    [HttpPost("external/exchange")]
    [ProducesResponseType(typeof(ServiceResponse<ExternalLoginResponseDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ServiceResponse<ExternalLoginResponseDto>), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<IActionResult> ExchangeExternalCode(
        [FromBody] ExternalRedirectExchangeRequestDto? request,
        CancellationToken cancellationToken = default)
    {
        var response = await _dispatcher.SendAsync(new ExchangeExternalCodeCommand(request), cancellationToken);
        return StatusCode(response.StatusCode, response);
    }

    /// <summary>
    /// Ativa a conta a partir do token de ativação recebido por e-mail.
    /// </summary>
    /// <param name="request">Token de ativação em texto cru.</param>
    /// <param name="cancellationToken">Token para cancelar a operação assíncrona.</param>
    /// <returns>Envelope indicando o sucesso da ativação ou o motivo da falha.</returns>
    [AllowAnonymous]
    [HttpPost("activate")]
    [ProducesResponseType(typeof(ServiceResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ServiceResponse<bool>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ServiceResponse<bool>), StatusCodes.Status429TooManyRequests)]
    public async Task<IActionResult> Activate(
        [FromBody] ActivateAccountRequestDto request,
        CancellationToken cancellationToken = default)
    {
        var response = await _dispatcher.SendAsync(new ActivateAccountCommand(request), cancellationToken);
        return StatusCode(response.StatusCode, response);
    }

    /// <summary>
    /// Reenvia o link de ativação de conta (resposta genérica, sem revelar a existência do e-mail).
    /// </summary>
    /// <param name="request">E-mail de acesso da conta.</param>
    /// <param name="cancellationToken">Token para cancelar a operação assíncrona.</param>
    /// <returns>Envelope genérico de aceite do reenvio.</returns>
    [AllowAnonymous]
    [EnableRateLimiting(ApiRateLimitPolicies.Auth)]
    [HttpPost("activate/resend")]
    [ProducesResponseType(typeof(ServiceResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ServiceResponse<bool>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ServiceResponse<bool>), StatusCodes.Status429TooManyRequests)]
    public async Task<IActionResult> ResendActivation(
        [FromBody] ResendActivationRequestDto request,
        CancellationToken cancellationToken = default)
    {
        var response = await _dispatcher.SendAsync(new ResendActivationCommand(request), cancellationToken);
        return StatusCode(response.StatusCode, response);
    }

    /// <summary>
    /// Solicita a recuperação de senha por senha temporária enviada por e-mail (resposta genérica).
    /// </summary>
    /// <param name="request">E-mail de acesso da conta.</param>
    /// <param name="cancellationToken">Token para cancelar a operação assíncrona.</param>
    /// <returns>Envelope genérico de aceite da solicitação.</returns>
    [AllowAnonymous]
    [EnableRateLimiting(ApiRateLimitPolicies.Auth)]
    [HttpPost("password/forgot")]
    [ProducesResponseType(typeof(ServiceResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ServiceResponse<bool>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ServiceResponse<bool>), StatusCodes.Status429TooManyRequests)]
    public async Task<IActionResult> ForgotPassword(
        [FromBody] ForgotPasswordRequestDto request,
        CancellationToken cancellationToken = default)
    {
        var response = await _dispatcher.SendAsync(new ForgotPasswordCommand(request), cancellationToken);
        return StatusCode(response.StatusCode, response);
    }

    /// <summary>
    /// Define a nova senha definitiva usando a senha temporária recebida por e-mail.
    /// </summary>
    /// <param name="request">E-mail, senha temporária, nova senha e confirmação.</param>
    /// <param name="cancellationToken">Token para cancelar a operação assíncrona.</param>
    /// <returns>Envelope indicando o sucesso da troca de senha ou o motivo da falha.</returns>
    [AllowAnonymous]
    [HttpPost("password/reset")]
    [ProducesResponseType(typeof(ServiceResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ServiceResponse<bool>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ServiceResponse<bool>), StatusCodes.Status429TooManyRequests)]
    public async Task<IActionResult> ResetPassword(
        [FromBody] ResetPasswordWithTemporaryRequestDto request,
        CancellationToken cancellationToken = default)
    {
        var response = await _dispatcher.SendAsync(
            new ResetPasswordWithTemporaryCommand(request, GetApplicationIp()),
            cancellationToken);
        return StatusCode(response.StatusCode, response);
    }

    /// <summary>
    /// Renova a sessão aplicando rotação de refresh token.
    /// </summary>
    /// <param name="refreshTokenDto">Refresh token atual opcional quando não trafegado via cookie <c>HttpOnly</c>.</param>
    /// <param name="cancellationToken">Token para cancelar a operação assíncrona.</param>
    /// <returns>Envelope com o novo access token e cookie <c>HttpOnly</c> rotacionado.</returns>
    [AllowAnonymous]
    [EnableRateLimiting(ApiRateLimitPolicies.Auth)]
    [HttpPost("refresh")]
    [ProducesResponseType(typeof(ServiceResponse<LoginResponseDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ServiceResponse<LoginResponseDto>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ServiceResponse<LoginResponseDto>), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<IActionResult> Refresh(
        [FromBody(EmptyBodyBehavior = EmptyBodyBehavior.Allow)] RefreshTokenDto? refreshTokenDto = null,
        CancellationToken cancellationToken = default)
    {
        var response = await _dispatcher.SendAsync(
            new RefreshTokenCommand(refreshTokenDto, GetApplicationIp()),
            cancellationToken);
        return StatusCode(response.StatusCode, response);
    }

    /// <summary>
    /// Encerra a sessão atual ou todas as sessões ativas do usuário autenticado.
    /// </summary>
    /// <param name="request">Parâmetros opcionais de revogação do refresh token.</param>
    /// <param name="cancellationToken">Token para cancelar a operação assíncrona.</param>
    /// <returns>Envelope indicando o sucesso do encerramento de sessão.</returns>
    [Authorize]
    [HttpPost("logout")]
    [ProducesResponseType(typeof(ServiceResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ServiceResponse<bool>), StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> Logout(
        [FromBody(EmptyBodyBehavior = EmptyBodyBehavior.Allow)] LogoutRequestDto? request = null,
        CancellationToken cancellationToken = default)
    {
        var userKinkId = UserClaimsHelper.TryGetUserId(User);
        if (userKinkId is null or <= 0)
        {
            return Unauthorized(ServiceResponse<bool>.UnauthorizedResponse(InvalidTokenMessage));
        }

        var response = await _dispatcher.SendAsync(
            new LogoutCommand(userKinkId.Value, request),
            cancellationToken);
        return StatusCode(response.StatusCode, response);
    }

    /// <summary>
    /// Obtém os dados cadastrais públicos do usuário autenticado.
    /// </summary>
    /// <param name="cancellationToken">Token para cancelar a operação assíncrona.</param>
    /// <returns>Envelope com o perfil resumido do usuário autenticado.</returns>
    [Authorize]
    [HttpGet("me")]
    [ProducesResponseType(typeof(ServiceResponse<UserKinkDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ServiceResponse<UserKinkDto>), StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> Me(CancellationToken cancellationToken = default)
    {
        var userKinkId = UserClaimsHelper.TryGetUserId(User);
        if (userKinkId is null or <= 0)
        {
            return Unauthorized(ServiceResponse<UserKinkDto>.UnauthorizedResponse(InvalidTokenMessage));
        }

        var response = await _dispatcher.QueryAsync(
            new GetCurrentUserKinkQuery(userKinkId.Value),
            cancellationToken);
        return StatusCode(response.StatusCode, response);
    }
}
