using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;

namespace KinkConsentManager.Core.Domain.Models;

/// <summary>
/// Snapshot Zero-PII das preferências de perfil anexadas a um link de compartilhamento.
/// Não contém Login, Email, UserKinkId, AccountKind nem PlanTier.
/// </summary>
public sealed class SharedProfileSnapshot
{
    /// <summary>Nome de exibição / Nick público do perfil no momento do snapshot.</summary>
    public string DisplayName { get; set; } = string.Empty;

    /// <summary>Papéis selecionados no perfil (persistidos como códigos numéricos compactos).</summary>
    [System.Text.Json.Serialization.JsonConverter(typeof(ProfileRolesCompactJsonConverter))]
    public List<string> Roles { get; set; } = new();

    /// <summary>Tolerância à dor.</summary>
    public ProfilePainToleranceType PainTolerance { get; set; }

    /// <summary>Experiência teórica.</summary>
    public ProfileExperienceLevelType TheoreticalExperience { get; set; }

    /// <summary>Anos quando <see cref="TheoreticalExperience"/> = Custom.</summary>
    public int? TheoreticalExperienceYears { get; set; }

    /// <summary>Experiência prática.</summary>
    public ProfileExperienceLevelType PracticalExperience { get; set; }

    /// <summary>Anos quando <see cref="PracticalExperience"/> = Custom.</summary>
    public int? PracticalExperienceYears { get; set; }

    /// <summary>Tipos de relacionamento.</summary>
    public List<ProfileRelationshipType> RelationshipTypes { get; set; } = new();

    /// <summary>Interesses em locais.</summary>
    public List<ProfileLocation> Locations { get; set; } = new();

    /// <summary>Categorias / interesses.</summary>
    public List<ProfileInterestCategory> InterestCategories { get; set; } = new();

    /// <summary>Data/hora UTC da captura do snapshot.</summary>
    public DateTime CapturedAtUtc { get; set; }

    /// <summary>
    /// Captura uma cópia imutável e Zero-PII dos dados decifrados do perfil atual para persistência no share.
    /// </summary>
    public static SharedProfileSnapshot FromMetadata(
        string? displayName,
        UserKinkProfileMetadata metadata,
        DateTime capturedAtUtc)
    {
        ArgumentNullException.ThrowIfNull(metadata);

        return new SharedProfileSnapshot
        {
            DisplayName = (displayName ?? string.Empty).Trim(),
            Roles = [.. metadata.Roles],
            PainTolerance = metadata.PainTolerance,
            TheoreticalExperience = metadata.TheoreticalExperience,
            TheoreticalExperienceYears = metadata.TheoreticalExperienceYears,
            PracticalExperience = metadata.PracticalExperience,
            PracticalExperienceYears = metadata.PracticalExperienceYears,
            RelationshipTypes = metadata.RelationshipTypes
                .Select(i => new ProfileRelationshipType { Kind = i.Kind, CustomText = i.CustomText })
                .ToList(),
            Locations = metadata.Locations
                .Select(i => new ProfileLocation { Kind = i.Kind, CustomText = i.CustomText })
                .ToList(),
            InterestCategories = metadata.InterestCategories
                .Select(i => new ProfileInterestCategory { Kind = i.Kind, CustomText = i.CustomText })
                .ToList(),
            CapturedAtUtc = capturedAtUtc.Kind == DateTimeKind.Utc
                ? capturedAtUtc
                : capturedAtUtc.ToUniversalTime()
        };
    }

    /// <summary>
    /// Projeta o snapshot armazenado para o contrato público Zero-PII.
    /// </summary>
    public SharedProfilePublicDto ToPublicDto() =>
        new(
            DisplayName,
            Roles.AsReadOnly(),
            PainTolerance,
            TheoreticalExperience,
            TheoreticalExperienceYears,
            PracticalExperience,
            PracticalExperienceYears,
            RelationshipTypes.AsReadOnly(),
            Locations.AsReadOnly(),
            InterestCategories.AsReadOnly(),
            CapturedAtUtc);
}
