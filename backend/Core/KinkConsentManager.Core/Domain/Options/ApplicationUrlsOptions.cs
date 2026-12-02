namespace KinkConsentManager.Core.Domain.Options;

/// <summary>
/// URLs públicas da aplicação utilizadas na montagem de links enviados por e-mail (seção <c>ApplicationUrls</c>).
/// </summary>
public sealed class ApplicationUrlsOptions
{
    /// <summary>Nome da seção de configuração.</summary>
    public const string SectionName = "ApplicationUrls";

    /// <summary>Rota de login do frontend anexada à URL pública base.</summary>
    public const string LoginPath = "/signin";

    /// <summary>URL pública base do frontend (HTTPS obrigatório em produção).</summary>
    public string FrontendPublicBaseUrl { get; set; } = string.Empty;
}
