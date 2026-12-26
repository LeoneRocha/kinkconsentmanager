using KinkConsentManager.Core.Domain.DTOs.Contact;

namespace KinkConsentManager.Core.Domain.Interfaces.Services;

/// <summary>Resultado semântico do despacho do e-mail de contato.</summary>
public enum ContactEmailDispatchStatus
{
    /// <summary>O provedor aceitou o pedido para envio.</summary>
    Accepted = 0,

    /// <summary>O pedido foi recusado definitivamente (ex.: destinatário não configurado ou HTTP 4xx).</summary>
    Rejected = 1,

    /// <summary>Timeout ou falha transitória após retentativa; o e-mail pode ou não ter sido aceito.</summary>
    Uncertain = 2
}

/// <summary>Resultado detalhado do despacho de contato.</summary>
/// <param name="Status">Resultado semântico (<see cref="ContactEmailDispatchStatus"/>).</param>
/// <param name="StatusCode">Código HTTP retornado pelo serviço de notificação, quando disponível.</param>
/// <param name="MessageKey">Chave de mensagem retornada pelo serviço de notificação, quando disponível.</param>
public sealed record ContactEmailDispatchResult(
    ContactEmailDispatchStatus Status,
    int? StatusCode = null,
    string? MessageKey = null);

/// <summary>
/// Despacha mensagens do formulário público de contato via SmartCoreHub Notification Dispatch
/// com política de tempo própria (decisões D7 e D8).
/// </summary>
public interface IContactEmailDispatchService
{
    /// <summary>Enfileira o e-mail de contato para a equipe de suporte.</summary>
    /// <param name="payload">Dados já normalizados, em texto simples (o SmartCoreHub codifica).</param>
    /// <param name="cancellationToken">Token de cancelamento da requisição HTTP.</param>
    /// <returns>Estado <c>Accepted</c>, <c>Rejected</c> ou <c>Uncertain</c>.</returns>
    Task<ContactEmailDispatchResult> SendContactSupportMessageAsync(
        ContactEmailPayload payload,
        CancellationToken cancellationToken = default);
}
