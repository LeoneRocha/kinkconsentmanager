using SmartCoreHub.Core.SDK.Infrastructure.Jobs;

namespace KinkConsentManager.Core.Infrastructure.Jobs;

/// <summary>
/// Opções de limpeza (purge) de refresh tokens expirados, revogados além de 24h ou excedentes por usuário.
/// Configurável por <c>appsettings</c> (<see cref="SectionName"/>) ou Application Settings
/// (ex.: <c>RefreshTokenCleanup__RevokedRetentionHours</c>, <c>RefreshTokenCleanup__MaxRetainedRevokedPerUser</c>).
/// </summary>
public sealed class RefreshTokenCleanupOptions : PeriodicJobOptions
{
    /// <summary>Nome da seção de configuração.</summary>
    public const string SectionName = "RefreshTokenCleanup";

    /// <summary>
    /// Fallback de retenção em dias caso <see cref="RevokedRetentionHours"/> não seja informado positivamente.
    /// </summary>
    public int RetentionDays { get; set; } = 1;

    /// <summary>
    /// Horas após <c>ExpiresAtUtc</c> antes de excluir tokens expirados (<c>0</c> exclui imediatamente ao expirar).
    /// </summary>
    public int ExpiredRetentionHours { get; set; } = 0;

    /// <summary>
    /// Horas após <c>RevokedAtUtc</c> (ou desativação) durante as quais um token revogado pode permanecer retido (padrão: 24h).
    /// </summary>
    public int RevokedRetentionHours { get; set; } = 24;

    /// <summary>
    /// Limite máximo de tokens revogados recentes mantidos por usuário para Reuse Detection (<c>0</c> desativa o teto por usuário).
    /// </summary>
    public int MaxRetainedRevokedPerUser { get; set; } = 2;

    /// <summary>
    /// Limite máximo de refresh tokens ativos e válidos (não revogados e não expirados) mantidos por usuário (<c>0</c> desativa o teto).
    /// </summary>
    public int MaxActiveTokensPerUser { get; set; } = 3;

    /// <summary>Máximo de linhas por comando de exclusão.</summary>
    public int BatchSize { get; set; } = 500;

    /// <summary>Retenção efetiva em dias com fallback seguro para 1 dia.</summary>
    public int EffectiveRetentionDays => RetentionDays > 0 ? RetentionDays : 1;

    /// <summary>Retenção efetiva para tokens expirados (em horas; fallback 0 = imediato).</summary>
    public int EffectiveExpiredRetentionHours => ExpiredRetentionHours >= 0 ? ExpiredRetentionHours : 0;

    /// <summary>Retenção efetiva para tokens revogados/inativos (em horas; fallback via <see cref="RetentionDays"/> ou 24h).</summary>
    public int EffectiveRevokedRetentionHours
    {
        get
        {
            if (RevokedRetentionHours > 0)
            {
                return RevokedRetentionHours;
            }

            return EffectiveRetentionDays * 24;
        }
    }

    /// <summary>Teto efetivo de tokens revogados mantidos por usuário (fallback 2).</summary>
    public int EffectiveMaxRetainedRevokedPerUser => MaxRetainedRevokedPerUser >= 0 ? MaxRetainedRevokedPerUser : 2;

    /// <summary>Teto efetivo de tokens ativos válidos mantidos por usuário (fallback 3).</summary>
    public int EffectiveMaxActiveTokensPerUser => MaxActiveTokensPerUser >= 0 ? MaxActiveTokensPerUser : 3;

    /// <summary>Tamanho de lote efetivo com fallback para 500.</summary>
    public int EffectiveBatchSize => BatchSize > 0 ? BatchSize : 500;
}
