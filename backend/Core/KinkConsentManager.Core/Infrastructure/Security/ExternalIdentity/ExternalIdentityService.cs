using KinkConsentManager.Core.Domain.Security.ExternalIdentity;
using Microsoft.Extensions.Logging;

namespace KinkConsentManager.Core.Infrastructure.Security.ExternalIdentity;

/// <summary>
/// Facade de identidade externa: resolve o adapter via <see cref="IExternalIdentityProviderFactory"/> e
/// normaliza falhas inesperadas, registrando somente provedor e motivo (Zero-PII).
/// </summary>
[Obsolete(ExternalIdentitySdkMigration.InfrastructureMessage, DiagnosticId = ExternalIdentitySdkMigration.DiagnosticId)]
public sealed class ExternalIdentityService : IExternalIdentityService
{
    private readonly IExternalIdentityProviderFactory _factory;
    private readonly ILogger<ExternalIdentityService> _logger;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="ExternalIdentityService"/>.
    /// </summary>
    public ExternalIdentityService(IExternalIdentityProviderFactory factory, ILogger<ExternalIdentityService> logger)
    {
        _factory = factory ?? throw new ArgumentNullException(nameof(factory));
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    /// <inheritdoc />
    public IReadOnlyCollection<ExternalIdentityProvider> EnabledProviders => _factory.EnabledProviders;

    /// <inheritdoc />
    public async Task<ExternalIdentityValidationResult> ValidateAsync(
        ExternalIdentityProvider provider,
        string idToken,
        CancellationToken cancellationToken = default)
    {
        if (provider == ExternalIdentityProvider.None || !_factory.IsRegistered(provider))
        {
            return Fail(provider, ExternalIdentityFailureReason.ProviderNotSupported);
        }

        if (!_factory.TryCreate(provider, out var adapter))
        {
            return Fail(provider, ExternalIdentityFailureReason.ProviderDisabled);
        }

        try
        {
            var result = await adapter.ValidateIdTokenAsync(idToken, cancellationToken);
            return result.Succeeded ? result : Fail(provider, result.FailureReason);
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
        {
            throw;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unexpected error validating external identity for {Provider}", provider);
            return ExternalIdentityValidationResult.Failure(ExternalIdentityFailureReason.ProviderUnavailable);
        }
    }

    private ExternalIdentityValidationResult Fail(ExternalIdentityProvider provider, ExternalIdentityFailureReason reason)
    {
        _logger.LogWarning("External identity validation failed for {Provider}: {Reason}", provider, reason);
        return ExternalIdentityValidationResult.Failure(reason);
    }
}
