namespace KinkConsentManager.Core.Domain.Localization.MessageKeys;

/// <summary>
/// Catálogo único de chaves canônicas para todos os validadores do domínio.
/// Chaves iniciadas por 'SmartCoreHub.Core.SDK.' usam diretamente os recursos nativos do SDK.
/// </summary>
public static class ValidationMessageKeys
{
    /// <summary>Campo obrigatório.</summary>
    public const string RequiredField = "SmartCoreHub.Core.SDK.Validation.RequiredField";

    /// <summary>Formato de e-mail inválido.</summary>
    public const string InvalidEmail = "SmartCoreHub.Core.SDK.Validation.InvalidEmail";

    /// <summary>Comprimento mínimo não atingido.</summary>
    public const string MinimumLength = "SmartCoreHub.Core.SDK.Validation.MinimumLength";

    /// <summary>Comprimento máximo excedido.</summary>
    public const string MaximumLength = "SmartCoreHub.Core.SDK.Validation.MaximumLength";

    /// <summary>Senhas não conferem.</summary>
    public const string PasswordsDoNotMatch = "SmartCoreHub.Core.SDK.Validation.PasswordsDoNotMatch";

    /// <summary>Formato inválido.</summary>
    public const string InvalidFormat = "SmartCoreHub.Core.SDK.Validation.InvalidFormat";

    /// <summary>Falha genérica de validação.</summary>
    public const string Failed = "SmartCoreHub.Core.SDK.Validation.Failed";

    /// <summary>Senha não pode conter espaços em branco.</summary>
    public const string PasswordNoWhitespace = "Validation.Password.NoWhitespace";

    /// <summary>Senha requer pelo menos uma letra maiúscula.</summary>
    public const string PasswordUppercaseRequired = "Validation.Password.UppercaseRequired";

    /// <summary>Senha requer pelo menos uma letra minúscula.</summary>
    public const string PasswordLowercaseRequired = "Validation.Password.LowercaseRequired";

    /// <summary>Senha requer pelo menos um número.</summary>
    public const string PasswordDigitRequired = "Validation.Password.DigitRequired";

    /// <summary>Senha requer pelo menos um caractere especial.</summary>
    public const string PasswordSpecialCharRequired = "Validation.Password.SpecialCharRequired";

    /// <summary>Login possui caracteres inválidos.</summary>
    public const string LoginInvalidCharacters = "Validation.Login.InvalidCharacters";

    /// <summary>Refresh token inválido.</summary>
    public const string RefreshTokenInvalid = "Validation.RefreshToken.Invalid";

    /// <summary>Payload JSON do checklist inválido.</summary>
    public const string ReportInvalidJson = "Validation.Report.InvalidJson";

    /// <summary>Payload AnswersJson deve ser um objeto JSON válido.</summary>
    public const string ChecklistInvalidJson = "Validation.Checklist.InvalidJson";

    /// <summary>Idioma do checklist não suportado.</summary>
    public const string ChecklistInvalidLanguage = "Validation.Checklist.InvalidLanguage";

    /// <summary>Tamanho do payload do checklist excede o limite permitido.</summary>
    public const string ChecklistPayloadTooLarge = "Validation.Checklist.PayloadTooLarge";

    /// <summary>Versão de schema do checklist não suportada.</summary>
    public const string ChecklistUnsupportedSchema = "Validation.Checklist.UnsupportedSchema";

    /// <summary>Questão do checklist sem resposta válida para marcá-lo como completo.</summary>
    public const string ChecklistQuestionUnanswered = "Validation.Checklist.QuestionUnanswered";

    /// <summary><c>formatVersion</c> das respostas do checklist não suportado.</summary>
    public const string ChecklistUnsupportedFormatVersion = "Validation.Checklist.UnsupportedFormatVersion";

    /// <summary>Resposta referencia uma pergunta inexistente no checklist.</summary>
    public const string ChecklistUnknownQuestion = "Validation.Checklist.UnknownQuestion";

    /// <summary>Resposta referencia uma opção inválida para a pergunta.</summary>
    public const string ChecklistInvalidOption = "Validation.Checklist.InvalidOption";

    /// <summary>Origem da resposta não suportada.</summary>
    public const string ChecklistUnsupportedOrigin = "Validation.Checklist.UnsupportedOrigin";

    /// <summary>Status de revisão inválido ou não permitido para a pergunta.</summary>
    public const string ChecklistInvalidReviewStatus = "Validation.Checklist.InvalidReviewStatus";

    /// <summary>Opção "outro" usada em pergunta que não a permite.</summary>
    public const string ChecklistOtherNotAllowed = "Validation.Checklist.OtherNotAllowed";

    /// <summary>Listas paralelas de opções com tamanhos diferentes.</summary>
    public const string ChecklistInconsistentOptionLists = "Validation.Checklist.InconsistentOptionLists";

    /// <summary>Texto de "outro" maior que o <c>maxLength</c> da pergunta.</summary>
    public const string ChecklistOtherTextTooLong = "Validation.Checklist.OtherTextTooLong";

    /// <summary>Corpo v1 rejeitado porque <c>ChecklistFormat:AcceptLegacyWrites</c> está desligado.</summary>
    public const string ChecklistLegacyFormatNotAccepted = "Validation.Checklist.LegacyFormatNotAccepted";

    /// <summary>Respostas salvas ilegíveis (JSON corrompido ou fora do formato v3): a mescla do app antigo é recusada e o salvo fica intacto.</summary>
    public const string ChecklistStoredAnswersUnreadable = "Validation.Checklist.StoredAnswersUnreadable";

    /// <summary>Versão do checklist inválida ou sem catálogo registrado.</summary>
    public const string ChecklistVersionTypeInvalid = "Validation.Checklist.VersionType.Invalid";

    /// <summary>Tentativa de mudar o checklist salvo para uma edição que a matriz de troca não permite.</summary>
    public const string ChecklistVersionTypeDowngrade = "Validation.Checklist.VersionType.Downgrade";

    /// <summary>Aceite explícito dos Termos de Uso é obrigatório.</summary>
    public const string TermsAcceptanceRequired = "Validation.TermsAcceptanceRequired";
}
