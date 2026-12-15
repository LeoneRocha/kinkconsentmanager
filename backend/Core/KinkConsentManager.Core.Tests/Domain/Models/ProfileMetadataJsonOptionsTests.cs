using System.Text.Json;
using KinkConsentManager.Core.Domain.DTOs.Compression;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Models;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.Enums;

namespace KinkConsentManager.Core.Tests.Domain.Models;

[TestFixture]
public sealed class ProfileMetadataJsonOptionsTests
{
    [Test]
    public void Serialize_ShouldWriteNumericEnumValuesAndKeepCustomTextAsString()
    {
        var metadata = new UserKinkProfileMetadata
        {
            Roles = ["top", "rigger"],
            PainTolerance = ProfilePainToleranceType.DontKnow,
            TheoreticalExperience = ProfileExperienceLevelType.Years10Plus,
            PracticalExperience = ProfileExperienceLevelType.Custom,
            PracticalExperienceYears = 12,
            RelationshipTypes =
            [
                new ProfileRelationshipType { Kind = ProfileRelationshipTypeKindType.Tpe },
                new ProfileRelationshipType { Kind = ProfileRelationshipTypeKindType.Custom, CustomText = "Contrato D/s" }
            ],
            Locations =
            [
                new ProfileLocation { Kind = ProfileLocationKindType.Private },
                new ProfileLocation { Kind = ProfileLocationKindType.Custom, CustomText = "Dungeon privada" }
            ],
            InterestCategories =
            [
                new ProfileInterestCategory { Kind = ProfileInterestCategoryKindType.SexualActs },
                new ProfileInterestCategory { Kind = ProfileInterestCategoryKindType.Custom, CustomText = "Pet play" }
            ],
            IncludeProfileInShareByDefault = true
        };

        var json = JsonSerializer.Serialize(metadata, ProfileMetadataJsonOptions.Default);

        using (Assert.EnterMultipleScope())
        {
            json.Should().Contain("\"roles\":[0,8]");
            json.Should().Contain("\"painTolerance\":0");
            json.Should().Contain("\"theoreticalExperience\":4");
            json.Should().Contain("\"practicalExperience\":5");
            json.Should().Contain("\"kind\":8");
            json.Should().Contain("\"kind\":0");
            json.Should().Contain("\"customText\":\"Contrato D/s\"");
            json.Should().Contain("\"customText\":\"Dungeon privada\"");
            json.Should().Contain("\"customText\":\"Pet play\"");
            json.Should().NotContain("\"top\"");
            json.Should().NotContain("\"rigger\"");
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
              "roles": ["top", "rigger"],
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
            deserialized!.Roles.Should().BeEquivalentTo(["top", "rigger"]);
            deserialized.PainTolerance.Should().Be(ProfilePainToleranceType.DontKnow);
            deserialized.TheoreticalExperience.Should().Be(ProfileExperienceLevelType.Years10Plus);
            deserialized.PracticalExperience.Should().Be(ProfileExperienceLevelType.Years10Plus);
            deserialized.Locations.Should().HaveCount(2);
            deserialized.Locations[0].Kind.Should().Be(ProfileLocationKindType.Private);
            deserialized.Locations[1].Kind.Should().Be(ProfileLocationKindType.Custom);
            deserialized.Locations[1].CustomText.Should().Be("Clube privado");
            deserialized.RelationshipTypes.Should().ContainSingle(r => r.Kind == ProfileRelationshipTypeKindType.Tpe);
            deserialized.InterestCategories.Select(i => i.Kind).Should().BeEquivalentTo(
            [
                ProfileInterestCategoryKindType.SexualActs,
                ProfileInterestCategoryKindType.ShibariRope,
                ProfileInterestCategoryKindType.SadismMasochism,
                ProfileInterestCategoryKindType.DominationSubmission,
                ProfileInterestCategoryKindType.RolePlay,
                ProfileInterestCategoryKindType.People,
                ProfileInterestCategoryKindType.RestraintEquipment,
                ProfileInterestCategoryKindType.StimulationEquipment,
                ProfileInterestCategoryKindType.BodilyFluids
            ]);
        }
    }

    [Test]
    public void SharedProfileSnapshot_RoundTrip_ShouldWriteNumericEnums()
    {
        var snapshot = new SharedProfileSnapshot
        {
            DisplayName = "Senhor Leo",
            Roles = ["top", "rigger"],
            PainTolerance = ProfilePainToleranceType.Medium,
            TheoreticalExperience = ProfileExperienceLevelType.Years5To10,
            PracticalExperience = ProfileExperienceLevelType.Years10Plus,
            RelationshipTypes =
            [
                new ProfileRelationshipType { Kind = ProfileRelationshipTypeKindType.Tpe },
                new ProfileRelationshipType { Kind = ProfileRelationshipTypeKindType.Custom, CustomText = "Acordo livre" }
            ],
            Locations = [new ProfileLocation { Kind = ProfileLocationKindType.Private }],
            InterestCategories = [new ProfileInterestCategory { Kind = ProfileInterestCategoryKindType.Bondage }],
            CapturedAtUtc = new DateTime(2026, 12, 5, 20, 0, 0, DateTimeKind.Utc)
        };

        var json = JsonSerializer.Serialize(snapshot, ProfileMetadataJsonOptions.Default);

        using (Assert.EnterMultipleScope())
        {
            json.Should().Contain("\"roles\":[0,8]");
            json.Should().Contain("\"painTolerance\":3");
            json.Should().Contain("\"theoreticalExperience\":3");
            json.Should().Contain("\"practicalExperience\":4");
            json.Should().Contain("\"customText\":\"Acordo livre\"");
            json.Should().Contain("\"displayName\":\"Senhor Leo\"");
            json.Should().NotContain("\"top\"");
            json.Should().NotContain("\"rigger\"");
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

    [Test]
    public void ProfileJsonPayloadSerializer_UserKinkProfileMetadata_ShouldCompressAndRoundTripWithBase64Scalar()
    {
        var metadata = new UserKinkProfileMetadata
        {
            Roles = ["top", "dominant", "sadist", "rigger"],
            PainTolerance = ProfilePainToleranceType.High,
            TheoreticalExperience = ProfileExperienceLevelType.Years10Plus,
            PracticalExperience = ProfileExperienceLevelType.Custom,
            PracticalExperienceYears = 15,
            RelationshipTypes =
            [
                new ProfileRelationshipType { Kind = ProfileRelationshipTypeKindType.Tpe },
                new ProfileRelationshipType { Kind = ProfileRelationshipTypeKindType.Polyamory },
                new ProfileRelationshipType { Kind = ProfileRelationshipTypeKindType.Custom, CustomText = "Contrato consensuado de longo prazo" }
            ],
            Locations =
            [
                new ProfileLocation { Kind = ProfileLocationKindType.Private },
                new ProfileLocation { Kind = ProfileLocationKindType.ClubsMeetings },
                new ProfileLocation { Kind = ProfileLocationKindType.Custom, CustomText = "Espaco privado equipado para shibari" }
            ],
            InterestCategories =
            [
                new ProfileInterestCategory { Kind = ProfileInterestCategoryKindType.SexualActs },
                new ProfileInterestCategory { Kind = ProfileInterestCategoryKindType.ShibariRope },
                new ProfileInterestCategory { Kind = ProfileInterestCategoryKindType.SadismMasochism },
                new ProfileInterestCategory { Kind = ProfileInterestCategoryKindType.DominationSubmission },
                new ProfileInterestCategory { Kind = ProfileInterestCategoryKindType.Custom, CustomText = "Pet play e suspensão avançada" }
            ],
            IncludeProfileInShareByDefault = true
        };

        var stored = ProfileJsonPayloadSerializer.SerializeCompressed(metadata);
        var compactJson = ProfileJsonPayloadSerializer.SerializeCompactJson(metadata);

        stored.Should().StartWith("\"");
        stored.Should().EndWith("\"");
        stored.Length.Should().BeLessThan(compactJson.Length);

        var decodedBase64 = JsonSerializer.Deserialize<string>(stored);
        decodedBase64.Should().NotBeNullOrWhiteSpace();
        FluentActions.Invoking(() => Convert.FromBase64String(decodedBase64!)).Should().NotThrow();

        var roundTrip = ProfileJsonPayloadSerializer.Deserialize<UserKinkProfileMetadata>(stored);
        roundTrip.Should().NotBeNull();
        roundTrip.Should().BeEquivalentTo(metadata);
    }

    [Test]
    public void ProfileJsonPayloadSerializer_SharedProfileSnapshot_ShouldCompressAndRoundTrip()
    {
        var snapshot = new SharedProfileSnapshot
        {
            DisplayName = "Senhor Leo",
            Roles = ["top", "rigger", "sadist"],
            PainTolerance = ProfilePainToleranceType.Medium,
            TheoreticalExperience = ProfileExperienceLevelType.Years5To10,
            PracticalExperience = ProfileExperienceLevelType.Years10Plus,
            RelationshipTypes =
            [
                new ProfileRelationshipType { Kind = ProfileRelationshipTypeKindType.Tpe },
                new ProfileRelationshipType { Kind = ProfileRelationshipTypeKindType.Custom, CustomText = "Acordo livre" }
            ],
            Locations =
            [
                new ProfileLocation { Kind = ProfileLocationKindType.Private },
                new ProfileLocation { Kind = ProfileLocationKindType.PublicControlled }
            ],
            InterestCategories =
            [
                new ProfileInterestCategory { Kind = ProfileInterestCategoryKindType.Bondage },
                new ProfileInterestCategory { Kind = ProfileInterestCategoryKindType.ShibariRope }
            ],
            CapturedAtUtc = new DateTime(2026, 12, 5, 20, 0, 0, DateTimeKind.Utc)
        };

        var stored = ProfileJsonPayloadSerializer.SerializeCompressed(snapshot);

        stored.Should().StartWith("\"");
        stored.Should().EndWith("\"");

        var roundTrip = ProfileJsonPayloadSerializer.Deserialize<SharedProfileSnapshot>(stored);
        roundTrip.Should().NotBeNull();
        roundTrip.Should().BeEquivalentTo(snapshot);
    }

    [Test]
    public void ProfileJsonPayloadSerializer_WhenLegacyUncompressedJson_ShouldDeserializeWithoutError()
    {
        const string legacyJson = """
            {
              "roles": ["top", "rigger"],
              "locations": [
                { "kind": "private" }
              ],
              "painTolerance": "medium",
              "relationshipTypes": [
                { "kind": "tpe" }
              ],
              "interestCategories": [
                { "kind": "shibari_rope" }
              ],
              "practicalExperience": "10_plus",
              "theoreticalExperience": "5_10"
            }
            """;

        var deserialized = ProfileJsonPayloadSerializer.Deserialize<UserKinkProfileMetadata>(legacyJson);

        deserialized.Should().NotBeNull();
        deserialized!.Roles.Should().BeEquivalentTo(["top", "rigger"]);
        deserialized.PainTolerance.Should().Be(ProfilePainToleranceType.Medium);
        deserialized.TheoreticalExperience.Should().Be(ProfileExperienceLevelType.Years5To10);
        deserialized.PracticalExperience.Should().Be(ProfileExperienceLevelType.Years10Plus);
        deserialized.Locations.Should().ContainSingle(l => l.Kind == ProfileLocationKindType.Private);
        deserialized.RelationshipTypes.Should().ContainSingle(r => r.Kind == ProfileRelationshipTypeKindType.Tpe);
        deserialized.InterestCategories.Should().ContainSingle(i => i.Kind == ProfileInterestCategoryKindType.ShibariRope);
    }

    [Test]
    public void ProfileJsonPayloadSerializer_WhenApplicationCompressionIsNone_ShouldStoreCompactJsonAndRoundTrip()
    {
        // Cenário: Definição única Compression:Algorithm=None aplicada no startup.
        // Objetivo: Garantir que o serializer de perfil respeita a mesma definição de compressão da aplicação.
        var previous = ProfileJsonPayloadSerializer.CompressionOptions;
        try
        {
            ProfileJsonPayloadSerializer.Configure(new ApplicationCompressionOptions { Algorithm = ECompressionType.None });
            var metadata = new UserKinkProfileMetadata
            {
                Roles = ["top"],
                PainTolerance = ProfilePainToleranceType.Medium
            };

            var stored = ProfileJsonPayloadSerializer.SerializeCompressed(metadata);
            var roundTrip = ProfileJsonPayloadSerializer.Deserialize<UserKinkProfileMetadata>(stored);

            stored.Should().Be(ProfileJsonPayloadSerializer.SerializeCompactJson(metadata));
            roundTrip.Should().BeEquivalentTo(metadata);
        }
        finally
        {
            ProfileJsonPayloadSerializer.Configure(previous);
        }
    }

    [Test]
    public void ChecklistDefaults_RoundTrip_ShouldPreserveOptionsAndText()
    {
        // Cenário: Perfil com respostas padrão (opções por UID e textos) serializado e lido de volta.
        // Objetivo: Garantir round-trip sem perda e sem nenhum enumerável em string no JSON gravado.
        var metadata = new UserKinkProfileMetadata();
        metadata.ChecklistDefaults["question_a"] = new ProfileChecklistDefault
        {
            QuestionUid = "question_a",
            SelectedOptionUids = ["option_1", "__other__"],
            OtherText = "texto livre"
        };
        metadata.ChecklistDefaults["question_b"] = new ProfileChecklistDefault { CustomText = "restrito" };

        var json = JsonSerializer.Serialize(metadata, ProfileMetadataJsonOptions.Default);
        var roundTrip = JsonSerializer.Deserialize<UserKinkProfileMetadata>(json, ProfileMetadataJsonOptions.Default)!;

        using (Assert.EnterMultipleScope())
        {
            json.Should().NotContain("primaryScale");
            json.Should().NotContain("reviewStatus");
            roundTrip.ChecklistDefaults.Should().BeEquivalentTo(metadata.ChecklistDefaults);
        }
    }

    [TestCase("\"primaryScale\":\"enjoy\",\"reviewStatus\":\"prefilled\"")]
    [TestCase("\"primaryScale\":4,\"reviewStatus\":0")]
    public void ChecklistDefaults_WhenStoredWithStringOrNumericEnumerables_ShouldReadAndIgnoreThem(string extraFields)
    {
        // Cenário: Metadata antiga (strings) ou nova (números) com campos enumeráveis nos defaults.
        // Objetivo: Garantir leitura sem erro nos dois formatos; o modelo só guarda opções e textos.
        var json = "{\"checklistDefaults\":{\"question_a\":{\"selectedOptionUid\":\"option_1\"," + extraFields + "}}}";

        var metadata = JsonSerializer.Deserialize<UserKinkProfileMetadata>(json, ProfileMetadataJsonOptions.Default)!;

        metadata.ChecklistDefaults["question_a"].SelectedOptionUid.Should().Be("option_1");
    }
}
