using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;

namespace KinkConsentManager.Core.Domain.Interfaces.Services;

/// <summary>
/// Snapshot mínimo de usuário armazenado no perfil <c>AuthIdentityLookup</c> para login por senha.
/// Nunca contém senha em claro, tokens OAuth, refresh tokens nem <c>LoginUnProtected</c>.
/// </summary>
public sealed record AuthLoginCacheEntry(
    long UserKinkId,
    Guid PayloadId,
    short ProtectionFormat,
    short? KekVersion,
    string? LoginProtected,
    string? LoginBlindIndex,
    short? LoginBlindIndexVersion,
    string? EmailHash,
    string? EmailHashPeppered,
    short? EmailHashPepperedVersion,
    string? PasswordHash,
    bool IsActive,
    AccountKind AccountKind,
    PlanTier PlanTier,
    DateTime? LastLoginAt,
    DateTime CreatedAt,
    DateTime UpdatedAt);

/// <summary>
/// Snapshot mínimo de vínculo externo + usuário armazenado no perfil <c>AuthIdentityLookup</c>
/// para login via Google/Microsoft.
/// </summary>
public sealed record AuthExternalLoginCacheEntry(
    long UserKinkId,
    long ExternalLoginId,
    ExternalIdentityProvider Provider,
    string ProviderSubjectHash,
    short ProviderSubjectHashVersion,
    Guid PayloadId,
    short ProtectionFormat,
    short? KekVersion,
    string? LoginProtected,
    string? LoginBlindIndex,
    bool IsActive,
    AccountKind AccountKind,
    PlanTier PlanTier,
    DateTime? LastLoginAt,
    DateTime? LastUsedAtUtc);

/// <summary>
/// Serviço especializado de cache multi-tier (L1 + L2) para lookup de identidade na autenticação
/// (login por senha e login externo Google/Microsoft), reutilizando <see cref="IResilientMultiTierCacheService"/>.
/// Controlado pelo perfil <c>MultiTierCache:Profiles:AuthIdentityLookup</c> (desligado por padrão).
/// </summary>
public interface IAuthIdentityCacheService
{
    /// <summary>
    /// Tenta obter a identidade por índice cego de login.
    /// </summary>
    Task<UserKink?> TryGetByLoginBlindIndexAsync(string loginBlindIndex, CancellationToken cancellationToken = default);

    /// <summary>
    /// Tenta obter a identidade por hash de e-mail (com pepper ou legado).
    /// </summary>
    Task<UserKink?> TryGetByEmailHashAsync(string emailHash, CancellationToken cancellationToken = default);

    /// <summary>
    /// Grava a identidade ativa no cache para os índices disponíveis (<c>LoginBlindIndex</c>, <c>EmailHashPeppered</c>, <c>EmailHash</c>).
    /// No-op para contas inativas.
    /// </summary>
    Task SetPasswordIdentityAsync(UserKink user, CancellationToken cancellationToken = default);

    /// <summary>
    /// Tenta obter o vínculo externo e os dados mínimos do usuário ativo pelo hash do subject do provedor.
    /// </summary>
    Task<AuthExternalLoginCacheEntry?> TryGetExternalIdentityAsync(
        ExternalIdentityProvider provider,
        string providerSubjectHash,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Grava o vínculo externo de uma conta ativa no cache. No-op para contas inativas ou sem hash.
    /// </summary>
    Task SetExternalIdentityAsync(
        UserKink user,
        UserKinkExternalLogin link,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Invalida todas as entradas de autenticação relacionadas ao usuário após commit no banco
    /// (<c>RN-02</c>/<c>RN-03</c>/<c>RN-04</c>: usa <see cref="CancellationToken.None"/> e isola falhas por chave).
    /// </summary>
    Task InvalidateUserAsync(
        string? loginBlindIndex,
        IEnumerable<string?>? emailHashes = null,
        IEnumerable<(ExternalIdentityProvider Provider, string ProviderSubjectHash)>? externalLinks = null,
        CancellationToken cancellationToken = default);
}
