using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;
using SmartCoreHub.Core.SDK.Infrastructure.Security.ExternalIdentity;

namespace KinkConsentManager.Core.Service.Cqrs;

/// <summary>
/// Converte o nome do provedor recebido na rota (case-insensitive) no enum do SDK, dentro dos handlers,
/// para manter os controllers só com autenticação e dispatch.
/// </summary>
internal static class ExternalProviderRouteResolver
{
    /// <summary>
    /// Resolve o provedor; nome vazio ou desconhecido vira <see cref="ExternalIdentityProvider.None"/>,
    /// que o serviço rejeita com a mensagem de provedor não suportado.
    /// </summary>
    public static ExternalIdentityProvider ResolveOrNone(string? provider) =>
        ExternalIdentityProviderParser.TryParse(provider, out var resolved)
            ? resolved
            : ExternalIdentityProvider.None;
}
