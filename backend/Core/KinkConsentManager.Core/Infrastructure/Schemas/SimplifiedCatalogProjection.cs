using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Enums;

namespace KinkConsentManager.Core.Infrastructure.Schemas;

/// <summary>Projeta a Completa na Simplificada: só escala, com os níveis 0, 1, 3 e 4.</summary>
internal static class SimplifiedCatalogProjection
{
    /// <summary>Níveis aceitos na Simplificada. O 0 permanece porque o link Pular o grava.</summary>
    private static readonly HashSet<ChecklistScaleLevelType> AllowedScales =
    [
        ChecklistScaleLevelType.NotApplicable,
        ChecklistScaleLevelType.HardLimit,
        ChecklistScaleLevelType.Curious,
        ChecklistScaleLevelType.Enjoy,
    ];

    /// <summary>
    /// Filtra a Completa para a Simplificada. Falha se a definição recebida não declarar <see cref="ChecklistVersionType.Complete"/>.
    /// </summary>
    /// <param name="complete">Definição já parseada da edição Completa.</param>
    /// <returns>Definição com <c>VersionType</c> Simplificada, só perguntas de escala e grupos que ainda tenham pergunta.</returns>
    /// <exception cref="InvalidOperationException">Quando a definição não é a Completa; a mensagem não inclui o conteúdo do catálogo.</exception>
    public static ChecklistSchemaDefinition Apply(ChecklistSchemaDefinition complete)
    {
        ArgumentNullException.ThrowIfNull(complete);

        if (complete.VersionType != ChecklistVersionType.Complete)
        {
            throw new InvalidOperationException(
                "Checklist catalog validation failed: simplified projection requires the Complete catalog.");
        }

        var items = complete.Items
            .Where(item => item.Type == ChecklistQuestionType.ScaleMatrix)
            .ToList()
            .AsReadOnly();
        var remainingGroupUids = items.Select(item => item.GroupUid).ToHashSet(StringComparer.Ordinal);
        var groups = complete.Groups
            .Where(group => remainingGroupUids.Contains(group.GroupUid))
            .ToList()
            .AsReadOnly();
        var validScales = complete.ValidScales
            .Where(AllowedScales.Contains)
            .ToHashSet();

        return complete with
        {
            ValidScales = validScales,
            Groups = groups,
            Items = items,
            VersionType = ChecklistVersionType.Simplified,
        };
    }
}
