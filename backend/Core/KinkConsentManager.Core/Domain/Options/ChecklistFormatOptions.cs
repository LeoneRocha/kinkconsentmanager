namespace KinkConsentManager.Core.Domain.Options;

/// <summary>
/// Opções de formato do <c>AnswersJson</c> do checklist (<c>ChecklistFormat</c>).
/// </summary>
public sealed class ChecklistFormatOptions
{
    /// <summary>Nome da seção de configuração em <c>appsettings.json</c>.</summary>
    public const string SectionName = "ChecklistFormat";

    /// <summary>
    /// Quando <c>true</c>, a leitura de um registro v1 ou v2 regrava o payload em v3 numérico (com CAS em <c>Version</c>,
    /// sem incrementar <c>Version</c> nem alterar <c>UpdatedAt</c>). Registros já v3 ou com valor não mapeado
    /// nunca são regravados. Desligado por padrão.
    /// </summary>
    public bool PersistOnRead { get; set; }

    /// <summary>
    /// Quando <c>false</c>, um corpo v1 no upsert é rejeitado com 400. Ligado por padrão (clientes antigos).
    /// </summary>
    public bool AcceptLegacyWrites { get; set; } = true;
}
