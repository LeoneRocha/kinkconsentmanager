using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;

namespace KinkConsentManager.Core.Domain.Interfaces.Services;

/// <summary>
/// Resumo do aceite dos Termos de Uso usado para montar a resposta de autenticação.
/// </summary>
public sealed record AuthTermsCacheSummary(
    TermsConsentType ConsentType,
    TermsConsentVersionType ConsentVersion,
    bool Accepted,
    bool IsActive,
    DateTime AcceptedAtUtc);

/// <summary>
/// Entrada de cache de um usuário (chave <c>user:{id}</c>): provedores vinculados e resumo do aceite.
/// Nunca contém senha, e-mail, login, índice cego, identificador no provedor, IP ou token.
/// </summary>
public sealed record AuthIdentityCacheEntry(
    long UserKinkId,
    IReadOnlyList<ExternalIdentityProvider> LinkedProviders,
    AuthTermsCacheSummary? AcceptedTerm);

/// <summary>
/// Serviço especializado de cache multi-tier (L1 + L2) para lookup de identidade na autenticação
/// (login por senha e login externo Google/Microsoft), reutilizando <see cref="IResilientMultiTierCacheService"/>.
/// Controlado pelo perfil <c>MultiTierCache:Profiles:AuthIdentityLookup</c> (desligado por padrão).
/// </summary>
public interface IAuthIdentityCacheService
{
    /// <summary>Indica se o perfil está ligado e tem ao menos um nível de cache efetivo.</summary>
    bool IsEnabled { get; }

    /// <summary>Obtém a entrada do usuário; <c>null</c> quando não houver, divergir do id ou o cache falhar.</summary>
    Task<AuthIdentityCacheEntry?> TryGetAsync(long userKinkId, CancellationToken cancellationToken = default);

    /// <summary>Grava vínculos e aceite de uma conta ativa. No-op para contas inativas; falhas são isoladas.</summary>
    Task SetAsync(UserKink user, CancellationToken cancellationToken = default);

    /// <summary>
    /// Remove a entrada do usuário de L1 e L2 após a confirmação do banco. Não é cancelável e nunca lança.
    /// </summary>
    Task InvalidateUserAsync(long userKinkId);
}
