using System.Text.Json;
using NUnit.Framework;
using KinkConsentManager.Core.Domain.Enums;

namespace KinkConsentManager.Core.Tests.Infrastructure;

[TestFixture]
public sealed class ChecklistSchemaParityTests
{
    [TestCase(ChecklistVersionType.Minimal, "checklist-v1.json")]
    [TestCase(ChecklistVersionType.Complete, "checklist-v1-complete.json")]
    public void EmbeddedSchema_ShouldMatchFrontendStructuralDefinition(ChecklistVersionType versionType, string fileName)
    {
        // Cenário: Catálogo do orquestrador (backend) de cada edição (Mínima e Completa) comparado ao JSON parseado do frontend.
        // Objetivo: Garantir paridade de UIDs, tipos, languageStringKey, order, pais, opções, profileEligible, origin (grupo e pergunta), allowOtherOption, maxLength e supersedes.
        var catalog = ChecklistCatalogTestFactory.Create();
        var embedded = catalog.GetSchema(versionType, "3.1");

        embedded.Should().NotBeNull();
        embedded!.VersionType.Should().Be(versionType);
        embedded.ValidScales.Should().HaveCount(6);
        var frontendPath = Path.GetFullPath(Path.Combine(
            TestContext.CurrentContext.TestDirectory,
            "..", "..", "..", "..", "..", "..",
            "frontend", "src", "assets", "schemas", fileName));

        File.Exists(frontendPath).Should().BeTrue($"the frontend schema must exist at {frontendPath}");

        using var frontendDoc = JsonDocument.Parse(File.ReadAllText(frontendPath));
        var frontendSupersedes = frontendDoc.RootElement.GetProperty("supersedes")
            .EnumerateArray()
            .Select(v => v.GetString()!)
            .ToArray();
        var frontendGroups = frontendDoc.RootElement.GetProperty("groups").EnumerateArray().ToArray();

        var frontendGroupRows = frontendGroups
            .Select(g => (
                Uid: g.GetProperty("groupUid").GetString()!,
                Id: g.GetProperty("id").GetString()!,
                Key: g.GetProperty("languageStringKey").GetString()!,
                Order: g.GetProperty("order").GetInt32(),
                Origin: (ChecklistItemOriginType)g.GetProperty("origin").GetInt32(),
                OrderGroup: (ChecklistOrderGroupType?)g.GetProperty("orderGroup").GetInt32()))
            .OrderBy(g => g.Uid, StringComparer.Ordinal)
            .ToArray();
        var embeddedGroupRows = embedded.Groups
            .Select(g => (g.GroupUid, g.LegacyId, g.LanguageStringKey, g.Order, g.Origin, g.OrderGroup))
            .OrderBy(g => g.GroupUid, StringComparer.Ordinal)
            .ToArray();

        var frontendItems = frontendGroups
            .SelectMany(g => g.GetProperty("items").EnumerateArray())
            .ToArray();
        var frontendItemRows = frontendItems
            .Select(i => (
                Uid: i.GetProperty("questionUid").GetString()!,
                GroupUid: i.GetProperty("groupUid").GetString()!,
                Id: i.GetProperty("id").GetString()!,
                Key: i.GetProperty("languageStringKey").GetString()!,
                Type: (ChecklistQuestionType)i.GetProperty("type").GetInt32(),
                Order: i.GetProperty("order").GetInt32(),
                Eligible: i.GetProperty("profileEligible").GetBoolean(),
                Origin: (ChecklistItemOriginType)i.GetProperty("origin").GetInt32(),
                AllowOther: i.TryGetProperty("allowOtherOption", out var allowOther) && allowOther.GetBoolean(),
                MaxLength: i.TryGetProperty("maxLength", out var maxLength) ? maxLength.GetInt32() : (int?)null))
            .OrderBy(i => i.Uid, StringComparer.Ordinal)
            .ToArray();
        var embeddedItemRows = embedded.Items
            .Select(i => (i.QuestionUid, i.GroupUid, i.LegacyId, i.LanguageStringKey, i.Type, i.Order, i.ProfileEligible, i.Origin, i.AllowOtherOption, i.MaxLength))
            .OrderBy(i => i.QuestionUid, StringComparer.Ordinal)
            .ToArray();

        var frontendOptionRows = frontendItems
            .Where(i => i.TryGetProperty("options", out _))
            .SelectMany(i => i.GetProperty("options").EnumerateArray())
            .Select(o => (
                Uid: o.GetProperty("optionUid").GetString()!,
                QuestionUid: o.GetProperty("questionUid").GetString()!,
                Id: o.GetProperty("id").GetString()!,
                Key: o.GetProperty("languageStringKey").GetString()!,
                Order: o.GetProperty("order").GetInt32()))
            .OrderBy(o => o.Uid, StringComparer.Ordinal)
            .ToArray();
        var embeddedOptionRows = embedded.Items
            .SelectMany(i => i.Options)
            .Select(o => (o.OptionUid, o.QuestionUid, o.LegacyId, o.LanguageStringKey, o.Order))
            .OrderBy(o => o.OptionUid, StringComparer.Ordinal)
            .ToArray();

        var frontendScales = frontendDoc.RootElement.GetProperty("scales").EnumerateArray().ToArray();
        var frontendRootRoles = frontendDoc.RootElement.GetProperty("participantRoles").EnumerateArray()
            .Select(r => r.GetInt32())
            .ToArray();
        var frontendNodeRows = frontendGroups
            .SelectMany(g => new[] { g }.Concat(g.GetProperty("items").EnumerateArray()))
            .Select(n => (
                Uid: n.TryGetProperty("questionUid", out var q) ? q.GetString()! : n.GetProperty("groupUid").GetString()!,
                RolePair: n.TryGetProperty("rolePairId", out var rp) ? rp.GetInt32() : (int?)null,
                Roles: string.Join(',', n.GetProperty("participantRoles").EnumerateArray().Select(r => r.GetInt32()))))
            .OrderBy(n => n.Uid, StringComparer.Ordinal)
            .ToArray();
        var embeddedNodeRows = embedded.Groups
            .Select(g => (Uid: g.GroupUid, RolePair: (int?)g.RolePairId, Roles: string.Join(',', g.ParticipantRoles!.Select(r => (int)r))))
            .Concat(embedded.Items.Select(i => (Uid: i.QuestionUid, RolePair: (int?)i.RolePairId, Roles: string.Join(',', i.ParticipantRoles!.Select(r => (int)r)))))
            .OrderBy(n => n.Uid, StringComparer.Ordinal)
            .ToArray();

        using (Assert.EnterMultipleScope())
        {
            frontendScales.Should().OnlyContain(s => s.GetProperty("id").GetInt32() == s.GetProperty("value").GetInt32());
            frontendScales.Select(s => (ChecklistScaleLevelType)s.GetProperty("value").GetInt32())
                .Should().BeEquivalentTo(embedded.ValidScales);
            frontendRootRoles.Should().Equal(Enum.GetValues<ChecklistParticipantRoleType>().Select(r => (int)r));
            embeddedNodeRows.Should().Equal(frontendNodeRows);
            embeddedGroupRows.Should().Equal(frontendGroupRows.Select(g => (g.Uid, g.Id, g.Key, g.Order, g.Origin, g.OrderGroup)));
            embeddedItemRows.Should().Equal(frontendItemRows.Select(i => (i.Uid, i.GroupUid, i.Id, i.Key, i.Type, i.Order, i.Eligible, i.Origin, i.AllowOther, i.MaxLength)));
            embeddedOptionRows.Should().Equal(frontendOptionRows.Select(o => (o.Uid, o.QuestionUid, o.Id, o.Key, o.Order)));
            embedded.SchemaVersion.Should().Be(frontendDoc.RootElement.GetProperty("schemaVersion").GetString());
            foreach (var superseded in frontendSupersedes)
            {
                var compatibility = catalog.GetSchema(versionType, superseded);
                compatibility.Should().NotBeNull($"the frontend declares that it supersedes {superseded}");
                compatibility!.SchemaVersion.Should().Be(superseded);
                compatibility.Items.Select(i => i.LegacyId).Should().Equal(embedded.Items.Select(i => i.LegacyId));
            }
        }
    }

    [Test]
    public void EmbeddedSchema_WhenSimplified_ShouldProjectScaleQuestionsFromCompleteFrontendFile()
    {
        // Cenário: Simplificada no backend, comparada ao JSON da Completa no frontend (não há terceiro arquivo).
        // Objetivo: A projeção expõe só as perguntas de escala da Completa, com os mesmos UIDs, e versionType 4.
        var catalog = ChecklistCatalogTestFactory.Create();
        var simplified = catalog.GetSchema(ChecklistVersionType.Simplified, "3.1");

        simplified.Should().NotBeNull();
        simplified!.VersionType.Should().Be(ChecklistVersionType.Simplified);

        var frontendPath = Path.GetFullPath(Path.Combine(
            TestContext.CurrentContext.TestDirectory,
            "..", "..", "..", "..", "..", "..",
            "frontend", "src", "assets", "schemas", "checklist-v1-complete.json"));

        File.Exists(frontendPath).Should().BeTrue($"the frontend schema must exist at {frontendPath}");

        using var frontendDoc = JsonDocument.Parse(File.ReadAllText(frontendPath));
        var frontendScaleUids = frontendDoc.RootElement.GetProperty("groups")
            .EnumerateArray()
            .SelectMany(g => g.GetProperty("items").EnumerateArray())
            .Where(i => i.GetProperty("type").GetInt32() == (int)ChecklistQuestionType.ScaleMatrix)
            .Select(i => i.GetProperty("questionUid").GetString()!)
            .OrderBy(uid => uid, StringComparer.Ordinal)
            .ToArray();
        var simplifiedUids = simplified.Items
            .Select(i => i.QuestionUid)
            .OrderBy(uid => uid, StringComparer.Ordinal)
            .ToArray();

        using (Assert.EnterMultipleScope())
        {
            simplified.Items.Should().OnlyContain(i => i.Type == ChecklistQuestionType.ScaleMatrix);
            simplifiedUids.Should().Equal(frontendScaleUids);
            simplified.SchemaVersion.Should().Be(frontendDoc.RootElement.GetProperty("schemaVersion").GetString());
            frontendDoc.RootElement.GetProperty("versionType").GetInt32().Should().Be((int)ChecklistVersionType.Complete);
        }
    }
}
