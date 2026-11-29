using KinkConsentManager.Core.Domain.DTOs.Authentication;

namespace KinkConsentManager.Core.Domain.Interfaces.Services;

/// <summary>
/// Núcleo de limpeza (purge) de refresh tokens expirados além da janela de retenção.
/// Reutilizado pelo disparo fire-and-forget do RefreshToken, pelo HostedService opcional e por futuros WebJob/Worker.
/// </summary>
public interface IRefreshTokenCleanupService
{
    /// <summary>
    /// Executa um ciclo de exclusão em lotes dos tokens com <c>ExpiresAtUtc</c> anterior ao cutoff de retenção.
    /// </summary>
    /// <param name="cancellationToken">Token de cancelamento.</param>
    /// <returns>Resultado agregado do ciclo.</returns>
    Task<RefreshTokenCleanupResult> ExecuteAsync(CancellationToken cancellationToken = default);
}
