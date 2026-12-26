namespace KinkConsentManager.Core.Domain.DTOs.Contact;

/// <summary>Dados normalizados, em texto simples e sem codificação HTML, prontos para despacho do e-mail de contato.</summary>
public sealed record ContactEmailPayload
{
    /// <summary>Descrição em texto simples, com quebras de linha preservadas.</summary>
    public required string MessageText { get; init; }

    /// <summary>Código canônico snake_case da categoria.</summary>
    public required string CategoryCode { get; init; }

    /// <summary>Rótulo localizado da categoria no idioma do e-mail ao suporte.</summary>
    public required string CategoryLabel { get; init; }

    /// <summary>Assunto já aparado e validado.</summary>
    public required string Subject { get; init; }

    /// <summary>Identificação declarada ou texto localizado de não informado.</summary>
    public required string SenderIdentity { get; init; }

    /// <summary>E-mail para retorno ou texto localizado de não informado.</summary>
    public required string ReplyEmail { get; init; }

    /// <summary>Instante UTC em que a mensagem foi aceita.</summary>
    public required DateTimeOffset SubmittedAtUtc { get; init; }

    /// <summary>Prefixo curto do HMAC da origem, sem expor o IP.</summary>
    public required string OriginFingerprintShort { get; init; }

    /// <summary>Cultura utilizada na renderização do e-mail ao suporte.</summary>
    public required string CultureCode { get; init; }

    /// <summary>Cultura informada pelo remetente na requisição.</summary>
    public required string SenderCultureCode { get; init; }
}
