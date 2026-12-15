namespace KinkConsentManager.Core.Domain.Enums;

/// <summary>Status de revisão de uma resposta. Valores congelados: nunca renumerar nem reutilizar (contrato de persistência e de API).</summary>
public enum ChecklistReviewStatusType : byte
{
    /// <summary>Pré-preenchida pelo perfil (<c>prefilled</c>); 0 não é ausência.</summary>
    Prefilled = 0,

    /// <summary>Revisada pelo usuário (<c>reviewed</c>).</summary>
    Reviewed = 1
}
