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
        nameof(SharedProfileSnapshot.Roles),
        nameof(SharedProfileSnapshot.PainTolerance),
        nameof(SharedProfileSnapshot.TheoreticalExperience),
        nameof(SharedProfileSnapshot.TheoreticalExperienceYears),
        nameof(SharedProfileSnapshot.PracticalExperience),
        nameof(SharedProfileSnapshot.PracticalExperienceYears),
        nameof(SharedProfileSnapshot.RelationshipTypes),
        nameof(SharedProfileSnapshot.Locations),
        nameof(SharedProfileSnapshot.InterestCategories),
        nameof(SharedProfileSnapshot.CapturedAtUtc)
    ];

    private static readonly string[] PublicDtoAllowlist =
    [
        nameof(SharedProfilePublicDto.DisplayName),
        nameof(SharedProfilePublicDto.Roles),
        nameof(SharedProfilePublicDto.PainTolerance),
        nameof(SharedProfilePublicDto.TheoreticalExperience),
        nameof(SharedProfilePublicDto.TheoreticalExperienceYears),
        nameof(SharedProfilePublicDto.PracticalExperience),
        nameof(SharedProfilePublicDto.PracticalExperienceYears),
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
