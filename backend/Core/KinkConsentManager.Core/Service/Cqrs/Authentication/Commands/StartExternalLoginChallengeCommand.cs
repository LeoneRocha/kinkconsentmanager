using KinkConsentManager.Core.Domain.Options;
using Microsoft.AspNetCore.Authentication;
using Microsoft.Extensions.Options;
using SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;
using SmartCoreHub.Core.SDK.Infrastructure.Security.ExternalIdentity;

namespace KinkConsentManager.Core.Service.Cqrs.Authentication.Commands;

/// <summary>
/// Resultado da preparação de um desafio OIDC server-side (Challenge ou redirecionamento de erro).
/// </summary>
/// <param name="ShouldChallenge">Indica se a API deve iniciar <c>ChallengeResult</c>.</param>
/// <param name="SchemeName">Esquema ASP.NET Core do provedor OIDC, quando aplicável.</param>
/// <param name="RedirectUri">URI de retorno pós-autenticação OIDC.</param>
/// <param name="FallbackRedirectUrl">URL de redirecionamento de erro quando o provedor não estiver disponível.</param>
public sealed record ExternalAuthChallengeResultDto(
    bool ShouldChallenge,
    string? SchemeName = null,
    string? RedirectUri = null,
    string? FallbackRedirectUrl = null);

/// <summary>
/// Comando CQRS para preparar o fluxo OpenID Connect server-side de provedores com redirecionamento gerenciado.
/// </summary>
/// <param name="Provider">Nome do provedor informado na rota.</param>
public sealed record StartExternalLoginChallengeCommand(string Provider)
    : ICommand<ExternalAuthChallengeResultDto>;

/// <summary>
/// Handler responsável por validar o provedor OIDC e resolver os parâmetros de challenge ou redirecionamento de fallback.
/// </summary>
public sealed class StartExternalLoginChallengeCommandHandler
    : ICommandHandler<StartExternalLoginChallengeCommand, ExternalAuthChallengeResultDto>
{
    private const string MicrosoftCompleteCallbackUri = "/api/v1/auth/external/microsoft/complete";

    private readonly ApplicationUrlsOptions _urlOptions;
    private readonly IAuthenticationSchemeProvider _schemeProvider;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="StartExternalLoginChallengeCommandHandler"/>.
    /// </summary>
    public StartExternalLoginChallengeCommandHandler(
        IOptions<ApplicationUrlsOptions> urlOptions,
        IAuthenticationSchemeProvider schemeProvider)
    {
        _urlOptions = (urlOptions ?? throw new ArgumentNullException(nameof(urlOptions))).Value;
        _schemeProvider = schemeProvider ?? throw new ArgumentNullException(nameof(schemeProvider));
    }

    /// <inheritdoc />
    public async Task<ServiceResponse<ExternalAuthChallengeResultDto>> HandleAsync(
        StartExternalLoginChallengeCommand command,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(command);

        var signinBaseUrl = ExternalAuthCallbackRedirectHelper.BuildSigninBaseUrl(_urlOptions);
        if (!ExternalIdentityProviderParser.TryParse(command.Provider, out var parsedProvider) ||
            parsedProvider != ExternalIdentityProvider.Microsoft)
        {
            return ServiceResponse<ExternalAuthChallengeResultDto>.Ok(
                new ExternalAuthChallengeResultDto(false, FallbackRedirectUrl: $"{signinBaseUrl}#ext_error=not_supported"));
        }

        var scheme = await _schemeProvider.GetSchemeAsync(MicrosoftOidcAuthenticationOptions.SchemeName);
        if (scheme is null)
        {
            return ServiceResponse<ExternalAuthChallengeResultDto>.Ok(
                new ExternalAuthChallengeResultDto(false, FallbackRedirectUrl: $"{signinBaseUrl}#ext_error=not_supported"));
        }

        return ServiceResponse<ExternalAuthChallengeResultDto>.Ok(
            new ExternalAuthChallengeResultDto(
                ShouldChallenge: true,
                SchemeName: MicrosoftOidcAuthenticationOptions.SchemeName,
                RedirectUri: MicrosoftCompleteCallbackUri));
    }
}
