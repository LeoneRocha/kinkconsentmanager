using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Security.ExternalIdentity;
using SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;

namespace KinkConsentManager.Core.Service.Cqrs.Account.Commands;

/// <summary>
/// Comando CQRS para desvincular uma identidade externa da conta autenticada.
/// </summary>
/// <param name="UserKinkId">Identificador do usuário autenticado.</param>
/// <param name="Provider">Provedor externo.</param>
/// <param name="CurrentRefreshToken">Refresh token da sessão atual (preservado na revogação), quando informado.</param>
public sealed record UnlinkExternalLoginCommand(
    long UserKinkId,
    ExternalIdentityProvider Provider,
    string? CurrentRefreshToken = null) : ICommand<UserKinkDto>
{
    /// <inheritdoc />
    public override string ToString() => $"UnlinkExternalLoginCommand {{ UserKinkId = {UserKinkId}, Provider = {Provider} }}";
}

/// <summary>
/// Handler responsável por executar <see cref="UnlinkExternalLoginCommand"/> via <see cref="IExternalLoginAccountService"/>.
/// </summary>
public sealed class UnlinkExternalLoginCommandHandler : ICommandHandler<UnlinkExternalLoginCommand, UserKinkDto>
{
    private readonly IExternalLoginAccountService _service;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="UnlinkExternalLoginCommandHandler"/>.
    /// </summary>
    public UnlinkExternalLoginCommandHandler(IExternalLoginAccountService service)
    {
        _service = service ?? throw new ArgumentNullException(nameof(service));
    }

    /// <inheritdoc />
    public Task<ServiceResponse<UserKinkDto>> HandleAsync(
        UnlinkExternalLoginCommand command,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(command);
        return _service.UnlinkAsync(command.UserKinkId, command.Provider, command.CurrentRefreshToken, cancellationToken);
    }
}
