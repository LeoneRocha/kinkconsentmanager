using SmartCoreHub.Core.SDK.Client.Notifications;
using SmartCoreHub.Core.SDK.Client.Notifications.Abstractions;
using SmartCoreHub.Core.SDK.Client.Notifications.Models;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;

namespace KinkConsentManager.Core.Service.Notifications;

/// <summary>
/// Client de despacho nulo registrado quando <c>SmartCoreHub:NotificationDispatch</c> (ServiceEndpointUrl e ApiKey)
/// não está configurado. Nunca lança exceção: apenas devolve <c>Success = false</c>.
/// </summary>
[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (D.3 null object de notificação; destino sugerido: SmartCoreHub.Core.SDK.Client.Notifications). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
public sealed class NullNotificationDispatchClient : INotificationDispatchClient
{
    /// <summary>Chave funcional devolvida quando o despacho não está configurado.</summary>
    public const string NotConfiguredMessageKey = "Notification.Dispatch.NotConfigured";

    private const int NotConfiguredStatusCode = 503;

    /// <inheritdoc />
    public Task<ServiceResponse<InboundNotificationDispatchResultDto>> EnqueueAsync(
        NotificationDispatchCall call,
        CancellationToken cancellationToken = default) =>
        Task.FromResult(BuildNotConfiguredResponse());

    /// <inheritdoc />
    public Task<ServiceResponse<InboundNotificationDispatchResultDto>> SendSyncAsync(
        NotificationDispatchCall call,
        CancellationToken cancellationToken = default) =>
        Task.FromResult(BuildNotConfiguredResponse());

    /// <inheritdoc />
    public Task<ServiceResponse<InboundNotificationDispatchResultDto>> EnqueueEmailAsync(
        string templateKey,
        string recipient,
        IReadOnlyDictionary<string, string?> variables,
        EInboundValueProtection protection = EInboundValueProtection.Plain,
        string? cultureCode = null,
        CancellationToken cancellationToken = default) =>
        Task.FromResult(BuildNotConfiguredResponse());

    private static ServiceResponse<InboundNotificationDispatchResultDto> BuildNotConfiguredResponse() =>
        ServiceResponse<InboundNotificationDispatchResultDto>.Fail(NotConfiguredMessageKey, NotConfiguredStatusCode);
}
