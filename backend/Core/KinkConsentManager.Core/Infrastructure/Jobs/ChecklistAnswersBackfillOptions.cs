namespace KinkConsentManager.Core.Infrastructure.Jobs;

/// <summary>
/// Opções do job em lote que converte <c>AnswersJson</c> v1 e v2 em v3 (<c>ChecklistAnswersBackfill</c>).
/// Seguro por padrão: desligado e em <see cref="DryRun"/>.
/// </summary>
public sealed class ChecklistAnswersBackfillOptions
{
    /// <summary>Nome da seção de configuração em <c>appsettings.json</c>.</summary>
    public const string SectionName = "ChecklistAnswersBackfill";

    /// <summary>Tamanho de lote padrão.</summary>
    public const int DefaultBatchSize = 200;

    /// <summary>Opt-in do job executado uma vez após o start do host.</summary>
    public bool Enabled { get; set; }

    /// <summary>Quando <c>true</c>, apenas conta o que seria convertido, sem gravar.</summary>
    public bool DryRun { get; set; } = true;

    /// <summary>Quantidade de checklists lidos por lote.</summary>
    public int BatchSize { get; set; } = DefaultBatchSize;

    /// <summary>Cursor de retomada: só processa checklists com <c>Id</c> maior que este valor.</summary>
    public long StartAfterId { get; set; }

    /// <summary>Atraso após o start do host antes da execução.</summary>
    public int InitialDelaySeconds { get; set; } = 30;

    /// <summary>Tamanho de lote efetivo com fallback para <see cref="DefaultBatchSize"/>.</summary>
    public int EffectiveBatchSize => BatchSize > 0 ? BatchSize : DefaultBatchSize;

    /// <summary>Cursor efetivo (valores negativos viram 0).</summary>
    public long EffectiveStartAfterId => StartAfterId > 0 ? StartAfterId : 0;

    /// <summary>Delay inicial efetivo (valores negativos viram 0).</summary>
    public int EffectiveInitialDelaySeconds => InitialDelaySeconds > 0 ? InitialDelaySeconds : 0;
}
