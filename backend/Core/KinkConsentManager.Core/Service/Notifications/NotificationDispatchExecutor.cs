using Polly.Retry;
using SmartCoreHub.Core.SDK.Client.Notifications;
using SmartCoreHub.Core.SDK.Client.Notifications.Abstractions;
using SmartCoreHub.Core.SDK.Client.Notifications.Models;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;

namespace KinkConsentManager.Core.Service.Notifications;

/// <summary>
/// Núcleo interno compartilhado de despacho via <see cref="INotificationDispatchClient"/>,
/// permitindo políticas de retry e timeout independentes entre e-mails de conta e contato.
/// Nunca registra destinatário, corpo ou variáveis em log.
/// </summary>
internal static class NotificationDispatchExecutor
{
    public static async Task<ServiceResponse<InboundNotificationDispatchResultDto>> ExecuteAsync(
        INotificationDispatchClient client,
        AsyncRetryPolicy retryPolicy,
        IAppLogger logger,
        string templateKey,
        string purpose,
        string recipientEmail,
        IReadOnlyDictionary<string, string?> variables,
        string? cultureCode,
        CancellationToken cancellationToken)
    {
        return await retryPolicy.ExecuteAsync(
            ct => EnqueueWithTransientRetrySignalAsync(
                client,
                logger,
                templateKey,
                purpose,
                recipientEmail,
                variables,
                cultureCode,
                ct),
            cancellationToken);
    }

    public static bool IsTransientDispatchFailure(
        ServiceResponse<InboundNotificationDispatchResultDto> response)
    {
        if (string.Equals(
                response.MessageKey,
                NullNotificationDispatchClient.NotConfiguredMessageKey,
                StringComparison.Ordinal))
        {
            return false;
        }

        var statusCode = response.StatusCode;
        return statusCode is 0 or >= 500 or 408 or 429;
    }

    private static async Task<ServiceResponse<InboundNotificationDispatchResultDto>> EnqueueWithTransientRetrySignalAsync(
        INotificationDispatchClient client,
        IAppLogger logger,
        string templateKey,
        string purpose,
        string recipientEmail,
        IReadOnlyDictionary<string, string?> variables,
        string? cultureCode,
        CancellationToken cancellationToken)
    {
        var response = await client.EnqueueEmailAsync(
            templateKey,
            recipientEmail,
            variables,
            EInboundValueProtection.Plain,
            string.IsNullOrWhiteSpace(cultureCode) ? null : cultureCode,
            cancellationToken);

        if (response.Success || !IsTransientDispatchFailure(response))
        {
            return response;
        }

        logger.LogWarning(
            "Notification dispatch ({Purpose}) transient failure; will retry if attempts remain. StatusCode {StatusCode}, MessageKey {MessageKey}.",
            purpose,
            response.StatusCode,
            response.MessageKey);

        throw new AccountEmailDispatchService.NotificationDispatchTransientException(response.StatusCode, response.MessageKey);
    }
}
