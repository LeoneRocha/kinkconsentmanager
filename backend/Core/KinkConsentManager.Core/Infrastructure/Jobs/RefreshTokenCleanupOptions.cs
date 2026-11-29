namespace KinkConsentManager.Core.Infrastructure.Jobs;

/// <summary>
/// Opções de limpeza (purge) de refresh tokens expirados além da janela de retenção.
/// Configurável por <c>appsettings</c> (<see cref="SectionName"/>) ou Application Settings
/// (ex.: <c>RefreshTokenCleanup__RetentionDays</c>, <c>RefreshTokenCleanup__HostedService__Enabled</c>).
/// </summary>
public sealed class RefreshTokenCleanupOptions
{
    /// <summary>Nome da seção de configuração.</summary>
    public const string SectionName = "RefreshTokenCleanup";

    /// <summary>Master switch: liga/desliga qualquer purge (RefreshToken + HostedService).</summary>
    public bool Enabled { get; set; } = true;

    /// <summary>
    /// Dias após <c>ExpiresAtUtc</c> em que o registro ainda é mantido.
    /// Elegível quando <c>ExpiresAtUtc &lt; UtcNow − RetentionDays</c>.
    /// </summary>
    public int RetentionDays { get; set; } = 7;

    /// <summary>Máximo de linhas por comando de exclusão.</summary>
    public int BatchSize { get; set; } = 500;

    /// <summary>
    /// Intervalo mínimo entre execuções efetivas disparadas via <c>RefreshToken</c> (anti-stampede).
    /// <c>0</c> desativa o cooldown.
    /// </summary>
    public int MinIntervalMinutes { get; set; } = 60;

    /// <summary>Opções do <c>BackgroundService</c> opcional (opt-in; padrão desligado no App Service).</summary>
    public RefreshTokenCleanupHostedServiceOptions HostedService { get; set; } = new();

    /// <summary>Retenção efetiva com fallback seguro para 7 dias.</summary>
    public int EffectiveRetentionDays => RetentionDays > 0 ? RetentionDays : 7;

    /// <summary>Tamanho de lote efetivo com fallback para 500.</summary>
    public int EffectiveBatchSize => BatchSize > 0 ? BatchSize : 500;

    /// <summary>Cooldown efetivo; valores negativos caem para 60.</summary>
    public int EffectiveMinIntervalMinutes => MinIntervalMinutes < 0 ? 60 : MinIntervalMinutes;
}

/// <summary>
/// Opções do HostedService periódico de limpeza de refresh tokens.
/// Padrão <see cref="Enabled"/> = <c>false</c> para não consumir recurso em loop no App Service da API.
/// </summary>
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
