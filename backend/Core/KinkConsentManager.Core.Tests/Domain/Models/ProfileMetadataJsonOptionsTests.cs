using System.Text.Json;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Models;
using NUnit.Framework;

namespace KinkConsentManager.Core.Tests.Domain.Models;

[TestFixture]
public sealed class ProfileMetadataJsonOptionsTests
{
    [Test]
    public void Serialize_ShouldWriteNumericEnumValuesAndKeepCustomTextAsString()
    {
        var metadata = new UserKinkProfileMetadata
        {
            Roles = ["top"],
            PainTolerance = ProfilePainTolerance.DontKnow,
            TheoreticalExperience = ProfileExperienceLevel.Years10Plus,
            PracticalExperience = ProfileExperienceLevel.Custom,
            PracticalExperienceYears = 12,
            RelationshipTypes =
            [
                new ProfileRelationshipType { Kind = ProfileRelationshipTypeKind.Tpe },
                new ProfileRelationshipType { Kind = ProfileRelationshipTypeKind.Custom, CustomText = "Contrato D/s" }
            ],
            Locations =
            [
                new ProfileLocation { Kind = ProfileLocationKind.Private },
                new ProfileLocation { Kind = ProfileLocationKind.Custom, CustomText = "Dungeon privada" }
            ],
            InterestCategories =
            [
                new ProfileInterestCategory { Kind = ProfileInterestCategoryKind.SexualActs },
                new ProfileInterestCategory { Kind = ProfileInterestCategoryKind.Custom, CustomText = "Pet play" }
            ],
            IncludeProfileInShareByDefault = true
        };

        var json = JsonSerializer.Serialize(metadata, ProfileMetadataJsonOptions.Default);

        using (Assert.EnterMultipleScope())
        {
            json.Should().Contain("\"painTolerance\":0");
            json.Should().Contain("\"theoreticalExperience\":4");
            json.Should().Contain("\"practicalExperience\":5");
            json.Should().Contain("\"kind\":8");
            json.Should().Contain("\"kind\":0");
            json.Should().Contain("\"customText\":\"Contrato D/s\"");
            json.Should().Contain("\"customText\":\"Dungeon privada\"");
            json.Should().Contain("\"customText\":\"Pet play\"");
            json.Should().NotContain("\"dont_know\"");
            json.Should().NotContain("\"10_plus\"");
            json.Should().NotContain("\"tpe\"");
            json.Should().NotContain("\"private\"");
            json.Should().NotContain("\"sexual_acts\"");
            json.Should().NotContain("\"custom\"");
        }

        var roundTrip = JsonSerializer.Deserialize<UserKinkProfileMetadata>(
            json,
            ProfileMetadataJsonOptions.Default);

        roundTrip.Should().NotBeNull();
        roundTrip.Should().BeEquivalentTo(metadata);
    }

    [Test]
    public void Deserialize_WhenLegacyStringEnumsPresent_ShouldReadWithoutError()
    {
        const string legacyJson = """
            {
              "roles": ["top"],
              "locations": [
                { "kind": "private" },
                { "kind": "custom", "customText": "Clube privado" }
              ],
              "painTolerance": "dont_know",
              "relationshipTypes": [
                { "kind": "tpe" }
              ],
              "interestCategories": [
                { "kind": "sexual_acts" },
                { "kind": "shibari_rope" },
                { "kind": "sadism_masochism" },
                { "kind": "domination_submission" },
                { "kind": "role_play" },
                { "kind": "people" },
                { "kind": "restraint_equipment" },
                { "kind": "stimulation_equipment" },
                { "kind": "bodily_fluids" }
              ],
              "practicalExperience": "10_plus",
              "theoreticalExperience": "10_plus"
            }
            """;

        var deserialized = JsonSerializer.Deserialize<UserKinkProfileMetadata>(
            legacyJson,
            ProfileMetadataJsonOptions.Default);

        deserialized.Should().NotBeNull();
        using (Assert.EnterMultipleScope())
        {
            deserialized!.Roles.Should().BeEquivalentTo(["top"]);
            deserialized.PainTolerance.Should().Be(ProfilePainTolerance.DontKnow);
            deserialized.TheoreticalExperience.Should().Be(ProfileExperienceLevel.Years10Plus);
            deserialized.PracticalExperience.Should().Be(ProfileExperienceLevel.Years10Plus);
            deserialized.Locations.Should().HaveCount(2);
            deserialized.Locations[0].Kind.Should().Be(ProfileLocationKind.Private);
            deserialized.Locations[1].Kind.Should().Be(ProfileLocationKind.Custom);
            deserialized.Locations[1].CustomText.Should().Be("Clube privado");
            deserialized.RelationshipTypes.Should().ContainSingle(r => r.Kind == ProfileRelationshipTypeKind.Tpe);
            deserialized.InterestCategories.Select(i => i.Kind).Should().BeEquivalentTo(
            [
                ProfileInterestCategoryKind.SexualActs,
                ProfileInterestCategoryKind.ShibariRope,
                ProfileInterestCategoryKind.SadismMasochism,
                ProfileInterestCategoryKind.DominationSubmission,
                ProfileInterestCategoryKind.RolePlay,
                ProfileInterestCategoryKind.People,
                ProfileInterestCategoryKind.RestraintEquipment,
                ProfileInterestCategoryKind.StimulationEquipment,
                ProfileInterestCategoryKind.BodilyFluids
            ]);
        }
    }

    [Test]
    public void SharedProfileSnapshot_RoundTrip_ShouldWriteNumericEnums()
    {
        var snapshot = new SharedProfileSnapshot
        {
            DisplayName = "Senhor Leo",
            Roles = ["top"],
            PainTolerance = ProfilePainTolerance.Medium,
            TheoreticalExperience = ProfileExperienceLevel.Years5To10,
            PracticalExperience = ProfileExperienceLevel.Years10Plus,
            RelationshipTypes =
            [
                new ProfileRelationshipType { Kind = ProfileRelationshipTypeKind.Tpe },
                new ProfileRelationshipType { Kind = ProfileRelationshipTypeKind.Custom, CustomText = "Acordo livre" }
            ],
            Locations = [new ProfileLocation { Kind = ProfileLocationKind.Private }],
            InterestCategories = [new ProfileInterestCategory { Kind = ProfileInterestCategoryKind.Bondage }],
            CapturedAtUtc = new DateTime(2026, 12, 5, 20, 0, 0, DateTimeKind.Utc)
        };

        var json = JsonSerializer.Serialize(snapshot, ProfileMetadataJsonOptions.Default);

        using (Assert.EnterMultipleScope())
        {
            json.Should().Contain("\"painTolerance\":3");
            json.Should().Contain("\"theoreticalExperience\":3");
            json.Should().Contain("\"practicalExperience\":4");
            json.Should().Contain("\"customText\":\"Acordo livre\"");
            json.Should().Contain("\"displayName\":\"Senhor Leo\"");
            json.Should().NotContain("\"medium\"");
            json.Should().NotContain("\"tpe\"");
            json.Should().NotContain("\"bondage\"");
        }

        var roundTrip = JsonSerializer.Deserialize<SharedProfileSnapshot>(
            json,
            ProfileMetadataJsonOptions.Default);

        roundTrip.Should().NotBeNull();
        roundTrip.Should().BeEquivalentTo(snapshot);
    }
}
