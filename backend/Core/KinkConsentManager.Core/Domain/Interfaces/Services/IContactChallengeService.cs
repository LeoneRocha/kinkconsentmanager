using KinkConsentManager.Core.Domain.DTOs.Contact;

namespace KinkConsentManager.Core.Domain.Interfaces.Services;

/// <summary>Resultado da validação sem estado do desafio de prova de trabalho do contato.</summary>
public enum ContactChallengeValidationStatus
{
    /// <summary>Assinatura, validade, tempo mínimo e solução conferem.</summary>
    Valid = 0,

    /// <summary>Assinatura, formato ou solução inválidos.</summary>
    Invalid = 1,

    /// <summary>Desafio expirado.</summary>
    Expired = 2,

    /// <summary>Envio anterior ao tempo mínimo exigido.</summary>
    TooFast = 3
}

/// <summary>
/// Emite e valida desafios de prova de trabalho (SHA-256) assinados com HMAC versionado para o formulário de contato.
/// </summary>
public interface IContactChallengeService
{
    /// <summary>Emite um novo desafio assinado.</summary>
    /// <returns>Desafio pronto para ser enviado ao frontend.</returns>
    ContactChallengeResponseDto Issue();

    /// <summary>Valida a solução apresentada pelo cliente sem consumir o desafio.</summary>
    /// <param name="solution">Dados do desafio e número encontrado.</param>
    /// <returns>Estado da validação.</returns>
    ContactChallengeValidationStatus Validate(ContactChallengeSolutionDto? solution);
}
