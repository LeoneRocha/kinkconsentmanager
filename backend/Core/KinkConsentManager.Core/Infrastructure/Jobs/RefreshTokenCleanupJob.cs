using KinkConsentManager.Core.Domain.Interfaces.Services;
using SmartCoreHub.Core.SDK.Infrastructure.Jobs;

namespace KinkConsentManager.Core.Infrastructure.Jobs;

/// <summary>
/// Job de limpeza de refresh tokens executado pelo motor de jobs do SDK (gatilho com cooldown e ciclo periódico
/// opcional, ambos configurados em <c>RefreshTokenCleanup</c>).
/// </summary>
public sealed class RefreshTokenCleanupJob : IScopedBackgroundJob
{
    private readonly IRefreshTokenCleanupService _cleanupService;

    /// <summary>Inicializa o job.</summary>
    /// <param name="cleanupService">Serviço de limpeza do KCM.</param>
    public RefreshTokenCleanupJob(IRefreshTokenCleanupService cleanupService)
    {
        _cleanupService = cleanupService ?? throw new ArgumentNullException(nameof(cleanupService));
    }

    /// <inheritdoc />
    public Task ExecuteAsync(CancellationToken cancellationToken) => _cleanupService.ExecuteAsync(cancellationToken);
}
