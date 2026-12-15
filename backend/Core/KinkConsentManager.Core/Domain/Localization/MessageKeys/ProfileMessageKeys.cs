namespace KinkConsentManager.Core.Domain.Localization.MessageKeys;

/// <summary>Chaves canônicas de mensagens do fluxo de perfil do usuário.</summary>
public static class ProfileMessageKeys
{
    /// <summary>Perfil recuperado com sucesso.</summary>
    public const string ProfileRetrieved = "Profile.Retrieved";

    /// <summary>Perfil salvo com sucesso.</summary>
    public const string ProfileSaved = "Profile.Saved";

    /// <summary>Perfil inexistente para o usuário.</summary>
    public const string ProfileNotFound = "Profile.NotFound";

    /// <summary>Falha de validação no upsert do perfil.</summary>
    public const string ProfileValidationFailed = "Profile.ValidationFailed";

    /// <summary>Perfil obrigatório para incluir interesses no link de compartilhamento.</summary>
    public const string ProfileRequiredForShareInclude = "Profile.RequiredForShareInclude";

    /// <summary>Resposta padrão do checklist referencia pergunta inexistente no catálogo.</summary>
    public const string ChecklistDefaultsUnknownQuestion = "Profile.ChecklistDefaults.UnknownQuestion";

    /// <summary>Resposta padrão do checklist em pergunta que não é elegível ao perfil.</summary>
    public const string ChecklistDefaultsNotEligible = "Profile.ChecklistDefaults.NotEligible";

    /// <summary>Resposta padrão do checklist com opção inválida para a pergunta.</summary>
    public const string ChecklistDefaultsInvalidOption = "Profile.ChecklistDefaults.InvalidOption";

    /// <summary>Resposta padrão do checklist usa "Outro" em pergunta que não o permite.</summary>
    public const string ChecklistDefaultsOtherNotAllowed = "Profile.ChecklistDefaults.OtherNotAllowed";

    /// <summary>Texto da resposta padrão do checklist acima do tamanho máximo da pergunta.</summary>
    public const string ChecklistDefaultsTextTooLong = "Profile.ChecklistDefaults.TextTooLong";

    /// <summary>Resposta padrão do checklist com formato inconsistente com o tipo da pergunta.</summary>
    public const string ChecklistDefaultsInvalidValue = "Profile.ChecklistDefaults.InvalidValue";
}
