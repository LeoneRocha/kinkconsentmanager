namespace KinkConsentManager.Core.Domain.Enums;

/// <summary>Grupo de ordenação de um grupo de perguntas: os de escolha aparecem antes dos de escala. Valores congelados: nunca renumerar nem reutilizar (contrato do catálogo).</summary>
public enum ChecklistOrderGroupType : byte
{
    /// <summary>Perguntas de escolha (única ou múltipla) e de texto; 0 não é ausência.</summary>
    MultipleChoice = 0,

    /// <summary>Perguntas de escala.</summary>
    ScaleChoice = 1
}
