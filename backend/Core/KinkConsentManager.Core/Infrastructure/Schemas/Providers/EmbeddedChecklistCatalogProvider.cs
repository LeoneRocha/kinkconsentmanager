using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Options;

namespace KinkConsentManager.Core.Infrastructure.Schemas.Providers;

/// <summary>
/// Provider do catálogo embutido no assembly (<c>checklist-v1.json</c>). Entrega somente o JSON bruto.
/// </summary>
public sealed class EmbeddedChecklistCatalogProvider : IChecklistCatalogProvider
{
    /// <summary>Identificador desta origem.</summary>
    public const string ProviderKind = ChecklistCatalogOptions.DefaultSource;

    /// <summary>Nome do recurso embutido com o JSON do catálogo.</summary>
    private const string ResourceName = "KinkConsentManager.Core.Infrastructure.Schemas.checklist-v1.json";

    /// <inheritdoc />
    public string Kind => ProviderKind;

    /// <inheritdoc />
    public bool Supports(ChecklistCatalogRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        return string.IsNullOrWhiteSpace(request.Source)
            || string.Equals(request.Source.Trim(), ProviderKind, StringComparison.OrdinalIgnoreCase);
    }

    /// <inheritdoc />
    public async Task<RawChecklistCatalog> LoadAsync(ChecklistCatalogRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        var assembly = typeof(EmbeddedChecklistCatalogProvider).Assembly;
        await using var stream = assembly.GetManifestResourceStream(ResourceName)
            ?? throw new InvalidOperationException($"Embedded checklist schema resource '{ResourceName}' was not found.");
        using var reader = new StreamReader(stream);
        var content = await reader.ReadToEndAsync(cancellationToken);
        return new RawChecklistCatalog(Kind, content);
    }
}
