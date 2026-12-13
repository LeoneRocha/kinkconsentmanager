using System.Security.Claims;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Options;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;
using SmartCoreHub.Core.SDK.Infrastructure.Security.ExternalIdentity;
using KinkConsentManager.Core.Service.Cqrs.Authentication.Commands;
using KinkConsentManager.Core.Service.Cqrs.Authentication.Queries;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Options;
using SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.Security;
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
    private readonly IExternalRedirectCodeStore<ExternalLoginResponseDto> _redirectCodeStore;
    private readonly ApplicationUrlsOptions _urlOptions;
    private readonly IAuthenticationSchemeProvider _schemeProvider;
    private readonly IOptionsMonitor<ExternalIdentityOptions> _externalIdentityOptions;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="AuthController"/>.
    /// </summary>
    /// <param name="dispatcher">Despachante CQRS utilizado para enviar commands e queries.</param>
    /// <param name="redirectCodeStore">Armazenamento temporário de códigos de uso único para o fluxo redirect.</param>
    /// <param name="urlOptions">Opções com a URL pública base do frontend.</param>
    /// <param name="schemeProvider">Provedor de esquemas de autenticação ASP.NET Core.</param>
    /// <param name="externalIdentityOptions">Opções monitoradas dos provedores externos OIDC.</param>
    /// <exception cref="ArgumentNullException">Lançada quando alguma dependência obrigatória for nula.</exception>
    public AuthController(
        IApplicationDispatcher dispatcher,
        IExternalRedirectCodeStore<ExternalLoginResponseDto> redirectCodeStore,
        IOptions<ApplicationUrlsOptions> urlOptions,
        IAuthenticationSchemeProvider schemeProvider,
        IOptionsMonitor<ExternalIdentityOptions> externalIdentityOptions)
    {
        _dispatcher = dispatcher ?? throw new ArgumentNullException(nameof(dispatcher));
        _redirectCodeStore = redirectCodeStore ?? throw new ArgumentNullException(nameof(redirectCodeStore));
        _urlOptions = (urlOptions ?? throw new ArgumentNullException(nameof(urlOptions))).Value;
        _schemeProvider = schemeProvider ?? throw new ArgumentNullException(nameof(schemeProvider));
        _externalIdentityOptions = externalIdentityOptions ?? throw new ArgumentNullException(nameof(externalIdentityOptions));
    }

    /// <summary>
    /// Cadastra um novo usuário na plataforma.
    /// </summary>
    /// <param name="request">Dados cadastrais do novo usuário.</param>
    /// <param name="cancellationToken">Token para cancelar a operação assíncrona.</param>
    /// <returns>Envelope com os dados públicos do usuário criado ou detalhes de erro.</returns>
    /// <response code="201">Usuário cadastrado com conta pendente de ativação por e-mail.</response>
    /// <response code="400">Dados de entrada inválidos.</response>
    /// <response code="409">Login ou e-mail já cadastrado (ativo) ou conta pendente de ativação.</response>
    /// <response code="429">Limite de tentativas excedido.</response>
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
    /// <returns>Envelope com access token, refresh token e perfil do usuário.</returns>
    /// <response code="200">Autenticação concluída com sucesso.</response>
    /// <response code="400">Credenciais ausentes ou em formato inválido.</response>
    /// <response code="401">Credenciais inválidas.</response>
    /// <response code="403">Credenciais válidas, porém a conta ainda não foi ativada por e-mail.</response>
    /// <response code="429">Limite de tentativas excedido.</response>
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
    /// <response code="200">Sessão emitida (conta existente ou criada).</response>
    /// <response code="400">ID token ausente ou maior que o limite.</response>
    /// <response code="401">ID token inválido, expirado ou emitido para outra aplicação.</response>
    /// <response code="403">Conta vinculada inativa.</response>
    /// <response code="404">Provedor desconhecido ou desabilitado.</response>
    /// <response code="429">Limite de tentativas excedido.</response>
    /// <response code="503">Provedor temporariamente indisponível.</response>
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
        if (!ExternalIdentityProviderParser.TryParse(provider, out var parsedProvider))
        {
            parsedProvider = ExternalIdentityProvider.None;
        }

        var response = await _dispatcher.SendAsync(
            new ExternalLoginCommand(parsedProvider, request, GetApplicationIp()),
            cancellationToken);
        return StatusCode(response.StatusCode, response);
    }

    /// <summary>
    /// Lista os provedores de autenticação externa habilitados no ambiente atual.
    /// </summary>
    /// <returns>Lista dos provedores ativos para exibição na tela de login.</returns>
    [AllowAnonymous]
    [HttpGet("external/providers")]
    [ProducesResponseType(typeof(ServiceResponse<ExternalProvidersResponseDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetExternalProviders()
    {
        var providers = new List<ExternalIdentityProvider>();
        var currentOptions = _externalIdentityOptions.CurrentValue;

        if (currentOptions.Get(ExternalIdentityProvider.Google)?.IsUsable == true)
        {
            providers.Add(ExternalIdentityProvider.Google);
        }

        var microsoftScheme = await _schemeProvider.GetSchemeAsync(MicrosoftOidcAuthenticationOptions.SchemeName);
        if (microsoftScheme is not null || currentOptions.Get(ExternalIdentityProvider.Microsoft)?.IsUsable == true)
        {
            providers.Add(ExternalIdentityProvider.Microsoft);
        }

        return Ok(ServiceResponse<ExternalProvidersResponseDto>.Ok(
            new ExternalProvidersResponseDto(providers),
            "Active external providers."));
    }

    /// <summary>
    /// Inicia o fluxo OpenID Connect server-side (Authorization Code + PKCE) para provedores que usam redirecionamento
    /// gerenciado pelo backend (ex.: <c>microsoft</c>).
    /// </summary>
    /// <param name="provider">Nome do provedor (case-insensitive).</param>
    [AllowAnonymous]
    [EnableRateLimiting(ExternalAuthRateLimitOptions.PolicyName)]
    [HttpGet("external/{provider}/challenge")]
    [ProducesResponseType(StatusCodes.Status302Found)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<IActionResult> ExternalLoginChallenge([FromRoute] string provider)
    {
        var signinBaseUrl = BuildSigninBaseUrl();
        if (!ExternalIdentityProviderParser.TryParse(provider, out var parsedProvider) ||
            parsedProvider != ExternalIdentityProvider.Microsoft)
        {
            return Redirect($"{signinBaseUrl}#ext_error=not_supported");
        }

        var scheme = await _schemeProvider.GetSchemeAsync(MicrosoftOidcAuthenticationOptions.SchemeName);
        if (scheme is null)
        {
            return Redirect($"{signinBaseUrl}#ext_error=not_supported");
        }

        var properties = new AuthenticationProperties
        {
            RedirectUri = "/api/v1/auth/external/microsoft/complete"
        };
        return Challenge(properties, MicrosoftOidcAuthenticationOptions.SchemeName);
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
        var signinBaseUrl = BuildSigninBaseUrl();
        if (!ExternalIdentityProviderParser.TryParse(provider, out var parsedProvider) ||
            parsedProvider != ExternalIdentityProvider.Microsoft)
        {
            return Redirect($"{signinBaseUrl}#ext_error=not_supported");
        }

        var authResult = await HttpContext.AuthenticateAsync(MicrosoftOidcAuthenticationOptions.ExternalCookieScheme);
        await HttpContext.SignOutAsync(MicrosoftOidcAuthenticationOptions.ExternalCookieScheme);

        var subject = authResult.Principal?.FindFirst("sub")?.Value
            ?? authResult.Principal?.FindFirst(ClaimTypes.NameIdentifier)?.Value;

        if (!authResult.Succeeded || string.IsNullOrWhiteSpace(subject))
        {
            return Redirect($"{signinBaseUrl}#ext_error=invalid_token");
        }

        var response = await _dispatcher.SendAsync(
            new ExternalPrincipalLoginCommand(parsedProvider, subject, GetApplicationIp()),
            cancellationToken);

        return RedirectToFrontendExternalResult(signinBaseUrl, response);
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
    /// <response code="302">Redireciona para o frontend com código de troca ou erro mapeado.</response>
    /// <response code="429">Limite de tentativas excedido.</response>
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
        var signinBaseUrl = BuildSigninBaseUrl();

        Request.Cookies.TryGetValue(GoogleOidcDefaults.RedirectCsrfCookieName, out var cookieCsrf);
        if (!GoogleOidcDefaults.ValidateRedirectCsrfToken(cookieCsrf, csrfToken))
        {
            return Redirect(ExternalAuthRedirectHelper.BuildErrorRedirectUrl(signinBaseUrl, "csrf_mismatch"));
        }

        if (string.IsNullOrWhiteSpace(credential))
        {
            return Redirect(ExternalAuthRedirectHelper.BuildErrorRedirectUrl(signinBaseUrl, "invalid_token"));
        }

        if (!ExternalIdentityProviderParser.TryParse(provider, out var parsedProvider))
        {
            parsedProvider = ExternalIdentityProvider.None;
        }

        var response = await _dispatcher.SendAsync(
            new ExternalLoginCommand(parsedProvider, new ExternalLoginRequestDto(credential), GetApplicationIp()),
            cancellationToken);

        return RedirectToFrontendExternalResult(signinBaseUrl, response);
    }

    private string BuildSigninBaseUrl() =>
        ExternalAuthRedirectHelper.BuildSigninBaseUrl(_urlOptions.FrontendPublicBaseUrl, ApplicationUrlsOptions.LoginPath);

    private RedirectResult RedirectToFrontendExternalResult(
        string signinBaseUrl,
        ServiceResponse<ExternalLoginResponseDto> response)
    {
        if (response.Success && response.Data is not null)
        {
            var code = _redirectCodeStore.Store(response.Data);
            return Redirect(ExternalAuthRedirectHelper.BuildSuccessRedirectUrl(signinBaseUrl, code));
        }

        var errorCode = ExternalAuthRedirectHelper.MapStatusCodeToErrorCode(response.StatusCode);
        return Redirect(ExternalAuthRedirectHelper.BuildErrorRedirectUrl(signinBaseUrl, errorCode));
    }

    /// <summary>
    /// Troca um código temporário de uso único gerado pelo callback redirect pela sessão autenticada completa.
    /// </summary>
    /// <param name="request">Objeto contendo o código recebido após o redirecionamento.</param>
    /// <returns>Envelope com os tokens JWT da sessão emitida.</returns>
    /// <response code="200">Sessão emitida com sucesso.</response>
    /// <response code="401">Código ausente, inválido ou expirado.</response>
    /// <response code="429">Limite de tentativas excedido.</response>
    [AllowAnonymous]
    [EnableRateLimiting(ExternalAuthRateLimitOptions.PolicyName)]
    [HttpPost("external/exchange")]
    [ProducesResponseType(typeof(ServiceResponse<ExternalLoginResponseDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ServiceResponse<ExternalLoginResponseDto>), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public IActionResult ExchangeExternalCode([FromBody] ExternalRedirectExchangeRequestDto? request)
    {
        if (request is null ||
            string.IsNullOrWhiteSpace(request.Code) ||
            !_redirectCodeStore.TryConsume(request.Code.Trim(), out var session) ||
            session is null)
        {
            return StatusCode(
                StatusCodes.Status401Unauthorized,
                ServiceResponse<ExternalLoginResponseDto>.UnauthorizedResponse("External sign-in code is invalid or expired."));
        }

        return Ok(ServiceResponse<ExternalLoginResponseDto>.Ok(session, "Signed in successfully."));
    }

    /// <summary>
    /// Ativa a conta a partir do token de ativação recebido por e-mail.
    /// </summary>
    /// <param name="request">Token de ativação em texto cru.</param>
    /// <param name="cancellationToken">Token para cancelar a operação assíncrona.</param>
    /// <returns>Envelope indicando o sucesso da ativação ou o motivo da falha.</returns>
    /// <response code="200">Conta ativada com sucesso.</response>
    /// <response code="400">Token ausente, inválido ou expirado.</response>
    /// <response code="429">Limite de tentativas excedido.</response>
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
    /// <response code="200">Solicitação aceita.</response>
    /// <response code="400">E-mail ausente ou em formato inválido.</response>
    /// <response code="429">Limite de tentativas excedido.</response>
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
    /// <response code="200">Solicitação aceita.</response>
    /// <response code="400">E-mail ausente ou em formato inválido.</response>
    /// <response code="429">Limite de tentativas excedido.</response>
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
    /// <response code="200">Senha alterada com sucesso.</response>
    /// <response code="400">Dados inválidos, senha temporária inválida ou expirada.</response>
    /// <response code="429">Limite de tentativas excedido.</response>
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
    /// <param name="refreshTokenDto">Refresh token atual a ser rotacionado.</param>
    /// <param name="cancellationToken">Token para cancelar a operação assíncrona.</param>
    /// <returns>Envelope com o novo par de tokens da sessão.</returns>
    /// <response code="200">Sessão renovada com sucesso.</response>
    /// <response code="400">Refresh token ausente ou em formato inválido.</response>
    /// <response code="401">Refresh token inválido, expirado ou reutilizado.</response>
    /// <response code="429">Limite de tentativas excedido.</response>
    [AllowAnonymous]
    [EnableRateLimiting(ApiRateLimitPolicies.Auth)]
    [HttpPost("refresh")]
    [ProducesResponseType(typeof(ServiceResponse<LoginResponseDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ServiceResponse<LoginResponseDto>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ServiceResponse<LoginResponseDto>), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<IActionResult> Refresh(
        [FromBody] RefreshTokenDto refreshTokenDto,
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
    /// <response code="200">Sessão encerrada com sucesso.</response>
    /// <response code="401">Token de autenticação ausente ou inválido.</response>
    [Authorize]
    [HttpPost("logout")]
    [ProducesResponseType(typeof(ServiceResponse<bool>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ServiceResponse<bool>), StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> Logout(
        [FromBody] LogoutRequestDto? request = null,
        CancellationToken cancellationToken = default)
    {
        var userKinkId = UserClaimsHelper.TryGetUserId(User);
        if (userKinkId is null or <= 0)
        {
            return Unauthorized(ServiceResponse<bool>.UnauthorizedResponse(InvalidTokenMessage));
        }

        var logoutRequest = request ?? new LogoutRequestDto(null);
        var response = await _dispatcher.SendAsync(
            new LogoutCommand(userKinkId.Value, logoutRequest),
            cancellationToken);

        return StatusCode(response.StatusCode, response);
    }

    /// <summary>
    /// Obtém os dados cadastrais públicos do usuário autenticado.
    /// </summary>
    /// <param name="cancellationToken">Token para cancelar a operação assíncrona.</param>
    /// <returns>Envelope com o perfil resumido do usuário autenticado.</returns>
    /// <response code="200">Perfil do usuário obtido com sucesso.</response>
    /// <response code="401">Token de autenticação ausente ou inválido.</response>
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
