namespace KinkConsentManager.Core.Domain.Interfaces.Services;

/// <summary>
/// Agenda a limpeza de refresh tokens em background (fire-and-forget),
/// sem bloquear o caller (tipicamente <c>RefreshTokenAsync</c>).
/// </summary>
[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (D.2 gatilho anti-stampede; destino sugerido: SmartCoreHub.Core.SDK.Infrastructure.Jobs.ITriggerableBackgroundJob). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
public interface IRefreshTokenCleanupScheduler
{
    /// <summary>
    /// Agenda a limpeza em background sem bloquear o caller.
    /// Não lança exceções para o fluxo de autenticação.
    /// Respeita <c>Enabled</c>, cooldown <c>MinIntervalMinutes</c> e exclusão mútua de execução.
    /// </summary>
    void TrySchedule();

    /// <summary>
    /// Dispara em paralelo (ThreadPool, sem bloquear a thread chamadora) a remoção de refresh tokens
    /// ativos excedentes do usuário especificado além de <c>MaxActiveTokensPerUser</c>.
    /// </summary>
    /// <param name="userKinkId">Identificador do usuário.</param>
    void ScheduleTrimUserActiveTokens(long userKinkId);
}
