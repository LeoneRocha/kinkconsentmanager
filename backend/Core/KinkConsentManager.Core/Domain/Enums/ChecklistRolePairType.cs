namespace KinkConsentManager.Core.Domain.Enums;

/// <summary>Par de papéis de uma pergunta ou grupo. Valores congelados: nunca renumerar nem reutilizar (contrato de persistência e de API).</summary>
public enum ChecklistRolePairType : byte
{
    /// <summary>Geral (<c>general</c>).</summary>
    General = 0,

    /// <summary>Dar e receber (<c>giving_receiving</c>).</summary>
    GivingReceiving = 1,

    /// <summary>Dominante e submisso (<c>dominant_submissive</c>).</summary>
    DominantSubmissive = 2,

    /// <summary>Si e parceiro (<c>self_partner</c>).</summary>
    SelfPartner = 3
}
