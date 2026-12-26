namespace KinkConsentManager.Core.Domain.DTOs.Contact;

/// <summary>Desafio de prova de trabalho emitido ao cliente antes do envio do formulário de contato.</summary>
public sealed record ContactChallengeResponseDto
{
    /// <summary>Algoritmo usado para calcular o hash (sempre <c>SHA-256</c>).</summary>
    public required string Algorithm { get; init; }

    /// <summary>Resumo hexadecimal esperado (<c>SHA-256(salt + number)</c>).</summary>
    public required string Challenge { get; init; }

    /// <summary>Salt aleatório em hexadecimal.</summary>
    public required string Salt { get; init; }

    /// <summary>Limite superior inclusivo para a busca do número secreto.</summary>
    public required int MaxNumber { get; init; }

    /// <summary>Instante UTC de emissão do desafio.</summary>
    public required DateTimeOffset IssuedAtUtc { get; init; }

    /// <summary>Instante UTC de expiração do desafio.</summary>
    public required DateTimeOffset ExpiresAtUtc { get; init; }

    /// <summary>Versão do pepper utilizada na assinatura HMAC.</summary>
    public required int PepperVersion { get; init; }

    /// <summary>Assinatura HMAC cobrindo todos os campos do desafio.</summary>
    public required string Signature { get; init; }

    /// <summary>Indica se a API está aceitando imagens neste ambiente (informativo, fora da assinatura).</summary>
    public required bool ImagesEnabled { get; init; }
}
