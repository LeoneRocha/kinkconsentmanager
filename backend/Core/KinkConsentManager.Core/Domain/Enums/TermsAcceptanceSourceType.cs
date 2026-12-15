namespace KinkConsentManager.Core.Domain.Enums;

/// <summary>Origem do registro de aceitação dos Termos de Uso.</summary>
public enum TermsAcceptanceSourceType : short
{
    /// <summary>Valor não informado/inválido.</summary>
    None = 0,

    /// <summary>Aceite marcado durante o cadastro por e-mail.</summary>
    EmailRegistration = 1,

    /// <summary>Aceite confirmado no popup após login externo ou autenticação sem aceite prévio.</summary>
    ExternalLoginPrompt = 2
}
