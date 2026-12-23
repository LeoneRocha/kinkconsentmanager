using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Options;

namespace KinkConsentManager.Core.Infrastructure.Schemas.Providers;

/// <summary>
/// Provider do catálogo embutido no assembly (<c>checklist-v1.json</c> e <c>checklist-v1-complete.json</c>). Entrega somente o JSON bruto.
/// </summary>
public sealed class EmbeddedChecklistCatalogProvider : IChecklistCatalogProvider
{
    /// <summary>Identificador desta origem.</summary>
    public const string ProviderKind = ChecklistCatalogOptions.DefaultSource;

    /// <summary>Registro versão do checklist -> recurso embutido. Cada versão ganha seu próprio arquivo; hoje a Mínima e a Completa.</summary>
    private static readonly IReadOnlyDictionary<ChecklistVersionType, string> ResourceByVersionType =
        new Dictionary<ChecklistVersionType, string>
        {
            [ChecklistVersionType.Minimal] = "KinkConsentManager.Core.Infrastructure.Schemas.checklist-v1.json",
            [ChecklistVersionType.Complete] = "KinkConsentManager.Core.Infrastructure.Schemas.checklist-v1-complete.json",
        };

    /// <inheritdoc />
    public string Kind => ProviderKind;

    /// <inheritdoc />
    public bool Supports(ChecklistCatalogRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        return ResourceByVersionType.ContainsKey(request.VersionType)
            && (string.IsNullOrWhiteSpace(request.Source)
                || string.Equals(request.Source.Trim(), ProviderKind, StringComparison.OrdinalIgnoreCase));
    }

    /// <inheritdoc />
    public async Task<RawChecklistCatalog> LoadAsync(ChecklistCatalogRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        var resourceName = ResourceByVersionType.TryGetValue(request.VersionType, out var registered)
            ? registered
            : throw new InvalidOperationException($"No embedded checklist catalog is registered for version type '{request.VersionType}'.");
        var assembly = typeof(EmbeddedChecklistCatalogProvider).Assembly;
        await using var stream = assembly.GetManifestResourceStream(resourceName)
            ?? throw new InvalidOperationException($"Embedded checklist schema resource '{resourceName}' was not found.");
        using var reader = new StreamReader(stream);
        var content = await reader.ReadToEndAsync(cancellationToken);
        return new RawChecklistCatalog(Kind, content);
    }
}
