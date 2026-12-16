namespace KinkConsentManager.Core.Domain.Security;

/// <summary>
/// Contexto imutável de um payload protegido pelo envelope <c>KCM1</c>, usado para compor o AAD
/// (<c>kcm|{Kind}|{PayloadId}|{UserKinkId}|f{FormatVersion}</c>) e impedir cópia entre linhas.
/// </summary>
/// <param name="Kind">Tipo do payload (ex.: <see cref="ChecklistKind"/>).</param>
/// <param name="PayloadId">Identificador do payload gravado na linha.</param>
/// <param name="UserKinkId">Identificador do usuário dono do payload.</param>
[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (B.2 envelope encryption (generalizar AAD); destino sugerido: SmartCoreHub.Core.SDK.Domain.Security). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
public readonly record struct PayloadContext(string Kind, Guid PayloadId, long UserKinkId)
{
    /// <summary>Valor gravado em <c>PayloadFormat</c> para payloads no envelope <c>KCM1</c>.</summary>
    public const short EnvelopePayloadFormat = 1;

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
