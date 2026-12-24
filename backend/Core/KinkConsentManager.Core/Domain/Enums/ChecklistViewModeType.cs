namespace KinkConsentManager.Core.Domain.Enums;

/// <summary>Modo de preenchimento gravado junto das respostas. Valores congelados: nunca renumerar nem reutilizar (contrato de persistência e de API).</summary>
public enum ChecklistViewModeType : byte
{
    /// <summary>Modo Clássico; 0 não é ausência.</summary>
    Classic = 0,

    /// <summary>Preenchimento Rápido.</summary>
    QuickFill = 1,

    /// <summary>Modo Guiado.</summary>
    Stepper = 2,

    /// <summary>Página Única.</summary>
    Full = 3
}
