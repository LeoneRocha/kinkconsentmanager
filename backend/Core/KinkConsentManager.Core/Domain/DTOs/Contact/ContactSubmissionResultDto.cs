namespace KinkConsentManager.Core.Domain.DTOs.Contact;

/// <summary>Resultado retornado no envelope <c>ServiceResponse</c> do envio de contato.</summary>
public sealed record ContactSubmissionResultDto
{
    /// <summary>Indica se a mensagem foi aceita para despacho.</summary>
    public required bool Accepted { get; init; }

    /// <summary>Tempo em segundos para nova tentativa quando bloqueado por repetição.</summary>
    public int? RetryAfterSeconds { get; init; }
}
