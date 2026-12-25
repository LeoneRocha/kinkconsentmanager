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

    /// <summary>Link de compartilhamento excluído com sucesso.</summary>
    public const string ChecklistShareRevoked = "Checklist.ShareRevoked";

    /// <summary>Checklist compartilhado recuperado com sucesso.</summary>
    public const string ChecklistSharedRetrieved = "Checklist.SharedRetrieved";

    /// <summary>Link compartilhado inválido, expirado ou indisponível.</summary>
    public const string ChecklistSharedNotFound = "Checklist.SharedNotFound";

    /// <summary>Checklist incompleto para habilitar compartilhamento.</summary>
    public const string ChecklistIncompleteForShare = "Checklist.IncompleteForShare";

    /// <summary>Nova sessão de checklist iniciada com sucesso.</summary>
    public const string ChecklistStarted = "Checklist.Started";

    /// <summary>Limite de checklists do plano atingido sem permissão de substituição.</summary>
    public const string ChecklistPlanLimitReached = "Checklist.PlanLimitReached";

    /// <summary>Limite de links de compartilhamento do plano (configuração/teto inválido).</summary>
    public const string ChecklistSharePlanLimitReached = "Checklist.SharePlanLimitReached";

    /// <summary>Edição de rótulo/expiração disponível apenas em plano pago.</summary>
    public const string ChecklistShareMetadataPaidOnly = "Checklist.ShareMetadataPaidOnly";

    /// <summary>Metadados do link de compartilhamento atualizados com sucesso.</summary>
    public const string ChecklistShareMetadataUpdated = "Checklist.ShareMetadataUpdated";

    /// <summary>Payload de metadados do share inválido.</summary>
    public const string ChecklistShareMetadataInvalid = "Checklist.ShareMetadataInvalid";

    /// <summary>Link de compartilhamento atualizado com snapshot do perfil.</summary>
    public const string ChecklistShareProfileIncluded = "Checklist.ShareProfileIncluded";

    /// <summary>Snapshot do perfil removido do link de compartilhamento.</summary>
    public const string ChecklistShareProfileExcluded = "Checklist.ShareProfileExcluded";

    /// <summary>Exportação e impressão permitidas para quem abrir o link.</summary>
    public const string ChecklistSharePartnerExportAllowed = "Checklist.SharePartnerExportAllowed";

    /// <summary>Exportação e impressão desligadas para quem abrir o link.</summary>
    public const string ChecklistSharePartnerExportBlocked = "Checklist.SharePartnerExportBlocked";
}
