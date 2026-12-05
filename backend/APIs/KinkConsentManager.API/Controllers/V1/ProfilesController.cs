using KinkConsentManager.Core.Domain.DTOs.Profiles;
using KinkConsentManager.Core.Service.Cqrs.Profiles.Commands;
using KinkConsentManager.Core.Service.Cqrs.Profiles.Queries;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.Security;
using SmartCoreHub.Core.SDK.Service.API.Generic;

namespace KinkConsentManager.API.Controllers.V1;

/// <summary>
/// Controlador v1 responsável pela leitura e upsert do perfil do usuário autenticado.
/// </summary>
[Authorize]
[Route("api/v1/profile")]
[Produces("application/json")]
public sealed class ProfilesController : BaseApiController
{
    private readonly IApplicationDispatcher _dispatcher;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="ProfilesController"/>.
    /// </summary>
    /// <param name="dispatcher">Despachante CQRS utilizado para enviar commands e queries.</param>
    public ProfilesController(IApplicationDispatcher dispatcher)
    {
        _dispatcher = dispatcher ?? throw new ArgumentNullException(nameof(dispatcher));
    }

    /// <summary>
    /// Recupera o perfil pertencente ao usuário autenticado.
    /// </summary>
    /// <param name="cancellationToken">Token para cancelar a operação assíncrona.</param>
    /// <returns>Envelope com os dados do perfil ou 404 caso ainda não exista.</returns>
    [HttpGet]
    [ProducesResponseType(typeof(ServiceResponse<UserKinkProfileDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ServiceResponse<UserKinkProfileDto>), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ServiceResponse<UserKinkProfileDto>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Get(CancellationToken cancellationToken = default)
    {
        var userKinkId = UserClaimsHelper.TryGetUserId(User).GetValueOrDefault();

        var response = await _dispatcher.QueryAsync(
            new GetUserKinkProfileQuery(userKinkId),
            cancellationToken);

        return StatusCode(response.StatusCode, response);
    }

    /// <summary>
    /// Cria ou atualiza (upsert) o perfil do usuário autenticado.
    /// </summary>
    /// <param name="request">Payload achatado com preferências do perfil.</param>
    /// <param name="cancellationToken">Token para cancelar a operação assíncrona.</param>
    /// <returns>Envelope com o estado atualizado do perfil persistido.</returns>
    [HttpPut]
    [ProducesResponseType(typeof(ServiceResponse<UserKinkProfileDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ServiceResponse<UserKinkProfileDto>), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ServiceResponse<UserKinkProfileDto>), StatusCodes.Status422UnprocessableEntity)]
    public async Task<IActionResult> Upsert(
        [FromBody] UpsertUserKinkProfileRequestDto request,
        CancellationToken cancellationToken = default)
    {
        var userKinkId = UserClaimsHelper.TryGetUserId(User).GetValueOrDefault();

        var response = await _dispatcher.SendAsync(
            new UpsertUserKinkProfileCommand(userKinkId, request),
            cancellationToken);

        return StatusCode(response.StatusCode, response);
    }
}
