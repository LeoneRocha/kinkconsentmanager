namespace KinkConsentManager.Core.Domain.Options;

/// <summary>Prefixos de rota do KCM usados na configuração de segurança HTTP.</summary>
public static class KcmApiRoutes
{
    /// <summary>Rotas públicas de checklist compartilhado (sem cache, sem referrer e sem indexação).</summary>
    public const string SharedChecklistRoutePrefix = "/api/v1/shared-checklists";
}
