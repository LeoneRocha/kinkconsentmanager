namespace KinkConsentManager.Core.Infrastructure.Jobs;

/// <summary>
/// Opções de limpeza (purge) de refresh tokens expirados, revogados além de 24h ou excedentes por usuário.
/// Configurável por <c>appsettings</c> (<see cref="SectionName"/>) ou Application Settings
/// (ex.: <c>RefreshTokenCleanup__RevokedRetentionHours</c>, <c>RefreshTokenCleanup__MaxRetainedRevokedPerUser</c>).
/// </summary>
[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (D.2 opções de job periódico; destino sugerido: SmartCoreHub.Core.SDK.Infrastructure.Jobs.PeriodicJobOptions). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
public sealed class RefreshTokenCleanupOptions
{
    /// <summary>Nome da seção de configuração.</summary>
    public const string SectionName = "RefreshTokenCleanup";

    /// <summary>Master switch: liga/desliga qualquer purge (Auth/RefreshToken + HostedService).</summary>
    public bool Enabled { get; set; } = true;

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

    /// <summary>
    /// Intervalo mínimo entre execuções efetivas disparadas pelos fluxos de autenticação (anti-stampede).
    /// <c>0</c> desativa o cooldown.
    /// </summary>
    public int MinIntervalMinutes { get; set; } = 30;

    /// <summary>Opções do <c>BackgroundService</c> opcional (opt-in; padrão desligado no App Service).</summary>
    public RefreshTokenCleanupHostedServiceOptions HostedService { get; set; } = new();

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

    /// <summary>Cooldown efetivo; valores negativos caem para 30.</summary>
    public int EffectiveMinIntervalMinutes => MinIntervalMinutes < 0 ? 30 : MinIntervalMinutes;
}

/// <summary>
/// Opções do HostedService periódico de limpeza de refresh tokens.
/// Padrão <see cref="Enabled"/> = <c>false</c> para não consumir recurso em loop no App Service da API.
/// </summary>
[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (D.2 opções de job periódico; destino sugerido: SmartCoreHub.Core.SDK.Infrastructure.Jobs.PeriodicJobOptions). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
public sealed class RefreshTokenCleanupHostedServiceOptions
{
    /// <summary>Opt-in do <c>BackgroundService</c>. Manter <c>false</c> no App Service da API.</summary>
    public bool Enabled { get; set; }

    /// <summary>Intervalo entre ciclos quando o HostedService está ligado.</summary>
    public int IntervalHours { get; set; } = 24;

    /// <summary>Atraso após o start do host antes do primeiro ciclo (somente se ativo).</summary>
    public int InitialDelaySeconds { get; set; } = 60;

    /// <summary>Intervalo efetivo com fallback para 24 horas.</summary>
    public int EffectiveIntervalHours => IntervalHours > 0 ? IntervalHours : 24;

    /// <summary>Delay inicial efetivo; valores negativos caem para 60.</summary>
    public int EffectiveInitialDelaySeconds => InitialDelaySeconds >= 0 ? InitialDelaySeconds : 60;
}
