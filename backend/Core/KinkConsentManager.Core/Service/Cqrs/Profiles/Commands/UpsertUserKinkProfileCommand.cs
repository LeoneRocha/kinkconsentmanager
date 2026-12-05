using KinkConsentManager.Core.Domain.DTOs.Profiles;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;

namespace KinkConsentManager.Core.Service.Cqrs.Profiles.Commands;

/// <summary>
/// Comando CQRS para criação ou atualização (upsert) do perfil do usuário autenticado.
/// </summary>
/// <param name="UserKinkId">Identificador do usuário autenticado.</param>
/// <param name="Request">Dados do perfil a persistir.</param>
public sealed record UpsertUserKinkProfileCommand(
    long UserKinkId,
    UpsertUserKinkProfileRequestDto Request) : ICommand<UserKinkProfileDto>;

/// <summary>
/// Handler responsável por executar <see cref="UpsertUserKinkProfileCommand"/> via <see cref="IUserKinkProfileService"/>.
/// </summary>
public sealed class UpsertUserKinkProfileCommandHandler
    : ICommandHandler<UpsertUserKinkProfileCommand, UserKinkProfileDto>
{
    private readonly IUserKinkProfileService _profileService;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="UpsertUserKinkProfileCommandHandler"/>.
    /// </summary>
    public UpsertUserKinkProfileCommandHandler(IUserKinkProfileService profileService)
    {
        _profileService = profileService ?? throw new ArgumentNullException(nameof(profileService));
    }

    /// <inheritdoc />
    public Task<ServiceResponse<UserKinkProfileDto>> HandleAsync(
        UpsertUserKinkProfileCommand command,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(command);
        return _profileService.UpsertAsync(command.UserKinkId, command.Request, cancellationToken);
    }
}
