using KinkConsentManager.Core.Domain.DTOs.Profiles;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;

namespace KinkConsentManager.Core.Service.Cqrs.Profiles.Queries;

/// <summary>
/// Consulta CQRS para obtenção do perfil do usuário autenticado.
/// </summary>
/// <param name="UserKinkId">Identificador do usuário autenticado.</param>
public sealed record GetUserKinkProfileQuery(long UserKinkId) : IQuery<UserKinkProfileDto>;

/// <summary>
/// Handler responsável por executar <see cref="GetUserKinkProfileQuery"/> via <see cref="IUserKinkProfileService"/>.
/// </summary>
public sealed class GetUserKinkProfileQueryHandler
    : IQueryHandler<GetUserKinkProfileQuery, UserKinkProfileDto>
{
    private readonly IUserKinkProfileService _profileService;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="GetUserKinkProfileQueryHandler"/>.
    /// </summary>
    public GetUserKinkProfileQueryHandler(IUserKinkProfileService profileService)
    {
        _profileService = profileService ?? throw new ArgumentNullException(nameof(profileService));
    }

    /// <inheritdoc />
    public Task<ServiceResponse<UserKinkProfileDto>> HandleAsync(
        GetUserKinkProfileQuery query,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(query);
        return _profileService.GetAsync(query.UserKinkId, cancellationToken);
    }
}
