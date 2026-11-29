using System.Text.Json;
using KinkConsentManager.Core.Infrastructure.Schemas;
using NUnit.Framework;

namespace KinkConsentManager.Core.Tests.Infrastructure;

[TestFixture]
public sealed class ChecklistSchemaParityTests
{
    [Test]
    public void EmbeddedSchema_ShouldMatchFrontendStructuralDefinition()
    {
        var catalog = new EmbeddedChecklistSchemaCatalog();
        var embedded = catalog.GetSchema("1.0.0");

        embedded.Should().NotBeNull();
        embedded!.Items.Should().HaveCount(51);
        embedded.ValidScales.Should().HaveCount(6);
        embedded.Items.Count(i => i.Type == "scale_matrix").Should().Be(45);
        embedded.Items.Count(i => i.Type == "single_choice").Should().Be(1);
        embedded.Items.Count(i => i.Type == "multiple_choice").Should().Be(3);
        embedded.Items.Count(i => i.Type == "restricted_text").Should().Be(2);

        var frontendPath = Path.GetFullPath(Path.Combine(
            TestContext.CurrentContext.TestDirectory,
            "..", "..", "..", "..", "..", "..",
            "frontend", "src", "assets", "schemas", "checklist-v1.json"));

        if (!File.Exists(frontendPath))
        {
            Assert.Ignore($"Frontend schema not found at {frontendPath}");
        }

        using var frontendDoc = JsonDocument.Parse(File.ReadAllText(frontendPath));
        var frontendItems = frontendDoc.RootElement
            .GetProperty("groups")
            .EnumerateArray()
            .SelectMany(g => g.GetProperty("items").EnumerateArray())
            .Select(i => (
                Id: i.GetProperty("id").GetString()!,
                Type: i.GetProperty("type").GetString()!))
            .OrderBy(i => i.Id, StringComparer.Ordinal)
            .ToArray();

        var embeddedItems = embedded.Items
            .Select(i => (i.Id, i.Type))
            .OrderBy(i => i.Id, StringComparer.Ordinal)
            .ToArray();

        embeddedItems.Should().Equal(frontendItems);
    }
}
