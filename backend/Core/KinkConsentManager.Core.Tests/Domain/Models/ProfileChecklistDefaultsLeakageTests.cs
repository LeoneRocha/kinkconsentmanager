using System.Text.Json;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Models;
using NUnit.Framework;

namespace KinkConsentManager.Core.Tests.Domain.Models;

/// <summary>
/// CD-52: as respostas padrão do checklist (dado sensível, ex.: alergias) vivem só em
/// <see cref="UserKinkProfileMetadata"/> e nunca saem pelo snapshot público do link compartilhado.
/// </summary>
[TestFixture]
public sealed class ProfileChecklistDefaultsLeakageTests
{
    private const string SensitiveText = "alergia-a-latex-segredo";

    private static readonly string[] SnapshotAllowlist =
    [
        nameof(SharedProfileSnapshot.DisplayName),
        nameof(SharedProfileSnapshot.PainTolerance),
        nameof(SharedProfileSnapshot.RelationshipTypes),
        nameof(SharedProfileSnapshot.Locations),
        nameof(SharedProfileSnapshot.InterestCategories),
        nameof(SharedProfileSnapshot.CapturedAtUtc)
    ];

    private static readonly string[] PublicDtoAllowlist =
    [
        nameof(SharedProfilePublicDto.DisplayName),
        nameof(SharedProfilePublicDto.PainTolerance),
        nameof(SharedProfilePublicDto.RelationshipTypes),
        nameof(SharedProfilePublicDto.Locations),
        nameof(SharedProfilePublicDto.InterestCategories),
        nameof(SharedProfilePublicDto.CapturedAtUtc)
    ];

    [Test]
    public void SharedProfileSnapshot_ShouldExposeOnlyAllowlistedProperties()
    {
        // Cenário: Novo campo adicionado ao snapshot sem revisão de privacidade.
        // Objetivo: Falhar o teste para forçar a revisão (allowlist); defaults nunca entram no snapshot.
        var properties = typeof(SharedProfileSnapshot).GetProperties().Select(p => p.Name);

        properties.Should().BeEquivalentTo(SnapshotAllowlist);
    }

    [Test]
    public void SharedProfilePublicDto_ShouldExposeOnlyAllowlistedProperties()
    {
        // Cenário: Novo campo adicionado ao DTO público sem revisão de privacidade.
        // Objetivo: Falhar o teste para forçar a revisão (allowlist); defaults nunca entram no DTO público.
        var properties = typeof(SharedProfilePublicDto).GetProperties()
            .Where(p => p.Name != "EqualityContract")
            .Select(p => p.Name);

        properties.Should().BeEquivalentTo(PublicDtoAllowlist);
    }

    [Test]
    public void FromMetadata_WhenMetadataHasChecklistDefaults_ShouldNotCarryThemToSnapshotOrPublicDto()
    {
        // Cenário: Metadata com defaults sensíveis é capturada para um link compartilhado.
        // Objetivo: Garantir que o texto sensível não apareça no JSON do snapshot nem no DTO público serializado.
        var metadata = new UserKinkProfileMetadata
        {
            Roles = ["top"],
            PainTolerance = ProfilePainToleranceType.Low,
            ChecklistDefaults = new Dictionary<string, ProfileChecklistDefault>
            {
                ["question_11111111-1111-4111-8111-111111111111"] = new() { CustomText = SensitiveText },
                ["question_22222222-2222-4222-8222-222222222222"] = new() { OtherText = SensitiveText }
            }
        };

        var snapshot = SharedProfileSnapshot.FromMetadata("Nick", metadata, DateTime.UtcNow);
        var snapshotJson = ProfileJsonPayloadSerializer.SerializeCompactJson(snapshot);
        var publicJson = JsonSerializer.Serialize(snapshot.ToPublicDto());

        using (Assert.EnterMultipleScope())
        {
            snapshotJson.Should().NotContain(SensitiveText);
            snapshotJson.Should().NotContainEquivalentOf("checklistDefaults");
            publicJson.Should().NotContain(SensitiveText);
            publicJson.Should().NotContainEquivalentOf("checklistDefaults");
        }
    }

    [Test]
    public void FromMetadata_ShouldNotCarryRolesOrExperienceToSnapshotOrPublicDto()
    {
        // Cenário: Perfil com papéis e experiências preenchidos é capturado para um link compartilhado.
        // Objetivo: Garantir que papéis e experiências não sejam persistidos no snapshot nem expostos no DTO público.
        // Arrange
        var metadata = new UserKinkProfileMetadata
        {
            Roles = ["top", "rigger"],
            PainTolerance = ProfilePainToleranceType.Low,
            TheoreticalExperience = ProfileExperienceLevelType.Custom,
            TheoreticalExperienceYears = 12,
            PracticalExperience = ProfileExperienceLevelType.Years10Plus
        };

        // Act
        var snapshot = SharedProfileSnapshot.FromMetadata("Nick", metadata, DateTime.UtcNow);
        var snapshotJson = ProfileJsonPayloadSerializer.SerializeCompactJson(snapshot);
        var publicJson = JsonSerializer.Serialize(snapshot.ToPublicDto());

        // Assert
        using (Assert.EnterMultipleScope())
        {
            snapshotJson.Should().NotContainEquivalentOf("roles");
            snapshotJson.Should().NotContainEquivalentOf("experience");
            publicJson.Should().NotContainEquivalentOf("roles");
            publicJson.Should().NotContainEquivalentOf("experience");
        }
    }

    [Test]
    public void Deserialize_WhenLegacySnapshotHasRolesAndExperience_ShouldIgnoreThem()
    {
        // Cenário: Snapshot gravado antes da remoção ainda traz papéis e experiências.
        // Objetivo: Garantir leitura sem erro e sem expor esses campos no DTO público.
        // Arrange
        const string legacyJson = """
            {"displayName":"Nick","roles":[0,8],"painTolerance":3,"theoreticalExperience":3,"theoreticalExperienceYears":null,"practicalExperience":4,"relationshipTypes":[],"locations":[],"interestCategories":[],"capturedAtUtc":"2026-12-05T20:00:00Z"}
            """;

        // Act
        var snapshot = ProfileJsonPayloadSerializer.Deserialize<SharedProfileSnapshot>(legacyJson);
        var publicJson = JsonSerializer.Serialize(snapshot!.ToPublicDto());

        // Assert
        using (Assert.EnterMultipleScope())
        {
            snapshot.DisplayName.Should().Be("Nick");
            snapshot.PainTolerance.Should().Be(ProfilePainToleranceType.Medium);
            publicJson.Should().NotContainEquivalentOf("roles");
            publicJson.Should().NotContainEquivalentOf("experience");
        }
    }

    [Test]
    public void Metadata_WhenSerialized_ShouldRoundTripChecklistDefaults()
    {
        // Cenário: Metadata do perfil com defaults é serializada e lida de volta (parte protegida).
        // Objetivo: Garantir que a persistência preserve os defaults e leia registros sem a seção como vazio.
        var metadata = new UserKinkProfileMetadata
        {
            ChecklistDefaults = new Dictionary<string, ProfileChecklistDefault>
            {
                ["question_11111111-1111-4111-8111-111111111111"] = new()
                {
                    SelectedOptionUids = ["option_a", "__other__"],
                    OtherText = "x"
                }
            }
        };

        var json = ProfileJsonPayloadSerializer.SerializeCompactJson(metadata);
        var restored = ProfileJsonPayloadSerializer.Deserialize<UserKinkProfileMetadata>(json)!;
        var legacy = ProfileJsonPayloadSerializer.Deserialize<UserKinkProfileMetadata>("{\"roles\":[]}")!;

        using (Assert.EnterMultipleScope())
        {
            restored.ChecklistDefaults.Should().ContainKey("question_11111111-1111-4111-8111-111111111111");
            restored.ChecklistDefaults["question_11111111-1111-4111-8111-111111111111"].SelectedOptionUids
                .Should().Equal("option_a", "__other__");
            legacy.ChecklistDefaults.Should().BeEmpty();
        }
    }
}
