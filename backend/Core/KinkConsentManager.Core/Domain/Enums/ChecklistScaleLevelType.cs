namespace KinkConsentManager.Core.Domain.Enums;

/// <summary>Nível da escala de resposta. Valores congelados: nunca renumerar nem reutilizar (contrato de persistência e de API).</summary>
public enum ChecklistScaleLevelType : byte
{
    /// <summary>Não se aplica (<c>not_applicable</c>); 0 é válido e nunca é ausência.</summary>
    NotApplicable = 0,

    /// <summary>Limite rígido (<c>hard_limit</c>).</summary>
    HardLimit = 1,

    /// <summary>Limite flexível (<c>soft_limit</c>).</summary>
    SoftLimit = 2,

    /// <summary>Curioso (<c>curious</c>).</summary>
    Curious = 3,

    /// <summary>Gosta (<c>enjoy</c>).</summary>
    Enjoy = 4,

    /// <summary>Favorito (<c>favorite</c>).</summary>
    Favorite = 5
}
