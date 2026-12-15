namespace KinkConsentManager.Core.Domain.Options;

/// <summary>
/// Opções do orquestrador de catálogo do checklist (<c>ChecklistCatalog</c>).
/// </summary>
public sealed class ChecklistCatalogOptions
{
    /// <summary>Nome da seção de configuração em <c>appsettings.json</c>.</summary>
    public const string SectionName = "ChecklistCatalog";

    /// <summary>Origem padrão do catálogo.</summary>
    public const string DefaultSource = "embedded";

    /// <summary>Origem do catálogo (<c>embedded</c> agora; <c>database</c> e <c>blob</c> no futuro).</summary>
    public string Source { get; set; } = DefaultSource;
}
