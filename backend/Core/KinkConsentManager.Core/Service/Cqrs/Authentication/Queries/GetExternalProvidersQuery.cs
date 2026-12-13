using KinkConsentManager.Core.Domain.DTOs.Authentication;
using Microsoft.AspNetCore.Authentication;
using Microsoft.Extensions.Options;
using SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;
using SmartCoreHub.Core.SDK.Infrastructure.Security.ExternalIdentity;

namespace KinkConsentManager.Core.Service.Cqrs.Authentication.Queries;

/// <summary>
/// Consulta CQRS que lista os provedores de autenticação externa habilitados no ambiente atual.
/// </summary>
public sealed record GetExternalProvidersQuery : IQuery<ExternalProvidersResponseDto>;

/// <summary>
/// Handler responsável por consultar as opções monitoradas e esquemas OIDC ativos para <see cref="GetExternalProvidersQuery"/>.
/// </summary>
public sealed class GetExternalProvidersQueryHandler : IQueryHandler<GetExternalProvidersQuery, ExternalProvidersResponseDto>
{
    private readonly IOptionsMonitor<ExternalIdentityOptions> _externalIdentityOptions;
    private readonly IAuthenticationSchemeProvider _schemeProvider;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="GetExternalProvidersQueryHandler"/>.
    /// </summary>
    public GetExternalProvidersQueryHandler(
        IOptionsMonitor<ExternalIdentityOptions> externalIdentityOptions,
        IAuthenticationSchemeProvider schemeProvider)
    {
        _externalIdentityOptions = externalIdentityOptions ?? throw new ArgumentNullException(nameof(externalIdentityOptions));
        _schemeProvider = schemeProvider ?? throw new ArgumentNullException(nameof(schemeProvider));
    }

    /// <inheritdoc />
    public async Task<ServiceResponse<ExternalProvidersResponseDto>> HandleAsync(
        GetExternalProvidersQuery query,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(query);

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

        return ServiceResponse<ExternalProvidersResponseDto>.Ok(
            new ExternalProvidersResponseDto(providers),
            "Active external providers.");
    }
}
