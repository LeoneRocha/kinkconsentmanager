namespace KinkConsentManager.Core.Domain.Security;

/// <summary>
/// Contexto imutável de um payload protegido pelo envelope <c>KCM1</c>, usado para compor o AAD
/// (<c>kcm|{Kind}|{PayloadId}|{UserKinkId}|f{FormatVersion}</c>) e impedir cópia entre linhas.
/// </summary>
public readonly record struct PayloadContext(string Kind, Guid PayloadId, long UserKinkId)
{
    /// <summary>Payload de respostas do checklist (<c>UserKinkCheclist.AnswersJsonProtected</c>).</summary>
    public const string ChecklistKind = "checklist";

    /// <summary>Payload de metadados do perfil (<c>UserKinkProfile.MetadataProtected</c>).</summary>
    public const string ProfileKind = "profile";

    /// <summary>Snapshot de perfil no link (<c>UserKinkChecklistShare.ProfileSnapshotProtected</c>).</summary>
    public const string ProfileSnapshotKind = "profile-snapshot";

    /// <summary>Apelido de login (<c>UserKink.LoginProtected</c>).</summary>
    public const string LoginKind = "login";

    /// <summary>Nome de exibição do perfil (<c>UserKinkProfile.DisplayNameProtected</c>).</summary>
    public const string DisplayNameKind = "display-name";
}
