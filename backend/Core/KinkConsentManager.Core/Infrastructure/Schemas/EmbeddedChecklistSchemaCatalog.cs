using System.Collections.Concurrent;
using System.Reflection;
using System.Text.Json;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Interfaces.Services;

namespace KinkConsentManager.Core.Infrastructure.Schemas;

/// <summary>
/// Catálogo singleton que carrega e cacheia definições estruturais de schema embutidas no assembly.
/// </summary>
public sealed class EmbeddedChecklistSchemaCatalog : IChecklistSchemaCatalog
{
    private const string ResourceName = "KinkConsentManager.Core.Infrastructure.Schemas.checklist-v1.json";
    private static readonly ConcurrentDictionary<string, ChecklistSchemaDefinition> Cache = new(StringComparer.Ordinal);

    /// <summary>
    /// Inicializa o catálogo carregando o schema padrão embutido.
    /// </summary>
    public EmbeddedChecklistSchemaCatalog()
    {
        EnsureLoaded("1.0.0");
    }

    /// <inheritdoc />
    public ChecklistSchemaDefinition? GetSchema(string schemaVersion)
    {
        if (string.IsNullOrWhiteSpace(schemaVersion))
        {
            return null;
        }

        var normalized = schemaVersion.Trim();
        if (Cache.TryGetValue(normalized, out var cached))
        {
            return cached;
        }

        return EnsureLoaded(normalized);
    }

    private static ChecklistSchemaDefinition? EnsureLoaded(string schemaVersion)
    {
        if (!string.Equals(schemaVersion, "1.0.0", StringComparison.Ordinal))
        {
            return null;
        }

        return Cache.GetOrAdd(schemaVersion, static version => LoadEmbeddedSchema(version));
    }

    private static ChecklistSchemaDefinition LoadEmbeddedSchema(string schemaVersion)
    {
        var assembly = typeof(EmbeddedChecklistSchemaCatalog).Assembly;
        using var stream = assembly.GetManifestResourceStream(ResourceName)
            ?? throw new InvalidOperationException($"Embedded checklist schema resource '{ResourceName}' was not found.");

        using var document = JsonDocument.Parse(stream);
        var root = document.RootElement;

        var scales = new HashSet<string>(StringComparer.Ordinal);
        if (root.TryGetProperty("scales", out var scalesElement) && scalesElement.ValueKind == JsonValueKind.Array)
        {
            foreach (var scale in scalesElement.EnumerateArray())
            {
                if (scale.TryGetProperty("value", out var valueElement)
                    && valueElement.ValueKind == JsonValueKind.String)
                {
                    var value = valueElement.GetString();
                    if (!string.IsNullOrWhiteSpace(value))
                    {
                        scales.Add(value);
                    }
                }
            }
        }

        var items = new List<ChecklistSchemaItemDefinition>();
        if (root.TryGetProperty("groups", out var groupsElement) && groupsElement.ValueKind == JsonValueKind.Array)
        {
            foreach (var group in groupsElement.EnumerateArray())
            {
                if (!group.TryGetProperty("items", out var itemsElement)
                    || itemsElement.ValueKind != JsonValueKind.Array)
                {
                    continue;
                }

                foreach (var item in itemsElement.EnumerateArray())
                {
                    var id = item.TryGetProperty("id", out var idElement) ? idElement.GetString() : null;
                    var type = item.TryGetProperty("type", out var typeElement) ? typeElement.GetString() : null;
                    if (string.IsNullOrWhiteSpace(id) || string.IsNullOrWhiteSpace(type))
                    {
                        continue;
                    }

                    items.Add(new ChecklistSchemaItemDefinition(id, type));
                }
            }
        }

        var declaredVersion = root.TryGetProperty("schemaVersion", out var versionElement)
            ? versionElement.GetString() ?? schemaVersion
            : schemaVersion;

        return new ChecklistSchemaDefinition(
            declaredVersion,
            scales,
            items.AsReadOnly());
    }
}
