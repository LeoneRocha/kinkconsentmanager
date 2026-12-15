using KinkConsentManager.API.Controllers.Support;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Options;
using KinkConsentManager.Core.Service.Cqrs.Checklists.Queries;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Service.API.Generic;

namespace KinkConsentManager.API.Controllers.V1;

/// <summary>
/// Controlador v1 público responsável pela consulta Zero-PII de checklists compartilhados por token GUID.
/// </summary>
[AllowAnonymous]
[Route("api/v1/shared-checklists")]
[Produces("application/json")]
public sealed class SharedChecklistsController : BaseApiController
{
    private readonly IApplicationDispatcher _dispatcher;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="SharedChecklistsController"/>.
    /// </summary>
    /// <param name="dispatcher">Despachante CQRS utilizado para enviar queries.</param>
    public SharedChecklistsController(IApplicationDispatcher dispatcher)
    {
        _dispatcher = dispatcher ?? throw new ArgumentNullException(nameof(dispatcher));
    }

    /// <summary>
    /// Recupera o checklist completo e compartilhado correspondente ao token público informado.
    /// </summary>
    /// <param name="token">Token GUID opaco de compartilhamento.</param>
    /// <param name="cancellationToken">Token para cancelar a operação assíncrona.</param>
    /// <returns>Envelope Zero-PII com as respostas descriptografadas ou 404 uniforme.</returns>
    /// <response code="200">Checklist compartilhado recuperado com sucesso.</response>
    /// <response code="404">Link inválido, revogado, incompleto ou inexistente.</response>
    /// <response code="429">Limite de consultas excedido.</response>
    [EnableRateLimiting(ApiRateLimitPolicies.SharedPublic)]
    [HttpGet("{token:guid}")]
    [ProducesResponseType(typeof(ServiceResponse<SharedChecklistPublicDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ServiceResponse<SharedChecklistPublicDto>), StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<IActionResult> GetByToken(
        [FromRoute] Guid token,
        CancellationToken cancellationToken = default)
    {
        var response = await _dispatcher.QueryAsync(
            new GetSharedChecklistByTokenQuery(token, ChecklistAnswersFormatHeader.Parse(Request, allowNumeric: false)),
            cancellationToken);

        return StatusCode(response.StatusCode, response);
    }
}
