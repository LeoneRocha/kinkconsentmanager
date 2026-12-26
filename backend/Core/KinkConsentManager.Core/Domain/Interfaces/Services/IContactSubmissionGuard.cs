namespace KinkConsentManager.Core.Domain.Interfaces.Services;

/// <summary>Resultado da tentativa atômica de reserva de envio no guarda anti-abuso.</summary>
public sealed record ContactReservation
{
    /// <summary>Hash HMAC da origem.</summary>
    public required string OriginHash { get; init; }

    /// <summary>Hash HMAC do conteúdo.</summary>
    public required string ContentHash { get; init; }

    /// <summary>Instante UTC registrado para a reserva na janela por origem+conteúdo.</summary>
    public DateTimeOffset TimestampUtc { get; init; }

    /// <summary>Instante UTC registrado para a reserva no teto global por hora.</summary>
    public DateTimeOffset GlobalTimestampUtc { get; init; }

    /// <summary>Indica se a vaga foi reservada com sucesso.</summary>
    public required bool IsAllowed { get; init; }

    /// <summary>Segundos até a liberação da próxima vaga quando bloqueado.</summary>
    public int RetryAfterSeconds { get; init; }

    /// <summary>Indica que o bloqueio ocorreu pelo teto global por hora.</summary>
    public bool IsGlobalLimitExceeded { get; init; }

    /// <summary>Indica que o bloqueio ocorreu pelo teto por hora da origem.</summary>
    public bool IsOriginLimitExceeded { get; init; }

    /// <summary>Identificador único da reserva para liberação segura e idempotente.</summary>
    public Guid ReservationId { get; init; }
}

/// <summary>
/// Guarda em memória com operações atômicas para uso único de desafio, janela móvel de repetição (3/60 s),
/// teto por origem e teto global por hora no formulário de contato.
/// </summary>
public interface IContactSubmissionGuard
{
    /// <summary>Marca o desafio como consumido de forma atômica.</summary>
    /// <param name="challenge">Valor hexadecimal do desafio.</param>
    /// <param name="expiresAtUtc">Instante de expiração do desafio para limpeza futura.</param>
    /// <returns><c>true</c> se consumido agora; <c>false</c> se já usado ou se o limite de chaves foi atingido.</returns>
    bool TryConsumeChallenge(string challenge, DateTimeOffset expiresAtUtc);

    /// <summary>Tenta reservar atomicamente uma vaga na janela por origem+conteúdo, no teto da origem e no teto global.</summary>
    /// <param name="originHash">Hash HMAC da origem.</param>
    /// <param name="contentHash">Hash HMAC do conteúdo.</param>
    /// <returns>Reserva permitida ou negada com tempo de espera.</returns>
    ContactReservation TryReserve(string originHash, string contentHash);

    /// <summary>Libera uma reserva previamente concedida de forma idempotente (ex.: recusa definitiva do envio).</summary>
    /// <param name="reservation">Reserva a liberar.</param>
    void Release(ContactReservation reservation);
}
