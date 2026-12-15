namespace KinkConsentManager.Core.Domain.Enums;

/// <summary>Tipo de pergunta do checklist. Valores congelados: nunca renumerar nem reutilizar (contrato de persistência e de API).</summary>
public enum ChecklistQuestionType : byte
{
    /// <summary>Escolha única (<c>single_choice</c>).</summary>
    SingleChoice = 0,

    /// <summary>Múltipla escolha (<c>multiple_choice</c>).</summary>
    MultipleChoice = 1,

    /// <summary>Texto restrito (<c>restricted_text</c>).</summary>
    RestrictedText = 2,

    /// <summary>Matriz de escala (<c>scale_matrix</c>).</summary>
    ScaleMatrix = 3
}
