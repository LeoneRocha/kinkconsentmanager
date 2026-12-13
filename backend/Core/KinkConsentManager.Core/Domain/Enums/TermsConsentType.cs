namespace KinkConsentManager.Core.Domain.Enums;

/// <summary>Tipo de termo/consentimento aceito pelo usuário.</summary>
public enum TermsConsentType : short
{
    /// <summary>Valor não informado/inválido.</summary>
    None = 0,

    /// <summary>Termos de Uso da plataforma e site.</summary>
    TermsOfUse = 1
}
