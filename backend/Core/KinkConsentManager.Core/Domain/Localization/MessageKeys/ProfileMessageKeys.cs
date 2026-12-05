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
}
