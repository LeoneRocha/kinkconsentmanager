using System.Diagnostics.CodeAnalysis;
using KinkConsentManager.Core.Domain.Security.ExternalIdentity;
using Microsoft.Extensions.Options;

namespace KinkConsentManager.Core.Infrastructure.Security.ExternalIdentity;

/// <summary>
/// Factory que indexa os adapters registrados por <see cref="ExternalIdentityProvider"/> e respeita a habilitação na configuração.
/// </summary>
[Obsolete(ExternalIdentitySdkMigration.InfrastructureMessage, DiagnosticId = ExternalIdentitySdkMigration.DiagnosticId)]
public sealed class ExternalIdentityProviderFactory : IExternalIdentityProviderFactory
{
    private readonly IReadOnlyDictionary<ExternalIdentityProvider, IExternalIdentityProviderAdapter> _adapters;
    private readonly IOptionsMonitor<ExternalIdentityOptions> _options;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="ExternalIdentityProviderFactory"/>.
    /// </summary>
    /// <param name="adapters">Adapters registrados (no máximo um por provedor).</param>
    /// <param name="options">Opções de identidade externa.</param>
    /// <exception cref="InvalidOperationException">Adapter para <see cref="ExternalIdentityProvider.None"/> ou provedor duplicado.</exception>
    public ExternalIdentityProviderFactory(
        IEnumerable<IExternalIdentityProviderAdapter> adapters,
        IOptionsMonitor<ExternalIdentityOptions> options)
    {
        ArgumentNullException.ThrowIfNull(adapters);
        _options = options ?? throw new ArgumentNullException(nameof(options));

        var map = new Dictionary<ExternalIdentityProvider, IExternalIdentityProviderAdapter>();
        foreach (var adapter in adapters)
        {
            if (adapter.Provider == ExternalIdentityProvider.None)
            {
                throw new InvalidOperationException(
                    $"External identity adapter '{adapter.GetType().Name}' cannot target provider None.");
            }

            if (!map.TryAdd(adapter.Provider, adapter))
            {
                throw new InvalidOperationException(
                    $"More than one external identity adapter is registered for provider '{adapter.Provider}'.");
            }
        }

        _adapters = map;
    }

    /// <inheritdoc />
    public IReadOnlyCollection<ExternalIdentityProvider> EnabledProviders =>
        _adapters.Keys.Where(IsEnabled).Order().ToArray();

    /// <inheritdoc />
    public bool IsRegistered(ExternalIdentityProvider provider) => _adapters.ContainsKey(provider);

    /// <inheritdoc />
    public bool TryCreate(
        ExternalIdentityProvider provider,
        [NotNullWhen(true)] out IExternalIdentityProviderAdapter? adapter)
    {
        if (provider != ExternalIdentityProvider.None
            && _adapters.TryGetValue(provider, out var registered)
            && IsEnabled(provider))
        {
            adapter = registered;
            return true;
        }

        adapter = null;
        return false;
    }

    private bool IsEnabled(ExternalIdentityProvider provider) =>
        _options.CurrentValue.Get(provider)?.IsUsable == true;
}
