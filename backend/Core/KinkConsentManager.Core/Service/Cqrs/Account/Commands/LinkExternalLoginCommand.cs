using KinkConsentManager.Core.Domain.DTOs.Account;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Security.ExternalIdentity;
using SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;

namespace KinkConsentManager.Core.Service.Cqrs.Account.Commands;

/// <summary>
/// Comando CQRS para vincular uma identidade externa à conta autenticada.
/// </summary>
/// <param name="UserKinkId">Identificador do usuário autenticado.</param>
/// <param name="Provider">Provedor externo.</param>
/// <param name="Request">ID token emitido pelo provedor.</param>
public sealed record LinkExternalLoginCommand(
    long UserKinkId,
    ExternalIdentityProvider Provider,
    LinkExternalLoginRequestDto Request) : ICommand<UserKinkDto>;

/// <summary>
/// Handler responsável por executar <see cref="LinkExternalLoginCommand"/> via <see cref="IExternalLoginAccountService"/>.
/// </summary>
public sealed class LinkExternalLoginCommandHandler : ICommandHandler<LinkExternalLoginCommand, UserKinkDto>
{
    private readonly IExternalLoginAccountService _service;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="LinkExternalLoginCommandHandler"/>.
    /// </summary>
    public LinkExternalLoginCommandHandler(IExternalLoginAccountService service)
    {
        _service = service ?? throw new ArgumentNullException(nameof(service));
    }

    /// <inheritdoc />
    public Task<ServiceResponse<UserKinkDto>> HandleAsync(
        LinkExternalLoginCommand command,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(command);
        return _service.LinkAsync(command.UserKinkId, command.Provider, command.Request, cancellationToken);
    }
}
