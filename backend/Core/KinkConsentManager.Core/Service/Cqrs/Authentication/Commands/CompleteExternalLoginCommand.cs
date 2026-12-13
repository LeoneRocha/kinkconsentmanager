using System.Security.Claims;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Options;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Options;
using SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;
using SmartCoreHub.Core.SDK.Infrastructure.Security.ExternalIdentity;

namespace KinkConsentManager.Core.Service.Cqrs.Authentication.Commands;

/// <summary>
/// Comando CQRS para concluir o fluxo OIDC server-side (ex.: Microsoft) e gerar a URL de redirecionamento ao frontend.
/// </summary>
/// <param name="Provider">Nome do provedor informado na rota.</param>
/// <param name="RemoteIp">Endereço IP de origem do cliente, quando disponível.</param>
public sealed record CompleteExternalLoginCommand(string Provider, string? RemoteIp = null)
    : ICommand<string>;

/// <summary>
/// Handler responsável por autenticar o cookie externo temporário do middleware, limpar o cookie intermediário,
/// autenticar o principal validado e devolver a URL final com <c>#ext_code</c> ou <c>#ext_error</c>.
/// </summary>
public sealed class CompleteExternalLoginCommandHandler : ICommandHandler<CompleteExternalLoginCommand, string>
{
    private readonly IHttpContextAccessor _httpContextAccessor;
    private readonly IExternalAuthenticationService _externalAuthenticationService;
    private readonly IExternalRedirectCodeStore<ExternalLoginResponseDto> _redirectCodeStore;
    private readonly ApplicationUrlsOptions _urlOptions;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="CompleteExternalLoginCommandHandler"/>.
    /// </summary>
    public CompleteExternalLoginCommandHandler(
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
        CompleteExternalLoginCommand command,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(command);

        var signinBaseUrl = ExternalAuthCallbackRedirectHelper.BuildSigninBaseUrl(_urlOptions);
        if (!ExternalIdentityProviderParser.TryParse(command.Provider, out var parsedProvider) ||
            parsedProvider != ExternalIdentityProvider.Microsoft)
        {
            return ServiceResponse<string>.Ok($"{signinBaseUrl}#ext_error=not_supported");
        }

        var httpContext = _httpContextAccessor.HttpContext;
        if (httpContext is null)
        {
            return ServiceResponse<string>.Ok($"{signinBaseUrl}#ext_error=invalid_token");
        }

        var authResult = await httpContext.AuthenticateAsync(MicrosoftOidcAuthenticationOptions.ExternalCookieScheme);
        await httpContext.SignOutAsync(MicrosoftOidcAuthenticationOptions.ExternalCookieScheme);

        var subject = authResult.Principal?.FindFirst("sub")?.Value
            ?? authResult.Principal?.FindFirst(ClaimTypes.NameIdentifier)?.Value;

        if (!authResult.Succeeded || string.IsNullOrWhiteSpace(subject))
        {
            return ServiceResponse<string>.Ok($"{signinBaseUrl}#ext_error=invalid_token");
        }

        var principal = new ExternalIdentityPrincipal(parsedProvider, subject, DateTimeOffset.UtcNow);
        var authResponse = await _externalAuthenticationService.LoginWithValidatedPrincipalAsync(
            principal,
            command.RemoteIp,
            cancellationToken);

        return ExternalAuthCallbackRedirectHelper.BuildOutcomeResponse(
            signinBaseUrl,
            _redirectCodeStore,
            authResponse);
    }
}
