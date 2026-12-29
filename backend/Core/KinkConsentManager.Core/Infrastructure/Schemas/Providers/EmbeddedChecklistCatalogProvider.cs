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

    /// <summary>Recurso embutido da edição Mínima.</summary>
    private const string MinimalCatalogResource = "KinkConsentManager.Core.Infrastructure.Schemas.checklist-v1.json";

    /// <summary>Recurso embutido da edição Completa; a Simplificada reutiliza o mesmo arquivo.</summary>
    private const string CompleteCatalogResource = "KinkConsentManager.Core.Infrastructure.Schemas.checklist-v1-complete.json";

    /// <summary>Registro versão do checklist -> recurso embutido. A Simplificada aponta para o arquivo da Completa.</summary>
    private static readonly Dictionary<ChecklistVersionType, string> ResourceByVersionType =
        new Dictionary<ChecklistVersionType, string>
        {
            [ChecklistVersionType.Minimal] = MinimalCatalogResource,
            [ChecklistVersionType.Complete] = CompleteCatalogResource,
            [ChecklistVersionType.Simplified] = CompleteCatalogResource,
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
