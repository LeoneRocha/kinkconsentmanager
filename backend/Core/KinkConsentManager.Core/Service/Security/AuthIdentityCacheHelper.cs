using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Interfaces.Services;

namespace KinkConsentManager.Core.Service.Security;

/// <summary>
/// Regras compartilhadas pelo login por senha e pelo login externo para usar o cache de identidade.
/// </summary>
internal static class AuthIdentityCacheHelper
{
    private static readonly TimeSpan LastLoginUpdateThrottle = TimeSpan.FromMinutes(15);

    /// <summary>Indica se o último login é recente o bastante para não ser regravado.</summary>
    internal static bool IsLastLoginRecent(UserKink user, DateTime utcNow) =>
        user.LastLoginAt.HasValue && (utcNow - user.LastLoginAt.Value) < LastLoginUpdateThrottle;

    /// <summary>
    /// Completa em memória os vínculos e o aceite de um usuário lido sem relações. A instância resultante
    /// serve apenas para emitir a sessão e nunca pode ser persistida.
    /// </summary>
    internal static void Apply(UserKink user, AuthIdentityCacheEntry entry)
    {
        user.ExternalLogins = entry.LinkedProviders
            .Select(provider => new UserKinkExternalLogin { UserKinkId = user.Id, Provider = provider })
            .ToList();

        var term = entry.AcceptedTerm;
        user.AcceptedTerm = term is null
            ? null
            : new UserKinkAcceptedTerm
            {
                UserKinkId = user.Id,
                ConsentType = term.ConsentType,
                ConsentVersion = term.ConsentVersion,
                Accepted = term.Accepted,
                IsActive = term.IsActive,
                AcceptedAtUtc = term.AcceptedAtUtc
            };
    }
}
