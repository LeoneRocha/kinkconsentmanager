using KinkConsentManager.Core.Domain.Entities;
using SmartCoreHub.Core.SDK.Infrastructure.Repositories.Generic;

namespace KinkConsentManager.Core.Domain.Interfaces.Repositories;

/// <summary>
/// Contrato de repositório para gerenciamento de refresh tokens com suporte a rotação e Reuse Detection.
/// </summary>
public interface IUserKinkRefreshTokenRepository : IGenericRepository<UserKinkRefreshToken>
{
    /// <summary>Obtém um refresh token pelo digest SHA-256, incluindo a entidade <see cref="UserKink"/> associada.</summary>
    Task<UserKinkRefreshToken?> GetByTokenHashAsync(string tokenHash, CancellationToken cancellationToken = default);

    /// <summary>Revoga todos os refresh tokens ainda ativos de um usuário específico.</summary>
    Task RevokeAllActiveByUserKinkIdAsync(long userKinkId, DateTime revokedAtUtc, CancellationToken cancellationToken = default);

    /// <summary>
    /// Revoga os refresh tokens ativos do usuário, preservando o token cujo hash é <paramref name="exceptTokenHash"/>
    /// (sessão atual). Com <paramref name="exceptTokenHash"/> nulo/vazio, revoga todos.
    /// </summary>
    Task RevokeAllActiveExceptAsync(
        long userKinkId,
        string? exceptTokenHash,
        DateTime revokedAtUtc,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Remove fisicamente refresh tokens com <c>ExpiresAtUtc</c> estritamente anterior ao cutoff informado,
    /// limitando a operação ao tamanho de lote configurado.
    /// </summary>
    /// <param name="cutoffUtc">Limite UTC exclusivo (<c>ExpiresAtUtc &lt; cutoffUtc</c>).</param>
    /// <param name="batchSize">Máximo de linhas a excluir neste lote.</param>
    /// <param name="cancellationToken">Token de cancelamento.</param>
    /// <returns>Quantidade de linhas excluídas neste lote.</returns>
    Task<int> DeleteExpiredBeforeAsync(
        DateTime cutoffUtc,
        int batchSize,
        CancellationToken cancellationToken = default);
}
