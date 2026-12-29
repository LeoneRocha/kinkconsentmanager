namespace KinkConsentManager.Core.Domain.Models.Checklists;

/// <summary>Pergunta retirada do catálogo cuja resposta passa a valer para a pergunta que permanece.</summary>
/// <param name="TargetId">ID legado da pergunta que permanece.</param>
/// <param name="RetiredId">ID legado da pergunta aposentada.</param>
/// <param name="RetiredUid">UID da pergunta aposentada.</param>
public sealed record ChecklistMergedQuestion(string TargetId, string RetiredId, string RetiredUid);

/// <summary>Perguntas unificadas por decisão do PO; o frontend mantém o mesmo mapa em <c>merged-questions.ts</c>.</summary>
public static class ChecklistMergedQuestions
{
    /// <summary>Todas as unificações.</summary>
    public static IReadOnlyList<ChecklistMergedQuestion> All { get; } =
    [
        new("item_phone_sex_others", "item_phone_sex_partner", "question_f70ab8e7-a6dc-4d04-b022-800fca250f0d")
    ];

    /// <summary>Busca a unificação pelo UID ou ID legado da pergunta aposentada; <c>null</c> quando não é uma.</summary>
    /// <param name="questionUidOrLegacyId">UID ou ID legado da pergunta.</param>
    public static ChecklistMergedQuestion? FindByRetiredKey(string questionUidOrLegacyId) =>
        All.FirstOrDefault(question =>
            string.Equals(question.RetiredUid, questionUidOrLegacyId, StringComparison.Ordinal)
            || string.Equals(question.RetiredId, questionUidOrLegacyId, StringComparison.Ordinal));
}
