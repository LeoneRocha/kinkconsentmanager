using System.Text.Json;
using KinkConsentManager.Core.Infrastructure.Schemas.Providers;
using NUnit.Framework;

namespace KinkConsentManager.Core.Tests.Infrastructure;

[TestFixture]
public sealed class ChecklistSchemaGoldenTests
{
    private const string ResourceName = "KinkConsentManager.Core.Infrastructure.Schemas.checklist-v1.json";

    [Test]
    public void EmbeddedSchema_ShouldMatchFrozenUidGolden()
    {
        // Cenário: JSON embutido no assembly confrontado com o golden id -> uid do frontend.
        // Objetivo: Falhar se algum UID mudar, sumir ou aparecer sem registro no golden.
        var golden = ReadGolden();
        var embedded = ReadEmbeddedPairs();

        embedded.Should().HaveCount(91);
        golden.Should().HaveCount(91);
        embedded.Should().BeEquivalentTo(golden);
    }

    [Test]
    public void EmbeddedSchema_ShouldNotRepeatAnyUid()
    {
        // Cenário: Todos os UIDs do JSON embutido (grupos, perguntas e opções).
        // Objetivo: Garantir unicidade global dos UIDs.
        var embedded = ReadEmbeddedPairs();

        embedded.Values.Should().OnlyHaveUniqueItems();
        ReadGolden().Values.Should().OnlyHaveUniqueItems();
    }

    [Test]
    public void EmbeddedSchema_ShouldKeepLoadingForLegacyAndCurrentVersions()
    {
        // Cenário: Orquestrador que aceita 1.0.0 (rascunhos antigos, visão de compatibilidade) , 1.1.0 e 2.0 (catálogo atual).
        // Objetivo: Confirmar que o recurso embutido carrega e que cada versão devolve a sua identificação.
        var catalog = ChecklistCatalogTestFactory.Create();

        var legacy = catalog.GetSchema("1.0.0");
        var legacy11 = catalog.GetSchema("1.1.0");
        var current = catalog.GetSchema("2.0");

        legacy.Should().NotBeNull();
        legacy!.SchemaVersion.Should().Be("1.0.0");
        current.Should().NotBeNull();
        current!.SchemaVersion.Should().Be("2.0");
        legacy11.Should().NotBeNull();
        legacy11!.SchemaVersion.Should().Be("1.1.0");
        current.Items.Should().HaveCount(legacy.Items.Count);
        catalog.GetSchema("9.9.9").Should().BeNull();
    }

    private static Dictionary<string, string> ReadGolden()
    {
        var goldenPath = Path.GetFullPath(Path.Combine(
            TestContext.CurrentContext.TestDirectory,
            "..", "..", "..", "..", "..", "..",
            "frontend", "src", "app", "core", "models", "__tests__", "checklist-uid-golden.json"));

        // Ausência do golden é falha, não ignorado.
        File.Exists(goldenPath).Should().BeTrue($"the UID golden must exist at {goldenPath}");

        using var document = JsonDocument.Parse(File.ReadAllText(goldenPath));
        return document.RootElement.EnumerateObject()
            .ToDictionary(p => p.Name, p => p.Value.GetString()!, StringComparer.Ordinal);
    }

    private static Dictionary<string, string> ReadEmbeddedPairs()
    {
        using var stream = typeof(EmbeddedChecklistCatalogProvider).Assembly.GetManifestResourceStream(ResourceName);
        stream.Should().NotBeNull();

        using var document = JsonDocument.Parse(stream!);
        var pairs = new Dictionary<string, string>(StringComparer.Ordinal);

        foreach (var group in document.RootElement.GetProperty("groups").EnumerateArray())
        {
            pairs.Add(group.GetProperty("id").GetString()!, group.GetProperty("groupUid").GetString()!);

            foreach (var item in group.GetProperty("items").EnumerateArray())
            {
                pairs.Add(item.GetProperty("id").GetString()!, item.GetProperty("questionUid").GetString()!);

                if (!item.TryGetProperty("options", out var options))
                {
                    continue;
                }

                foreach (var option in options.EnumerateArray())
                {
                    pairs.Add(option.GetProperty("id").GetString()!, option.GetProperty("optionUid").GetString()!);
                }
            }
        }

        return pairs;
    }
}
