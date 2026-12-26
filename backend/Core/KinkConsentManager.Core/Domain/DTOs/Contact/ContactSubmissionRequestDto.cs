using System.Text.Json.Serialization;
using KinkConsentManager.Core.Domain.Enums;

namespace KinkConsentManager.Core.Domain.DTOs.Contact;

/// <summary>Payload JSON enviado pelo cliente no formulário público de contato.</summary>
public sealed record ContactSubmissionRequestDto
{
    /// <summary>Categoria de suporte escolhida. Anulável para distinguir ausência do valor 0.</summary>
    [JsonConverter(typeof(NullableContactSupportCategoryJsonConverter))]
    public ContactSupportCategory? Category { get; init; }

    /// <summary>Assunto resumido da mensagem (5 a 150 caracteres, linha única).</summary>
    public string Subject { get; init; } = string.Empty;

    /// <summary>Nome, perfil ou login declarado pelo remetente (opcional, até 120 caracteres).</summary>
    public string? SenderIdentity { get; init; }

    /// <summary>E-mail para retorno (opcional, até 254 caracteres).</summary>
    public string? ReplyEmail { get; init; }

    /// <summary>Descrição detalhada em Markdown (20 a 10.000 caracteres).</summary>
    public string DescriptionMarkdown { get; init; } = string.Empty;

    /// <summary>Campo honeypot anti-bot; deve permanecer sempre vazio.</summary>
    public string? Website { get; init; }

    /// <summary>Solução do desafio anti-bot previamente emitido.</summary>
    public ContactChallengeSolutionDto? Challenge { get; init; }
}
