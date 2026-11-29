namespace KinkConsentManager.Core.Domain.Interfaces.Services;

/// <summary>
/// Agenda a limpeza de refresh tokens em background (fire-and-forget),
/// sem bloquear o caller (tipicamente <c>RefreshTokenAsync</c>).
/// </summary>
public interface IRefreshTokenCleanupScheduler
{
    /// <summary>
    /// Agenda a limpeza em background sem bloquear o caller.
    /// Não lança exceções para o fluxo de RefreshToken.
    /// Respeita <c>Enabled</c>, cooldown <c>MinIntervalMinutes</c> e exclusão mútua de execução.
    /// </summary>
    void TrySchedule();
}
