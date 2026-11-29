namespace KinkConsentManager.Core.Domain.Localization.MessageKeys;

/// <summary>
/// Chaves canônicas de mensagens funcionais do fluxo de persistência on-line do checklist.
/// </summary>
public static class ChecklistMessageKeys
{
    /// <summary>Checklist recuperado com sucesso.</summary>
    public const string ChecklistRetrieved = "Checklist.Retrieved";

    /// <summary>Checklist salvo on-line com sucesso.</summary>
    public const string ChecklistSaved = "Checklist.Saved";

    /// <summary>Preenchimento salvo removido com sucesso.</summary>
    public const string ChecklistDeleted = "Checklist.Deleted";

    /// <summary>Nenhum checklist salvo on-line encontrado para o usuário.</summary>
    public const string ChecklistNotFound = "Checklist.NotFound";

    /// <summary>Conflito de versão otimista ao salvar o checklist.</summary>
    public const string ChecklistVersionConflict = "Checklist.VersionConflict";

    /// <summary>Link de compartilhamento gerado com sucesso.</summary>
    public const string ChecklistShareEnabled = "Checklist.ShareEnabled";

    /// <summary>Compartilhamento desativado com sucesso.</summary>
    public const string ChecklistShareRevoked = "Checklist.ShareRevoked";

    /// <summary>Checklist compartilhado recuperado com sucesso.</summary>
    public const string ChecklistSharedRetrieved = "Checklist.SharedRetrieved";

    /// <summary>Link compartilhado inválido, expirado ou indisponível.</summary>
    public const string ChecklistSharedNotFound = "Checklist.SharedNotFound";

    /// <summary>Checklist incompleto para habilitar compartilhamento.</summary>
    public const string ChecklistIncompleteForShare = "Checklist.IncompleteForShare";
}
