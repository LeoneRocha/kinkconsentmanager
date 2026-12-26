using System.Globalization;
using KinkConsentManager.Core.Domain.DTOs.Contact;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Options;
using KinkConsentManager.Core.Domain.Validators.Contact;
using KinkConsentManager.Core.Service.Notifications;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Localization;

namespace KinkConsentManager.Core.Service.Cqrs.Contact.Commands;

/// <summary>
/// Handler responsável pelo fluxo seguro completo de envio do formulário de contato:
/// honeypot silencioso, recusa de imagens, texto simples, limite do Hub, PoW, consumo único,
/// reserva atômica e despacho com liberação condicional da vaga.
/// Imagens estão desativadas até o SmartCoreHub aceitar anexo. Nada é armazenado em disco, blob ou banco;
/// nunca registra PII em logs.
/// </summary>
public sealed partial class SubmitContactCommandHandler
    : ICommandHandler<SubmitContactCommand, ContactSubmissionResultDto>
{
    private readonly IContactChallengeService _challengeService;
    private readonly IContactSubmissionGuard _submissionGuard;
    private readonly IContactFingerprintService _fingerprintService;
    private readonly IContactEmailDispatchService _emailDispatchService;
    private readonly IValidationMessageService _messages;
    private readonly ContactSupportOptions _options;
    private readonly TimeProvider _timeProvider;
    private readonly ILogger<SubmitContactCommandHandler> _logger;

    /// <summary>Inicializa uma nova instância de <see cref="SubmitContactCommandHandler"/>.</summary>
    public SubmitContactCommandHandler(
        ContactSubmissionProtectionDependencies protection,
        IContactEmailDispatchService emailDispatchService,
        IValidationMessageService messages,
        IOptions<ContactSupportOptions> options,
        ILogger<SubmitContactCommandHandler> logger,
        TimeProvider? timeProvider = null)
    {
        ArgumentNullException.ThrowIfNull(protection);
        _challengeService = protection.ChallengeService;
        _submissionGuard = protection.SubmissionGuard;
        _fingerprintService = protection.FingerprintService;
        _emailDispatchService = emailDispatchService ?? throw new ArgumentNullException(nameof(emailDispatchService));
        _messages = messages ?? throw new ArgumentNullException(nameof(messages));
        ArgumentNullException.ThrowIfNull(options);
        _options = options.Value ?? throw new ArgumentNullException(nameof(options));
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
        _timeProvider = timeProvider ?? TimeProvider.System;
    }

    /// <inheritdoc />
    public async Task<ServiceResponse<ContactSubmissionResultDto>> HandleAsync(
        SubmitContactCommand command,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(command);
        var request = command.Request;

        // 1. Honeypot silencioso (D14): aceita sem enviar, sem processar imagem e sem consumir vaga.
        if (!string.IsNullOrWhiteSpace(request.Website))
        {
            LogSubmissionEvent("honeypot_dropped", request.Category, "accepted_silent", 0, "none");
            return AcceptedResponse();
        }

        var category = request.Category!.Value;

        // 2. Sem entrega de imagem: recusa arquivo ou referência kcm-image sem decodificar nada.
        if (command.Images is { Count: > 0 } || ContactPlainText.ContainsImageReference(request.DescriptionMarkdown))
        {
            return ErrorResponse(400, ContactMessageKeys.ImagesDisabled, ContactErrorCodes.ImagesDisabled, "Image attachments are currently disabled.");
        }

        // 3. Montagem do e-mail em texto simples e limite por variável do Hub, antes de consumir desafio ou cota.
        var originHash = _fingerprintService.ComputeOriginHash(command.IpAddress);
        var originShort = _fingerprintService.ComputeOriginShortHash(originHash);
        var emailPayload = BuildEmailPayload(command, category, originShort);
        if (ContactEmailDispatchService.ExceedsHubLimit(emailPayload))
        {
            return ErrorResponse(400, ContactMessageKeys.DescriptionTooLong, ContactErrorCodes.DescriptionTooLong, "The text is too long. Shorten the description to send it.");
        }

        // 4. Validação do desafio de prova de trabalho (assinatura, expiração, idade mínima e solução).
        var challengeStatus = _challengeService.Validate(request.Challenge);
        if (challengeStatus != ContactChallengeValidationStatus.Valid)
        {
            return MapChallengeFailure(challengeStatus);
        }

        // 5. Consumo atômico único do desafio.
        var challenge = request.Challenge!;
        if (!_submissionGuard.TryConsumeChallenge(challenge.Challenge, challenge.ExpiresAtUtc))
        {
            return ErrorResponse(400, ContactMessageKeys.ChallengeAlreadyUsed, ContactErrorCodes.ChallengeAlreadyUsed, "This verification has already been used. Wait a moment and try again.");
        }

        // 6. Fingerprint HMAC do conteúdo (categoria + assunto + descrição).
        var contentHash = _fingerprintService.ComputeContentHash(category, request.Subject, request.DescriptionMarkdown);

        // 7. Reserva atômica na janela móvel (3/60 s) e no teto global por hora.
        var reservation = _submissionGuard.TryReserve(originHash, contentHash);
        if (!reservation.IsAllowed)
        {
            if (reservation.IsGlobalLimitExceeded)
            {
                LogGlobalLimitReached(_logger, reservation.RetryAfterSeconds);
                LogSubmissionEvent("global_limit_exceeded", category, "rejected_503", reservation.RetryAfterSeconds, originShort);
                return ErrorResponse(503, ContactMessageKeys.DispatchFailed, ContactErrorCodes.DispatchFailed, "We could not send your message right now. Please try again later or email our support address.");
            }

            if (reservation.IsOriginLimitExceeded)
            {
                LogSubmissionEvent("origin_limit_exceeded", category, "rejected_429", reservation.RetryAfterSeconds, originShort);
                return ThrottledResponse(
                    ContactMessageKeys.OriginLimit,
                    ContactErrorCodes.OriginLimit,
                    "You have reached the sending limit. Try again in {0} seconds.",
                    reservation.RetryAfterSeconds);
            }

            LogSubmissionEvent("duplicate_blocked", category, "rejected_429", reservation.RetryAfterSeconds, originShort);
            return ThrottledResponse(
                ContactMessageKeys.DuplicateBlocked,
                ContactErrorCodes.DuplicateBlocked,
                "You have already sent this message 3 times. Try again in {0} seconds.",
                reservation.RetryAfterSeconds);
        }

        // 8. Despacho do e-mail ao suporte.
        var dispatchResult = await _emailDispatchService.SendContactSupportMessageAsync(emailPayload, cancellationToken);

        if (dispatchResult.Status == ContactEmailDispatchStatus.Accepted)
        {
            LogSubmissionEvent("dispatch_accepted", category, "accepted_202", 0, originShort);
            return AcceptedResponse();
        }

        if (dispatchResult.Status == ContactEmailDispatchStatus.Rejected)
        {
            _submissionGuard.Release(reservation);
            LogSubmissionEvent("dispatch_rejected", category, "rejected_503", 0, originShort);
            return ErrorResponse(503, ContactMessageKeys.DispatchFailed, ContactErrorCodes.DispatchFailed, "We could not send your message right now. Please try again later or email our support address.");
        }

        // Resultado incerto (timeout/5xx): mantém a reserva.
        LogSubmissionEvent("dispatch_uncertain", category, "uncertain_503", 0, originShort);
        return ErrorResponse(503, ContactMessageKeys.DispatchFailed, ContactErrorCodes.DispatchFailed, "We could not send your message right now. Please try again later or email our support address.");
    }

    private ContactEmailPayload BuildEmailPayload(
        SubmitContactCommand command,
        ContactSupportCategory category,
        string originShort)
    {
        var request = command.Request;
        var emailCulture = string.IsNullOrWhiteSpace(_options.EmailCultureCode)
            ? "pt-BR"
            : _options.EmailCultureCode.Trim();
        var emailCultureInfo = CultureInfo.GetCultureInfo(emailCulture);
        var notProvided = _messages.GetMessage(ContactMessageKeys.NotProvided, "Not provided", emailCultureInfo);

        return new ContactEmailPayload
        {
            MessageText = ContactPlainText.Normalize(request.DescriptionMarkdown),
            CategoryCode = GetCategoryWireCode(category),
            CategoryLabel = GetCategoryLabel(category, emailCultureInfo),
            Subject = ContactPlainText.NormalizeSingleLine(request.Subject),
            SenderIdentity = string.IsNullOrWhiteSpace(request.SenderIdentity) ? notProvided : ContactPlainText.NormalizeSingleLine(request.SenderIdentity),
            ReplyEmail = string.IsNullOrWhiteSpace(request.ReplyEmail) ? notProvided : ContactPlainText.NormalizeSingleLine(request.ReplyEmail),
            SubmittedAtUtc = _timeProvider.GetUtcNow(),
            OriginFingerprintShort = originShort,
            CultureCode = emailCulture,
            SenderCultureCode = string.IsNullOrWhiteSpace(command.SenderCultureCode) ? "en-US" : command.SenderCultureCode
        };
    }

    private ServiceResponse<ContactSubmissionResultDto> MapChallengeFailure(ContactChallengeValidationStatus status) =>
        status switch
        {
            ContactChallengeValidationStatus.Expired => ErrorResponse(400, ContactMessageKeys.ChallengeExpired, ContactErrorCodes.ChallengeExpired, "The verification expired. Wait a moment and try again."),
            ContactChallengeValidationStatus.TooFast => ErrorResponse(400, ContactMessageKeys.ChallengeTooFast, ContactErrorCodes.ChallengeTooFast, "Please wait a few seconds before sending your message."),
            _ => ErrorResponse(400, ContactMessageKeys.ChallengeInvalid, ContactErrorCodes.ChallengeInvalid, "We could not validate the security check. Please try again.")
        };

    private ServiceResponse<ContactSubmissionResultDto> AcceptedResponse()
    {
        var message = _messages.GetMessage(ContactMessageKeys.Accepted, "We received your message.");
        var result = new ContactSubmissionResultDto
        {
            Accepted = true,
            RetryAfterSeconds = null
        };
        return ServiceResponse<ContactSubmissionResultDto>.Ok(
            result,
            message,
            ContactMessageKeys.Accepted,
            statusCode: 202);
    }

    private ServiceResponse<ContactSubmissionResultDto> ThrottledResponse(
        string messageKey,
        string errorCode,
        string fallback,
        int retryAfterSeconds)
    {
        var message = _messages.GetMessage(messageKey, fallback, retryAfterSeconds);
        var error = new ErrorResponse
        {
            ErrorCode = errorCode,
            Description = message,
            DefaultMessage = message,
            MessageKey = messageKey
        };
        var response = ServiceResponse<ContactSubmissionResultDto>.Error(
            [error],
            message,
            429,
            messageKey);
        response.Data = new ContactSubmissionResultDto
        {
            Accepted = false,
            RetryAfterSeconds = retryAfterSeconds
        };
        return response;
    }

    private ServiceResponse<ContactSubmissionResultDto> ErrorResponse(
        int statusCode,
        string messageKey,
        string errorCode,
        string fallback)
    {
        var message = _messages.GetMessage(messageKey, fallback);
        var error = new ErrorResponse
        {
            ErrorCode = errorCode,
            Description = message,
            DefaultMessage = message,
            MessageKey = messageKey
        };
        return ServiceResponse<ContactSubmissionResultDto>.Error(
            [error],
            message,
            statusCode,
            messageKey);
    }

    private string GetCategoryLabel(ContactSupportCategory category, CultureInfo culture)
    {
        var (key, fallback) = category switch
        {
            ContactSupportCategory.Suggestion => (ContactMessageKeys.CategorySuggestion, "Suggestion"),
            ContactSupportCategory.Complaint => (ContactMessageKeys.CategoryComplaint, "Complaint"),
            ContactSupportCategory.Help => (ContactMessageKeys.CategoryHelp, "Help"),
            ContactSupportCategory.UsageQuestion => (ContactMessageKeys.CategoryUsageQuestion, "Usage question"),
            ContactSupportCategory.TechnicalBug => (ContactMessageKeys.CategoryTechnicalBug, "Technical issue"),
            ContactSupportCategory.AccountAccess => (ContactMessageKeys.CategoryAccountAccess, "Account and access"),
            ContactSupportCategory.PrivacyLgpd => (ContactMessageKeys.CategoryPrivacyLgpd, "Privacy and data"),
            ContactSupportCategory.SecurityAbuse => (ContactMessageKeys.CategorySecurityAbuse, "Security or abuse"),
            ContactSupportCategory.PartnershipPress => (ContactMessageKeys.CategoryPartnershipPress, "Partnership and press"),
            ContactSupportCategory.Other => (ContactMessageKeys.CategoryOther, "Other"),
            _ => (ContactMessageKeys.CategoryOther, "Other")
        };

        return _messages.GetMessage(key, fallback, culture);
    }

    private static string GetCategoryWireCode(ContactSupportCategory category) => category switch
    {
        ContactSupportCategory.Suggestion => "suggestion",
        ContactSupportCategory.Complaint => "complaint",
        ContactSupportCategory.Help => "help",
        ContactSupportCategory.UsageQuestion => "usage_question",
        ContactSupportCategory.TechnicalBug => "technical_bug",
        ContactSupportCategory.AccountAccess => "account_access",
        ContactSupportCategory.PrivacyLgpd => "privacy_lgpd",
        ContactSupportCategory.SecurityAbuse => "security_abuse",
        ContactSupportCategory.PartnershipPress => "partnership_press",
        ContactSupportCategory.Other => "other",
        _ => "other"
    };

    // A categoria só é convertida em texto quando o nível está habilitado.
    private void LogSubmissionEvent(
        string eventName,
        ContactSupportCategory? category,
        string outcome,
        int retryAfterSeconds,
        string originHash)
    {
        if (!_logger.IsEnabled(LogLevel.Information))
        {
            return;
        }

        var categoryName = category?.ToString() ?? "unknown";
        LogEvent(_logger, eventName, categoryName, outcome, retryAfterSeconds, originHash);
    }

    [LoggerMessage(
        EventId = 100,
        Level = LogLevel.Information,
        Message = "Contact submission event={EventName} category={Category} outcome={Outcome} retryAfterSeconds={RetryAfterSeconds} originHash={OriginHash}")]
    private static partial void LogEvent(
        ILogger logger,
        string eventName,
        string category,
        string outcome,
        int retryAfterSeconds,
        string originHash);

    [LoggerMessage(
        EventId = 101,
        Level = LogLevel.Warning,
        Message = "Contact global hourly limit reached; submissions are being rejected. retryAfterSeconds={RetryAfterSeconds}")]
    private static partial void LogGlobalLimitReached(ILogger logger, int retryAfterSeconds);
}
