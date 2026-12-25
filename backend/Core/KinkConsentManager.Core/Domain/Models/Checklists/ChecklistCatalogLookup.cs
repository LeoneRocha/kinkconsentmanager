using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Services;

namespace KinkConsentManager.Core.Domain.Models.Checklists;

/// <summary>Consulta de perguntas e opções em todas as edições com catálogo registrado.</summary>
internal static class ChecklistCatalogLookup
{
    /// <summary>
    /// Indica se a pergunta existe em alguma edição. Separa a pergunta removida do catálogo (descartável) da pergunta de
    /// outra edição (que não pode ser perdida em silêncio).
    /// </summary>
    /// <param name="resolver">Resolvedor do catálogo.</param>
    /// <param name="schemaVersion">Versão do schema.</param>
    /// <param name="questionUidOrLegacyId">UID ou ID legado da pergunta.</param>
    public static bool ExistsInAnyEdition(this IChecklistAnswerKeyResolver resolver, string schemaVersion, string questionUidOrLegacyId) =>
        Enum.GetValues<ChecklistVersionType>()
            .Any(edition => resolver.ForVersion(edition).TryResolveQuestion(schemaVersion, questionUidOrLegacyId, out _));

    /// <summary>
    /// Indica se a opção existe em alguma pergunta de alguma edição. Separa a opção removida do catálogo (descartável) da
    /// opção de outra pergunta (que é recusada).
    /// </summary>
    /// <param name="catalog">Catálogo estrutural.</param>
    /// <param name="schemaVersion">Versão do schema.</param>
    /// <param name="optionUidOrLegacyId">UID ou ID legado da opção.</param>
    public static bool OptionExistsInAnyEdition(this IChecklistSchemaCatalog catalog, string schemaVersion, string optionUidOrLegacyId) =>
        Enum.GetValues<ChecklistVersionType>()
            .Select(edition => catalog.GetSchema(edition, schemaVersion))
            .Any(schema => schema is not null && schema.Items.Any(item => item.Options.Any(option =>
                string.Equals(option.OptionUid, optionUidOrLegacyId, StringComparison.Ordinal)
                || string.Equals(option.LegacyId, optionUidOrLegacyId, StringComparison.Ordinal))));
}
