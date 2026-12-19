namespace KinkConsentManager.Core.Domain.Enums;

/// <summary>Versão dos Termos de Uso aceita pelo usuário (armazenamento compacto em <see langword="short"/>).</summary>
public enum TermsConsentVersionType : short
{
    /// <summary>Versão não informada/inválida.</summary>
    None = 0,

    /// <summary>Versão 1.0.0 dos Termos de Uso.</summary>
    V1_0_0 = 1,

    /// <summary>Versão 1.1.0 dos Termos de Uso (consentimento sobre dados íntimos e registro do aceite).</summary>
    V1_1_0 = 2
}
