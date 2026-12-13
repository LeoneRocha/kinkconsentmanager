using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Options;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Options;
using SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;
using SmartCoreHub.Core.SDK.Infrastructure.Security.ExternalIdentity;

namespace KinkConsentManager.Core.Service.Cqrs.Authentication.Commands;

/// <summary>
/// Comando CQRS para processar o callback de formulário OIDC (<c>ux_mode: 'redirect'</c>)
/// e gerar a URL de redirecionamento para o frontend.
/// </summary>
/// <param name="Provider">Nome do provedor informado na rota.</param>
/// <param name="Credential">ID token recebido no formulário (<c>credential</c>).</param>
/// <param name="CsrfToken">Token CSRF recebido no formulário (<c>g_csrf_token</c>).</param>
/// <param name="RemoteIp">Endereço IP de origem do cliente, quando disponível.</param>
public sealed record HandleExternalLoginCallbackCommand(
    string Provider,
    string? Credential,
    string? CsrfToken,
    string? RemoteIp = null) : ICommand<string>;

/// <summary>
/// Handler responsável por validar o token CSRF double-submit, validar o ID token via
/// <see cref="IExternalAuthenticationService"/> e gerar a URL final com <c>#ext_code</c> ou <c>#ext_error</c>.
/// </summary>
public sealed class HandleExternalLoginCallbackCommandHandler : ICommandHandler<HandleExternalLoginCallbackCommand, string>
{
    private readonly IHttpContextAccessor _httpContextAccessor;
    private readonly IExternalAuthenticationService _externalAuthenticationService;
    private readonly IExternalRedirectCodeStore<ExternalLoginResponseDto> _redirectCodeStore;
    private readonly ApplicationUrlsOptions _urlOptions;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="HandleExternalLoginCallbackCommandHandler"/>.
    /// </summary>
    public HandleExternalLoginCallbackCommandHandler(
        IHttpContextAccessor httpContextAccessor,
        IExternalAuthenticationService externalAuthenticationService,
        IExternalRedirectCodeStore<ExternalLoginResponseDto> redirectCodeStore,
        IOptions<ApplicationUrlsOptions> urlOptions)
    {
        _httpContextAccessor = httpContextAccessor ?? throw new ArgumentNullException(nameof(httpContextAccessor));
        _externalAuthenticationService = externalAuthenticationService
            ?? throw new ArgumentNullException(nameof(externalAuthenticationService));
        _redirectCodeStore = redirectCodeStore ?? throw new ArgumentNullException(nameof(redirectCodeStore));
        _urlOptions = (urlOptions ?? throw new ArgumentNullException(nameof(urlOptions))).Value;
    }

    /// <inheritdoc />
    public async Task<ServiceResponse<string>> HandleAsync(
        HandleExternalLoginCallbackCommand command,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(command);

        var signinBaseUrl = ExternalAuthCallbackRedirectHelper.BuildSigninBaseUrl(_urlOptions);
        string? cookieCsrf = null;
        _httpContextAccessor.HttpContext?.Request.Cookies.TryGetValue(
            GoogleOidcDefaults.RedirectCsrfCookieName,
            out cookieCsrf);

        if (!GoogleOidcDefaults.ValidateRedirectCsrfToken(cookieCsrf, command.CsrfToken))
        {
            return ServiceResponse<string>.Ok(
                ExternalAuthRedirectHelper.BuildErrorRedirectUrl(signinBaseUrl, "csrf_mismatch"));
        }

        if (string.IsNullOrWhiteSpace(command.Credential))
        {
            return ServiceResponse<string>.Ok(
                ExternalAuthRedirectHelper.BuildErrorRedirectUrl(signinBaseUrl, "invalid_token"));
        }

        var parsedProvider = ExternalIdentityProviderParser.TryParse(command.Provider, out var resolvedProvider)
            ? resolvedProvider
            : ExternalIdentityProvider.None;

        var authResponse = await _externalAuthenticationService.LoginAsync(
            parsedProvider,
            new ExternalLoginRequestDto(command.Credential),
            command.RemoteIp,
            cancellationToken);

        return ExternalAuthCallbackRedirectHelper.BuildOutcomeResponse(
            signinBaseUrl,
            _redirectCodeStore,
            authResponse);
    }
}
