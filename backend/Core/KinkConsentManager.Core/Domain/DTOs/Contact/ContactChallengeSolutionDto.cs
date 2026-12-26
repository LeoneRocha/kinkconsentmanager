namespace KinkConsentManager.Core.Domain.DTOs.Contact;

/// <summary>Solução do desafio de prova de trabalho enviada pelo cliente no POST de contato.</summary>
public sealed record ContactChallengeSolutionDto
{
    /// <summary>Algoritmo usado para calcular o hash.</summary>
    public string Algorithm { get; init; } = string.Empty;

    /// <summary>Resumo hexadecimal emitido.</summary>
    public string Challenge { get; init; } = string.Empty;

    /// <summary>Salt hexadecimal emitido.</summary>
    public string Salt { get; init; } = string.Empty;

    /// <summary>Limite superior emitido.</summary>
    public int MaxNumber { get; init; }

    /// <summary>Número encontrado pelo navegador que resolve o desafio.</summary>
    public int Number { get; init; }

    /// <summary>Instante UTC de emissão do desafio.</summary>
    public DateTimeOffset IssuedAtUtc { get; init; }

    /// <summary>Instante UTC de expiração do desafio.</summary>
    public DateTimeOffset ExpiresAtUtc { get; init; }

    /// <summary>Versão do pepper utilizada na assinatura.</summary>
    public int PepperVersion { get; init; }

    /// <summary>Assinatura HMAC original emitida pela API.</summary>
    public string Signature { get; init; } = string.Empty;
}
