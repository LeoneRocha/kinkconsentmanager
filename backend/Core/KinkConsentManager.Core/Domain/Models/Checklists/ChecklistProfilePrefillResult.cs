namespace KinkConsentManager.Core.Domain.Models.Checklists;

/// <summary>Resultado do pré-preenchimento do checklist a partir do perfil.</summary>
/// <param name="Entries">Entradas <c>prefilled</c> prontas para o documento v2, na ordem do catálogo.</param>
/// <param name="DiscardedCount">Quantidade de padrões descartados (obsoletos, inelegíveis ou inválidos). Só o número é logado.</param>
public sealed record ChecklistProfilePrefillResult(
    IReadOnlyList<ChecklistAnswerEntry> Entries,
    int DiscardedCount)
{
    /// <summary>Resultado sem nenhuma entrada e sem descartes.</summary>
    public static ChecklistProfilePrefillResult Empty { get; } = new([], 0);
}
