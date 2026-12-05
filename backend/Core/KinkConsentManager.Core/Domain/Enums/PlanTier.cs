namespace KinkConsentManager.Core.Domain.Enums;

/// <summary>Plano comercial da conta (prepara limites de checklist/share).</summary>
public enum PlanTier : short
{
    /// <summary>Plano gratuito.</summary>
    Free = 0,

    /// <summary>Plano pago.</summary>
    Paid = 1
}
