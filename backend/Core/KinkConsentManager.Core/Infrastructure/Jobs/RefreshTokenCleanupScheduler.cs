using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Infrastructure.Jobs;

namespace KinkConsentManager.Core.Infrastructure.Jobs;

/// <summary>
/// Scheduler do KCM: a limpeza geral usa o gatilho anti-stampede do SDK
/// (<see cref="IBackgroundJobTrigger{TJob}"/>), e o corte de tokens ativos por usuário continua aqui por ser regra do
/// produto. Ambos rodam em fire-and-forget com escopo DI próprio.
/// </summary>
public sealed class RefreshTokenCleanupScheduler : IRefreshTokenCleanupScheduler
{
    private readonly IBackgroundJobTrigger<RefreshTokenCleanupJob> _cleanupTrigger;
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly IOptionsMonitor<RefreshTokenCleanupOptions> _options;
    private readonly IAppLogger _logger;

    /// <summary>Inicializa uma nova instância de <see cref="RefreshTokenCleanupScheduler"/>.</summary>
    /// <param name="cleanupTrigger">Gatilho do job de limpeza (SDK).</param>
    /// <param name="scopeFactory">Fábrica de escopos para o corte por usuário.</param>
    /// <param name="options">Opções de <c>RefreshTokenCleanup</c>.</param>
    /// <param name="logger">Logger da aplicação.</param>
    public RefreshTokenCleanupScheduler(
        IBackgroundJobTrigger<RefreshTokenCleanupJob> cleanupTrigger,
        IServiceScopeFactory scopeFactory,
        IOptionsMonitor<RefreshTokenCleanupOptions> options,
        IAppLogger logger)
    {
        _cleanupTrigger = cleanupTrigger ?? throw new ArgumentNullException(nameof(cleanupTrigger));
        _scopeFactory = scopeFactory ?? throw new ArgumentNullException(nameof(scopeFactory));
        _options = options ?? throw new ArgumentNullException(nameof(options));
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    /// <inheritdoc />
    public void TrySchedule() => _cleanupTrigger.TrySchedule();

    /// <inheritdoc />
    public void ScheduleTrimUserActiveTokens(long userKinkId)
    {
        try
        {
            if (userKinkId <= 0)
            {
                return;
            }

            var options = _options.CurrentValue ?? new RefreshTokenCleanupOptions();
            if (!options.Enabled)
            {
                return;
            }

            var maxActiveTokens = options.EffectiveMaxActiveTokensPerUser;
            if (maxActiveTokens <= 0)
            {
                return;
            }

            _ = Task.Run(() => ExecuteTrimUserActiveSafeAsync(userKinkId, maxActiveTokens));
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Active refresh token trim scheduling failed for UserKinkId {UserKinkId}.", userKinkId);
        }
    }

    private async Task ExecuteTrimUserActiveSafeAsync(long userKinkId, int maxActiveTokens)
    {
        try
        {
            using var scope = _scopeFactory.CreateScope();
            var repository = scope.ServiceProvider.GetRequiredService<IUserKinkRefreshTokenRepository>();
            await repository.TrimExcessActiveByUserAsync(
                    userKinkId,
                    maxActiveTokens,
                    DateTime.UtcNow,
                    CancellationToken.None)
                .ConfigureAwait(false);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Active refresh token trim failed for UserKinkId {UserKinkId}.", userKinkId);
        }
    }
}
