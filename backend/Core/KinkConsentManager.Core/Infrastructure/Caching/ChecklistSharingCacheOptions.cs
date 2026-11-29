namespace KinkConsentManager.Core.Infrastructure.Caching;

/// <summary>
/// Opções de cache em memória para checklists públicos compartilhados via <c>GetByShareTokenAsync</c>.
/// Configurável por <c>appsettings</c> (<see cref="SectionName"/>) ou variável de ambiente
/// <c>ChecklistSharing__Cache__ExpirationMinutes</c>.
/// </summary>
public sealed class ChecklistSharingCacheOptions
{
    /// <summary>Nome da seção de configuração.</summary>
    public const string SectionName = "ChecklistSharing:Cache";

    /// <summary>Habilita/desabilita o cache de share tokens.</summary>
    public bool Enabled { get; set; } = true;

    /// <summary>
    /// Tempo de expiração absoluta em minutos (padrão: 5).
    /// Valores &lt;= 0 desativam a escrita em cache.
    /// </summary>
    public int ExpirationMinutes { get; set; } = 5;

    /// <summary>Indica se o cache está efetivamente utilizável.</summary>
    public bool IsEffective => Enabled && ExpirationMinutes > 0;

    /// <summary>TTL absoluto derivado de <see cref="ExpirationMinutes"/>.</summary>
    public TimeSpan AbsoluteExpiration => TimeSpan.FromMinutes(Math.Max(1, ExpirationMinutes));
}
