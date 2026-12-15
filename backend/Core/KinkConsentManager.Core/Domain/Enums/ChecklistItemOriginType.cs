namespace KinkConsentManager.Core.Domain.Enums;

/// <summary>Origem de uma pergunta do checklist. Valores congelados: nunca renumerar nem reutilizar (contrato de persistência e de API).</summary>
public enum ChecklistItemOriginType : byte
{
    /// <summary>Pergunta do catálogo base (<c>base</c>).</summary>
    Base = 0,

    /// <summary>Reservado (<c>custom</c>): não é gravado nem aceito na entrada.</summary>
    Custom = 1
}
