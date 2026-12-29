using KinkConsentManager.Core.Domain.Enums;

namespace KinkConsentManager.Core.Domain.Models.Checklists;

/// <summary>Trocas de edição que preservam respostas. O valor do enum não indica ordem.</summary>
public static class ChecklistVersionTransitions
{
    /// <summary>Indica se a troca sobe para a Completa a partir da Mínima ou da Simplificada.</summary>
    /// <param name="from">Edição salva.</param>
    /// <param name="to">Edição pedida.</param>
    public static bool IsUpgrade(ChecklistVersionType from, ChecklistVersionType to) =>
        to == ChecklistVersionType.Complete
        && from is ChecklistVersionType.Minimal or ChecklistVersionType.Simplified;

    /// <summary>Indica se o checklist pode permanecer na mesma edição ou subir para a Completa.</summary>
    /// <param name="from">Edição salva.</param>
    /// <param name="to">Edição pedida.</param>
    public static bool IsAllowed(ChecklistVersionType from, ChecklistVersionType to) =>
        from == to || IsUpgrade(from, to);
}
