using KinkConsentManager.Core.Domain.Entities;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;
using SmartCoreHub.Core.SDK.Infrastructure.Repositories.Generic;

namespace KinkConsentManager.Core.Domain.Interfaces.Repositories;

/// <summary>
/// Contrato de repositório para persistência e consultas puras de <see cref="UserKink"/> no banco via EF Core.
/// </summary>
public interface IUserKinkRepository : IGenericRepository<UserKink>
{
    /// <summary>Busca usuário por qualquer um dos índices cegos pré-calculados de login.</summary>
    /// <param name="blindIndexes">Índices cegos HMAC pré-calculados.</param>
    /// <param name="cancellationToken">Token de cancelamento.</param>
    Task<UserKink?> GetByLoginBlindIndexesAsync(
        IReadOnlyCollection<string> blindIndexes,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Busca usuário por hashes HMAC com pepper pré-calculados ou pelo <c>EmailHash</c> legado (fluxo híbrido D-03).
    /// </summary>
    /// <param name="pepperedHashes">Hashes HMAC com pepper pré-calculados.</param>
    /// <param name="legacyEmailHash">Hash SHA-256 legado de fallback.</param>
    /// <param name="cancellationToken">Token de cancelamento.</param>
    Task<UserKink?> GetByEmailHashesAsync(
        IReadOnlyCollection<string> pepperedHashes,
        string legacyEmailHash,
        CancellationToken cancellationToken = default);

    /// <summary>Identifica o usuário pelos índices cegos de login, sem rastreamento e sem carregar relações.</summary>
    /// <param name="blindIndexes">Índices cegos HMAC pré-calculados.</param>
    /// <param name="cancellationToken">Token de cancelamento.</param>
    Task<UserKink?> GetIdentityByLoginBlindIndexesAsync(
        IReadOnlyCollection<string> blindIndexes,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Identifica o usuário pelos hashes de e-mail (pepper e depois o legado), sem rastreamento e sem carregar relações.
    /// </summary>
    /// <param name="pepperedHashes">Hashes HMAC com pepper pré-calculados.</param>
    /// <param name="legacyEmailHash">Hash SHA-256 legado de fallback.</param>
    /// <param name="cancellationToken">Token de cancelamento.</param>
    Task<UserKink?> GetIdentityByEmailHashesAsync(
        IReadOnlyCollection<string> pepperedHashes,
        string legacyEmailHash,
        CancellationToken cancellationToken = default);

    /// <summary>Identifica o usuário pelo vínculo externo, sem rastreamento e sem carregar relações.</summary>
    /// <param name="provider">Provedor da identidade externa.</param>
    /// <param name="subjectHashes">Hashes HMAC do identificador no provedor.</param>
    /// <param name="cancellationToken">Token de cancelamento.</param>
    Task<UserKink?> GetIdentityByExternalSubjectHashesAsync(
        ExternalIdentityProvider provider,
        IReadOnlyCollection<string> subjectHashes,
        CancellationToken cancellationToken = default);

    /// <summary>Verifica se já existe usuário com algum dos índices cegos de login informados.</summary>
    /// <param name="blindIndexes">Índices cegos HMAC pré-calculados.</param>
    /// <param name="cancellationToken">Token de cancelamento.</param>
    Task<bool> LoginBlindIndexExistsAsync(
        IReadOnlyCollection<string> blindIndexes,
        CancellationToken cancellationToken = default);

    /// <summary>Verifica se já existe usuário <b>ativo</b> com algum dos índices cegos de login informados.</summary>
    /// <param name="blindIndexes">Índices cegos HMAC pré-calculados.</param>
    /// <param name="cancellationToken">Token de cancelamento.</param>
    Task<bool> ActiveLoginBlindIndexExistsAsync(
        IReadOnlyCollection<string> blindIndexes,
        CancellationToken cancellationToken = default);

    /// <summary>Verifica se já existe usuário com algum dos hashes de e-mail informados (peppered ou legado).</summary>
    /// <param name="pepperedHashes">Hashes HMAC com pepper pré-calculados.</param>
    /// <param name="legacyEmailHash">Hash SHA-256 legado.</param>
    /// <param name="cancellationToken">Token de cancelamento.</param>
    Task<bool> EmailHashExistsAsync(
        IReadOnlyCollection<string> pepperedHashes,
        string legacyEmailHash,
        CancellationToken cancellationToken = default);

    /// <summary>Verifica se já existe usuário <b>ativo</b> com algum dos hashes de e-mail informados (peppered ou legado).</summary>
    /// <param name="pepperedHashes">Hashes HMAC com pepper pré-calculados.</param>
    /// <param name="legacyEmailHash">Hash SHA-256 legado.</param>
    /// <param name="cancellationToken">Token de cancelamento.</param>
    Task<bool> ActiveEmailHashExistsAsync(
        IReadOnlyCollection<string> pepperedHashes,
        string legacyEmailHash,
        CancellationToken cancellationToken = default);

    /// <summary>Busca usuário pelo identificador incluindo os vínculos externos (para <c>LinkedProviders</c>).</summary>
    Task<UserKink?> GetByIdWithExternalLoginsAsync(long userKinkId, CancellationToken cancellationToken = default);

    /// <summary>Busca usuário pelo hash SHA-256 (hexadecimal) do token de ativação.</summary>
    Task<UserKink?> GetByActivationTokenHashAsync(string activationTokenHash, CancellationToken cancellationToken = default);

    /// <summary>
    /// Executa a exclusão física definitiva do usuário e de seus dados dependentes (perfil, checklists, links de
    /// compartilhamento, refresh tokens e vínculos externos), retornando os tokens de share que precisam ser invalidados
    /// do cache em memória. Exceção (R-GOV-ACCOUNT-DELETION): a prova do aceite dos Termos é mantida em
    /// <c>UserKinkAcceptedTerms</c> (linha solta da conta: <c>UserKinkId</c> nulo e motivo <c>AccountDeleted</c>) e mantida.
    /// </summary>
    Task<IReadOnlyList<Guid>> HardDeleteWithCascadeAsync(long userKinkId, CancellationToken cancellationToken = default);
}
