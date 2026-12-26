using System.Diagnostics.CodeAnalysis;
using System.Globalization;
using System.Text.Json;
using KinkConsentManager.Core.Domain.DTOs.Contact;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Options;
using KinkConsentManager.Core.Service.Cqrs.Contact.Commands;
using KinkConsentManager.Core.Service.Cqrs.Contact.Queries;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Options;
using SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Localization;
using SmartCoreHub.Core.SDK.Domain.Security;
using SmartCoreHub.Core.SDK.Service.API.Generic;

namespace KinkConsentManager.API.Controllers.V1;

/// <summary>
/// Controlador v1 do formulário público de contato (desafio anti-bot e envio).
/// A mensagem segue como texto simples. Imagens ficam desativadas até o SmartCoreHub aceitar anexo.
/// </summary>
[AllowAnonymous]
[Route("api/v1/contact")]
[Produces("application/json")]
public sealed class ContactController : BaseApiController
{
    private const long MaxRequestBodyBytes = 1_048_576; // 1 MB
    private const int MaxPayloadJsonBytes = 65_536; // 64 KB

    private readonly IApplicationDispatcher _dispatcher;
    private readonly IOptions<JsonOptions> _jsonOptions;
    private readonly IOptions<ContactSupportOptions> _contactOptions;
    private readonly IValidationMessageService _messages;

    /// <summary>Inicializa uma nova instância de <see cref="ContactController"/>.</summary>
    public ContactController(
        IApplicationDispatcher dispatcher,
        IOptions<JsonOptions> jsonOptions,
        IOptions<ContactSupportOptions> contactOptions,
        IValidationMessageService messages)
    {
        _dispatcher = dispatcher ?? throw new ArgumentNullException(nameof(dispatcher));
        _jsonOptions = jsonOptions ?? throw new ArgumentNullException(nameof(jsonOptions));
        _contactOptions = contactOptions ?? throw new ArgumentNullException(nameof(contactOptions));
        _messages = messages ?? throw new ArgumentNullException(nameof(messages));
    }

    /// <summary>Emite um desafio de prova de trabalho (SHA-256) assinado com HMAC.</summary>
    [EnableRateLimiting(ApiRateLimitPolicies.ContactChallenge)]
    [HttpGet("challenge")]
    [ProducesResponseType(typeof(ServiceResponse<ContactChallengeResponseDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public async Task<IActionResult> IssueChallenge(CancellationToken cancellationToken = default)
    {
        Response.Headers.CacheControl = "no-store";
        var response = await _dispatcher.QueryAsync(new IssueContactChallengeQuery(), cancellationToken);
        return StatusCode(response.StatusCode, response);
    }

    /// <summary>Recebe e despacha uma mensagem do formulário de contato (multipart/form-data até 1 MB).</summary>
    [EnableRateLimiting(ApiRateLimitPolicies.ContactSubmit)]
    [RequestSizeLimit(MaxRequestBodyBytes)]
    [Consumes("multipart/form-data")]
    [HttpPost]
    [ProducesResponseType(typeof(ServiceResponse<ContactSubmissionResultDto>), StatusCodes.Status202Accepted)]
    [ProducesResponseType(typeof(ServiceResponse<ContactSubmissionResultDto>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status413PayloadTooLarge)]
    [ProducesResponseType(typeof(ServiceResponse<ContactSubmissionResultDto>), StatusCodes.Status429TooManyRequests)]
    [ProducesResponseType(typeof(ServiceResponse<ContactSubmissionResultDto>), StatusCodes.Status503ServiceUnavailable)]
    public async Task<IActionResult> Submit(
        [FromForm(Name = "payload")] string? payloadJson,
        [FromForm(Name = "images")] List<IFormFile>? images,
        CancellationToken cancellationToken = default)
    {
        if (!TryParsePayload(payloadJson, out var requestDto, out var payloadError))
        {
            return payloadError;
        }

        var (rawImages, imagesError) = await ReadImagesAsync(images, cancellationToken);
        if (imagesError is not null)
        {
            return imagesError;
        }

        var senderCulture = CultureInfo.CurrentUICulture.Name;
        var userId = UserClaimsHelper.TryGetUserId(User);

        var response = await _dispatcher.SendAsync(
            new SubmitContactCommand(
                requestDto,
                rawImages,
                // Só o IP da conexão (já resolvido por ForwardedHeaders): nenhum cabeçalho do cliente define a origem.
                HttpContext.Connection.RemoteIpAddress?.ToString(),
                userId,
                senderCulture),
            cancellationToken);

        ApplyRetryAfterHeader(response);

        return StatusCode(response.StatusCode, response);
    }

    private bool TryParsePayload(
        string? payloadJson,
        [NotNullWhen(true)] out ContactSubmissionRequestDto? requestDto,
        [NotNullWhen(false)] out ObjectResult? error)
    {
        requestDto = null;
        error = null;

        if (string.IsNullOrWhiteSpace(payloadJson))
        {
            error = BadRequestPayload(ContactMessageKeys.PayloadInvalid, ContactErrorCodes.PayloadInvalid, "The submitted form data is invalid.");
            return false;
        }

        if (System.Text.Encoding.UTF8.GetByteCount(payloadJson) > MaxPayloadJsonBytes)
        {
            error = BadRequestPayload(ContactMessageKeys.PayloadTooLarge, ContactErrorCodes.PayloadTooLarge, "The message is too large to send.", StatusCodes.Status413PayloadTooLarge);
            return false;
        }

        try
        {
            requestDto = JsonSerializer.Deserialize<ContactSubmissionRequestDto>(
                payloadJson,
                _jsonOptions.Value.JsonSerializerOptions);
        }
        catch (JsonException)
        {
            error = BadRequestPayload(ContactMessageKeys.PayloadInvalid, ContactErrorCodes.PayloadInvalid, "The submitted form data is invalid.");
            return false;
        }

        if (requestDto is null)
        {
            error = BadRequestPayload(ContactMessageKeys.PayloadInvalid, ContactErrorCodes.PayloadInvalid, "The submitted form data is invalid.");
            return false;
        }

        return true;
    }

    private async Task<(List<ContactRawImage> Images, ObjectResult? Error)> ReadImagesAsync(
        List<IFormFile>? images,
        CancellationToken cancellationToken)
    {
        var rawImages = new List<ContactRawImage>();
        if (images is not { Count: > 0 })
        {
            return (rawImages, null);
        }

        if (!_contactOptions.Value.Images.Enabled)
        {
            return (rawImages, BadRequestPayload(ContactMessageKeys.ImagesDisabled, ContactErrorCodes.ImagesDisabled, "Image attachments are currently disabled."));
        }

        var maxTotalBytes = _contactOptions.Value.Images.MaxTotalBytes;
        long readBytes = 0;

        for (var i = 0; i < images.Count; i++)
        {
            var file = images[i];
            if (file is null || file.Length == 0)
            {
                return (rawImages, BadRequestPayload(ContactMessageKeys.ImageInvalid, ContactErrorCodes.ImageInvalid, "One of the attached images is invalid or does not match the references in the message."));
            }

            readBytes += file.Length;
            if (readBytes > maxTotalBytes)
            {
                return (rawImages, BadRequestPayload(ContactMessageKeys.ImageLimit, ContactErrorCodes.ImageLimit, "You exceeded the maximum number or total size of attached images."));
            }

            await using var memoryStream = new MemoryStream((int)Math.Min(file.Length, maxTotalBytes + 1));
            await file.CopyToAsync(memoryStream, cancellationToken);
            rawImages.Add(new ContactRawImage(i + 1, string.Empty, memoryStream.ToArray()));
        }

        return (rawImages, null);
    }

    private void ApplyRetryAfterHeader(ServiceResponse<ContactSubmissionResultDto> response)
    {
        if (response.StatusCode == StatusCodes.Status429TooManyRequests &&
            response.Data?.RetryAfterSeconds is int retryAfter && retryAfter > 0)
        {
            Response.Headers.RetryAfter = retryAfter.ToString(CultureInfo.InvariantCulture);
        }
    }

    private ObjectResult BadRequestPayload(
        string messageKey,
        string errorCode,
        string fallback,
        int statusCode = StatusCodes.Status400BadRequest)
    {
        var message = _messages.GetMessage(messageKey, fallback);
        var error = new ErrorResponse
        {
            ErrorCode = errorCode,
            Description = message,
            DefaultMessage = message,
            MessageKey = messageKey
        };
        var envelope = ServiceResponse<ContactSubmissionResultDto>.Error(
            [error],
            message,
            statusCode,
            messageKey);
        return StatusCode(statusCode, envelope);
    }
}
