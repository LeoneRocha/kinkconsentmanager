using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Hosting;

namespace KinkConsentManager.Core.Service.API.Middleware;

/// <summary>
/// Aplica cabeçalhos complementares de proteção da API (<c>Permissions-Policy</c> e
/// <c>Content-Security-Policy</c>) e endurecimento específico na rota pública de
/// compartilhamento (<c>Cache-Control</c>, <c>Referrer-Policy</c> e <c>X-Robots-Tag</c>).
/// </summary>
[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (A.3 security headers de API; destino sugerido: SmartCoreHub.Core.SDK.Service.API.Middleware). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
public sealed class ApiSecurityHeadersMiddleware
{
    /// <summary>Valor padrão restritivo do cabeçalho <c>Permissions-Policy</c>.</summary>
    public const string PermissionsPolicyValue =
        "accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=()";

    /// <summary>Valor padrão restritivo da <c>Content-Security-Policy</c> para respostas de API.</summary>
    public const string ApiContentSecurityPolicyValue = "default-src 'none'; frame-ancestors 'none'";

    /// <summary>Prefixo da rota pública de leitura de checklists compartilhados.</summary>
    public const string SharedChecklistRoutePrefix = "/api/v1/shared-checklists";

    /// <summary>Valor do cabeçalho <c>Cache-Control</c> na rota pública de compartilhamento.</summary>
    public const string CacheControlNoStoreValue = "no-store";

    /// <summary>Valor do cabeçalho <c>Referrer-Policy</c> na rota pública de compartilhamento.</summary>
    public const string ReferrerPolicyNoReferrerValue = "no-referrer";

    /// <summary>Valor do cabeçalho <c>X-Robots-Tag</c> na rota pública de compartilhamento.</summary>
    public const string RobotsNoIndexValue = "noindex, nofollow";

    private readonly RequestDelegate _next;
    private readonly IHostEnvironment _environment;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="ApiSecurityHeadersMiddleware"/>.
    /// </summary>
    /// <param name="next">Próximo delegate do pipeline HTTP.</param>
    /// <param name="environment">Ambiente de execução do host.</param>
    public ApiSecurityHeadersMiddleware(RequestDelegate next, IHostEnvironment environment)
    {
        _next = next ?? throw new ArgumentNullException(nameof(next));
        _environment = environment ?? throw new ArgumentNullException(nameof(environment));
    }

    /// <summary>
    /// Registra o callback de cabeçalhos antes do envio da resposta e delega ao próximo middleware.
    /// </summary>
    /// <param name="context">Contexto HTTP da requisição atual.</param>
    public Task InvokeAsync(HttpContext context)
    {
        ArgumentNullException.ThrowIfNull(context);

        context.Response.OnStarting(static state =>
        {
            var (httpContext, env) = ((HttpContext, IHostEnvironment))state;
            ApplyHeaders(httpContext, env);
            return Task.CompletedTask;
        }, (context, _environment));

        return _next(context);
    }

    private static void ApplyHeaders(HttpContext context, IHostEnvironment environment)
    {
        var headers = context.Response.Headers;

        if (!headers.ContainsKey("Permissions-Policy"))
        {
            headers["Permissions-Policy"] = PermissionsPolicyValue;
        }

        if (!(!environment.IsProduction() && IsApiDocumentationPath(context.Request.Path))
            && string.IsNullOrEmpty(headers.ContentSecurityPolicy))
        {
            headers.ContentSecurityPolicy = ApiContentSecurityPolicyValue;
        }

        if (context.Request.Path.StartsWithSegments(SharedChecklistRoutePrefix, StringComparison.OrdinalIgnoreCase))
        {
            headers.CacheControl = CacheControlNoStoreValue;
            headers["Referrer-Policy"] = ReferrerPolicyNoReferrerValue;
            headers["X-Robots-Tag"] = RobotsNoIndexValue;
        }
    }

    private static bool IsApiDocumentationPath(PathString path) =>
        path.StartsWithSegments("/swagger", StringComparison.OrdinalIgnoreCase)
        || path.StartsWithSegments("/openapi", StringComparison.OrdinalIgnoreCase)
        || path.StartsWithSegments("/scalar", StringComparison.OrdinalIgnoreCase)
        || path.StartsWithSegments("/redoc", StringComparison.OrdinalIgnoreCase)
        || path.StartsWithSegments("/rapidoc", StringComparison.OrdinalIgnoreCase);
}
