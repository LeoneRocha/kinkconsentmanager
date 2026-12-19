namespace KinkConsentManager.Core.Domain.Enums;

/// <summary>Motivo pelo qual um aceite dos Termos de Uso foi arquivado (a linha é solta do usuário na tabela única de aceites).</summary>
public enum TermsArchiveReasonType : short
{
    /// <summary>Valor não informado/inválido.</summary>
    None = 0,

    /// <summary>A conta foi excluída definitivamente (<c>R-GOV-ACCOUNT-DELETION</c>).</summary>
    AccountDeleted = 1,

    /// <summary>O aceite foi substituído por um aceite de versão mais nova dos Termos.</summary>
    SupersededByNewVersion = 2
}
