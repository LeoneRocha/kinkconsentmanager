using System.Collections.Concurrent;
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

        var scales = ParseScaleValues(root);
        var items = ParseItemDefinitions(root);
        var declaredVersion = ResolveDeclaredVersion(root, schemaVersion);

        return new ChecklistSchemaDefinition(
            declaredVersion,
            scales,
            items.AsReadOnly());
    }

    private static HashSet<string> ParseScaleValues(JsonElement root)
    {
        var scales = new HashSet<string>(StringComparer.Ordinal);
        if (!root.TryGetProperty("scales", out var scalesElement) || scalesElement.ValueKind != JsonValueKind.Array)
        {
            return scales;
        }

        foreach (var scale in scalesElement.EnumerateArray())
        {
            var value = TryReadNonEmptyString(scale, "value");
            if (value is not null)
            {
                scales.Add(value);
            }
        }

        return scales;
    }

    private static List<ChecklistSchemaItemDefinition> ParseItemDefinitions(JsonElement root)
    {
        var items = new List<ChecklistSchemaItemDefinition>();
        if (!root.TryGetProperty("groups", out var groupsElement) || groupsElement.ValueKind != JsonValueKind.Array)
        {
            return items;
        }

        foreach (var group in groupsElement.EnumerateArray())
        {
            AppendGroupItems(group, items);
        }

        return items;
    }

    private static void AppendGroupItems(JsonElement group, List<ChecklistSchemaItemDefinition> items)
    {
        if (!group.TryGetProperty("items", out var itemsElement) || itemsElement.ValueKind != JsonValueKind.Array)
        {
            return;
        }

        foreach (var item in itemsElement.EnumerateArray())
        {
            var id = TryReadNonEmptyString(item, "id");
            var type = TryReadNonEmptyString(item, "type");
            if (id is null || type is null)
            {
                continue;
            }

            items.Add(new ChecklistSchemaItemDefinition(id, type));
        }
    }

    private static string? TryReadNonEmptyString(JsonElement element, string propertyName)
    {
        if (!element.TryGetProperty(propertyName, out var property) || property.ValueKind != JsonValueKind.String)
        {
            return null;
        }

        var value = property.GetString();
        return string.IsNullOrWhiteSpace(value) ? null : value;
    }

    private static string ResolveDeclaredVersion(JsonElement root, string fallbackVersion)
    {
        if (!root.TryGetProperty("schemaVersion", out var versionElement))
        {
            return fallbackVersion;
        }

        return versionElement.GetString() ?? fallbackVersion;
    }
}
