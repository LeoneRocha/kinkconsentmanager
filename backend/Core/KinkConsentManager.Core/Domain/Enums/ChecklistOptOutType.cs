namespace KinkConsentManager.Core.Domain.Enums;

/// <summary>Recusa de resposta em pergunta sem escala. Valores congelados: nunca renumerar nem reutilizar (contrato de persistência e de API).</summary>
public enum ChecklistOptOutType : byte
{
    /// <summary>Não se aplica (<c>not_applicable</c>); 0 não é ausência.</summary>
    NotApplicable = 0,

    /// <summary>Prefiro não responder (<c>prefer_not_to_answer</c>).</summary>
    PreferNotToAnswer = 1
}
