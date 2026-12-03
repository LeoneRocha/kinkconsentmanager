using System.Collections.Concurrent;
using SmartCoreHub.Core.SDK.Client.Notifications;
using SmartCoreHub.Core.SDK.Client.Notifications.Abstractions;
using SmartCoreHub.Core.SDK.Client.Notifications.Models;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;

namespace KinkConsentManager.API.Tests.Integration;

/// <summary>Despacho capturado pelo <see cref="CapturingNotificationDispatchClient"/>.</summary>
/// <param name="TemplateKey">TemplateKey solicitado.</param>
/// <param name="Recipient">Destinatário em claro.</param>
/// <param name="Variables">Variáveis do template.</param>
/// <param name="CultureCode">Cultura solicitada.</param>
public sealed record CapturedNotification(
    string TemplateKey,
    string Recipient,
    IReadOnlyDictionary<string, string?> Variables,
    string? CultureCode);

/// <summary>
/// Dublê de <see cref="INotificationDispatchClient"/> para testes de integração: captura os e-mails enfileirados
/// (token de ativação, senha temporária) sem qualquer chamada HTTP externa.
/// </summary>
public sealed class CapturingNotificationDispatchClient : INotificationDispatchClient
{
    private readonly ConcurrentQueue<CapturedNotification> _calls = new();

    /// <summary>Despachos capturados, em ordem cronológica.</summary>
    public IReadOnlyList<CapturedNotification> Calls => _calls.ToArray();

    /// <summary>Obtém o último token de ativação cru enviado ao e-mail informado.</summary>
    public string? GetLatestActivationToken(string email)
    {
        var call = Calls.LastOrDefault(c =>
            c.TemplateKey == "kcm_UserRegisteredWelcome"
            && string.Equals(c.Recipient, email, StringComparison.OrdinalIgnoreCase));

        var url = call?.Variables.GetValueOrDefault("ActivationUrl");
        if (string.IsNullOrWhiteSpace(url))
        {
            return null;
        }

        var query = new Uri(url).Query.TrimStart('?');
        var tokenPair = query.Split('&').FirstOrDefault(p => p.StartsWith("token=", StringComparison.Ordinal));
        return tokenPair is null ? null : Uri.UnescapeDataString(tokenPair["token=".Length..]);
    }

    /// <summary>Obtém a última senha temporária enviada ao e-mail informado.</summary>
    public string? GetLatestTemporaryPassword(string email) =>
        Calls.LastOrDefault(c =>
                c.TemplateKey == "kcm_UserPasswordRecovery"
                && string.Equals(c.Recipient, email, StringComparison.OrdinalIgnoreCase))
            ?.Variables.GetValueOrDefault("SenhaTemporaria");

    /// <summary>Obtém a última notificação de confirmação de alteração de senha enviada ao e-mail informado.</summary>
    public CapturedNotification? GetLatestPasswordChangedConfirmation(string email) =>
        Calls.LastOrDefault(c =>
            c.TemplateKey == "kcm_PasswordChangedConfirmation"
            && string.Equals(c.Recipient, email, StringComparison.OrdinalIgnoreCase));

    /// <inheritdoc />
    public Task<ServiceResponse<InboundNotificationDispatchResultDto>> EnqueueAsync(
        NotificationDispatchCall call,
        CancellationToken cancellationToken = default) =>
        Task.FromResult(Capture(
            call.TemplateKey,
            call.Recipient,
            call.Variables ?? new Dictionary<string, string?>(),
            call.CultureCode));

    /// <inheritdoc />
    public Task<ServiceResponse<InboundNotificationDispatchResultDto>> SendSyncAsync(
        NotificationDispatchCall call,
        CancellationToken cancellationToken = default) =>
        EnqueueAsync(call, cancellationToken);

    /// <inheritdoc />
    public Task<ServiceResponse<InboundNotificationDispatchResultDto>> EnqueueEmailAsync(
        string templateKey,
        string recipient,
        IReadOnlyDictionary<string, string?> variables,
        EInboundValueProtection protection = EInboundValueProtection.Plain,
        string? cultureCode = null,
        CancellationToken cancellationToken = default) =>
        Task.FromResult(Capture(templateKey, recipient, variables, cultureCode));

    private ServiceResponse<InboundNotificationDispatchResultDto> Capture(
        string templateKey,
        string recipient,
        IReadOnlyDictionary<string, string?> variables,
        string? cultureCode)
    {
        _calls.Enqueue(new CapturedNotification(
            templateKey,
            recipient,
            new Dictionary<string, string?>(variables),
            cultureCode));

        return ServiceResponse<InboundNotificationDispatchResultDto>.Ok(
            new InboundNotificationDispatchResultDto { MessageId = Guid.NewGuid().ToString("N"), GatewaySuccess = true },
            "queued",
            "ok",
            202);
    }
}
