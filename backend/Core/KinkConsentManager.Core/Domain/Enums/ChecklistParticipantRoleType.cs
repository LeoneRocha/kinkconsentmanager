namespace KinkConsentManager.Core.Domain.Enums;

/// <summary>Papel de participante do checklist. Valores congelados: nunca renumerar nem reutilizar (contrato de persistência e de API).</summary>
public enum ChecklistParticipantRoleType : byte
{
    /// <summary><c>top</c>.</summary>
    Top = 0,

    /// <summary><c>bottom</c>.</summary>
    Bottom = 1,

    /// <summary><c>switch</c>.</summary>
    Switch = 2,

    /// <summary><c>dominant</c>.</summary>
    Dominant = 3,

    /// <summary><c>submissive</c>.</summary>
    Submissive = 4,

    /// <summary><c>sadist</c>.</summary>
    Sadist = 5,

    /// <summary><c>masochist</c>.</summary>
    Masochist = 6,

    /// <summary><c>fetishist</c>.</summary>
    Fetishist = 7,

    /// <summary><c>rigger</c>.</summary>
    Rigger = 8,

    /// <summary><c>bunny</c>.</summary>
    Bunny = 9,

    /// <summary><c>other</c>.</summary>
    Other = 10
}
