namespace KinkConsentManager.Core.Domain.DTOs.Authentication;

/// <summary>
/// Resultado interno de um ciclo de limpeza de refresh tokens expirados além da retenção.
/// </summary>
/// <param name="CutoffUtc">Limite UTC usado no predicado (<c>ExpiresAtUtc &lt; CutoffUtc</c>).</param>
/// <param name="RetentionDays">Dias de retenção efetivos aplicados no ciclo.</param>
/// <param name="DeletedCount">Quantidade total de linhas removidas no ciclo.</param>
/// <param name="Duration">Duração da execução do ciclo.</param>
/// <param name="SkippedBecauseDisabled">Indica que o ciclo foi ignorado porque a limpeza está desabilitada.</param>
public sealed record RefreshTokenCleanupResult(
    DateTime CutoffUtc,
    int RetentionDays,
    int DeletedCount,
    TimeSpan Duration,
    bool SkippedBecauseDisabled);
