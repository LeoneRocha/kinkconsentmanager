using System.Globalization;
using KinkConsentManager.Core.Domain.DTOs.Contact;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Options;
using Microsoft.Extensions.Options;
using Polly.Retry;
using SmartCoreHub.Core.SDK.Client.Notifications;
using SmartCoreHub.Core.SDK.Client.Notifications.Abstractions;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Infrastructure.Resilience;

namespace KinkConsentManager.Core.Service.Notifications;

/// <summary>
/// Despacha mensagens do formulário público de contato via <see cref="INotificationDispatchClient"/>
/// com orçamento próprio de tempo (15 s / 2 retentativas por padrão) e sem registrar PII em logs.
/// </summary>
public sealed class ContactEmailDispatchService : IContactEmailDispatchService
{
    /// <summary>Tamanho máximo de cada variável aceito pelo SmartCoreHub (medido antes da codificação HTML).</summary>
    public const int MaxVariableLength = 16_384;

    private const string DispatchPurpose = "contact-support";

    private readonly INotificationDispatchClient _notificationClient;
    private readonly ContactSupportOptions _options;
    private readonly AsyncRetryPolicy _retryPolicy;
    private readonly IAppLogger _logger;

    /// <summary>Inicializa uma nova instância de <see cref="ContactEmailDispatchService"/>.</summary>
    /// <param name="notificationClient">Cliente de despacho do SmartCoreHub.</param>
    /// <param name="options">Opções do formulário de contato.</param>
    /// <param name="logger">Logger transversal sem PII.</param>
    public ContactEmailDispatchService(
        INotificationDispatchClient notificationClient,
        IOptions<ContactSupportOptions> options,
        IAppLogger logger)
    {
        _notificationClient = notificationClient ?? throw new ArgumentNullException(nameof(notificationClient));
        ArgumentNullException.ThrowIfNull(options);
        _options = options.Value ?? throw new ArgumentNullException(nameof(options));
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
        _retryPolicy = ResiliencePolicies.CreateRetryPolicy(
            Math.Max(0, _options.DispatchRetryCount),
            Math.Max(0, _options.DispatchRetryDelaySeconds));
    }

    /// <summary>Indica se alguma variável do e-mail ultrapassa o limite do SmartCoreHub.</summary>
    /// <param name="payload">Dados do e-mail de contato.</param>
    /// <returns><c>true</c> quando o Hub recusaria o envio.</returns>
    public static bool ExceedsHubLimit(ContactEmailPayload payload)
    {
        ArgumentNullException.ThrowIfNull(payload);
        return BuildVariables(payload).Values.Any(value => value?.Length > MaxVariableLength);
    }

    // Sem HtmlEncode: o SmartCoreHub codifica todas as variáveis do corpo.
    private static Dictionary<string, string?> BuildVariables(ContactEmailPayload payload) =>
        new()
        {
            ["AppName"] = AccountEmailDispatchService.AppName,
            ["Year"] = payload.SubmittedAtUtc.Year.ToString(CultureInfo.InvariantCulture),
            ["CategoryCode"] = payload.CategoryCode,
            ["CategoryLabel"] = payload.CategoryLabel,
            ["Subject"] = payload.Subject,
            ["SenderIdentity"] = payload.SenderIdentity,
            ["ReplyEmail"] = payload.ReplyEmail,
            ["MessageText"] = payload.MessageText,
            ["SubmittedAtUtc"] = payload.SubmittedAtUtc.ToString("O", CultureInfo.InvariantCulture),
            ["OriginFingerprintShort"] = payload.OriginFingerprintShort,
            ["CultureCode"] = payload.SenderCultureCode
        };

    /// <inheritdoc />
    public async Task<ContactEmailDispatchResult> SendContactSupportMessageAsync(
        ContactEmailPayload payload,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(payload);

        var recipient = _options.RecipientEmail?.Trim();
        if (string.IsNullOrWhiteSpace(recipient))
        {
            _logger.LogWarning("Contact support e-mail was not dispatched because ContactSupport:RecipientEmail is not configured.");
            return new ContactEmailDispatchResult(ContactEmailDispatchStatus.Rejected);
        }

        var cultureCode = string.IsNullOrWhiteSpace(_options.EmailCultureCode)
            ? payload.CultureCode
            : _options.EmailCultureCode.Trim();

        var variables = BuildVariables(payload);

        using var budgetCts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        budgetCts.CancelAfter(TimeSpan.FromSeconds(Math.Clamp(_options.DispatchTimeoutSeconds, 1, 60)));

        try
        {
            var response = await NotificationDispatchExecutor.ExecuteAsync(
                _notificationClient,
                _retryPolicy,
                _logger,
                _options.TemplateKey,
                DispatchPurpose,
                recipient,
                variables,
                cultureCode,
                budgetCts.Token);

            if (response.Success)
            {
                return new ContactEmailDispatchResult(ContactEmailDispatchStatus.Accepted, response.StatusCode, response.MessageKey);
            }

            if (string.Equals(response.MessageKey, NullNotificationDispatchClient.NotConfiguredMessageKey, StringComparison.Ordinal))
            {
                _logger.LogWarning("Contact support e-mail dispatch is not configured (StatusCode {StatusCode}).", response.StatusCode);
                return new ContactEmailDispatchResult(ContactEmailDispatchStatus.Rejected, response.StatusCode, response.MessageKey);
            }

            if (response.StatusCode is >= 400 and < 500 and not 408 and not 429)
            {
                _logger.LogWarning(
                    "Contact support e-mail dispatch was rejected. StatusCode {StatusCode}, MessageKey {MessageKey}.",
                    response.StatusCode,
                    response.MessageKey);
                return new ContactEmailDispatchResult(ContactEmailDispatchStatus.Rejected, response.StatusCode, response.MessageKey);
            }

            _logger.LogWarning(
                "Contact support e-mail dispatch returned uncertain status. StatusCode {StatusCode}, MessageKey {MessageKey}.",
                response.StatusCode,
                response.MessageKey);
            return new ContactEmailDispatchResult(ContactEmailDispatchStatus.Uncertain, response.StatusCode, response.MessageKey);
        }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            // Timeout interno do orçamento de 15 s: o provedor pode ter aceitado a mensagem.
            _logger.LogWarning("Contact support e-mail dispatch timed out after {TimeoutSeconds}s (uncertain outcome).", _options.DispatchTimeoutSeconds);
            return new ContactEmailDispatchResult(ContactEmailDispatchStatus.Uncertain, 504);
        }
        catch (AccountEmailDispatchService.NotificationDispatchTransientException ex)
        {
            _logger.LogWarning(
                "Contact support e-mail dispatch exhausted retries (uncertain outcome). StatusCode {StatusCode}, MessageKey {MessageKey}.",
                ex.StatusCode,
                ex.MessageKey);
            return new ContactEmailDispatchResult(ContactEmailDispatchStatus.Uncertain, ex.StatusCode, ex.MessageKey);
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Contact support e-mail dispatch failed unexpectedly (uncertain outcome).");
            return new ContactEmailDispatchResult(ContactEmailDispatchStatus.Uncertain);
        }
    }
}
