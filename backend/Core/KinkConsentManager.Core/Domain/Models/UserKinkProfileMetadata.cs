using System.Text.Json;
using System.Text.Json.Serialization;
using KinkConsentManager.Core.Domain.Enums;

namespace KinkConsentManager.Core.Domain.Models;

/// <summary>Payload tipado persistido na coluna Metadata (jsonb) de UserKinkProfile.</summary>
public sealed class UserKinkProfileMetadata
{
    /// <summary>Role IDs (≥ 1 no save válido).</summary>
    public List<string> Roles { get; set; } = new();

    /// <summary>Tolerância à dor.</summary>
    public ProfilePainTolerance PainTolerance { get; set; }

    /// <summary>Experiência teórica.</summary>
    public ProfileExperienceLevel TheoreticalExperience { get; set; }

    /// <summary>Anos quando TheoreticalExperience = Custom.</summary>
    public int? TheoreticalExperienceYears { get; set; }

    /// <summary>Experiência prática.</summary>
    public ProfileExperienceLevel PracticalExperience { get; set; }

    /// <summary>Anos quando PracticalExperience = Custom.</summary>
    public int? PracticalExperienceYears { get; set; }

    /// <summary>Tipos de relacionamento.</summary>
    public List<ProfileRelationshipType> RelationshipTypes { get; set; } = new();

    /// <summary>Interesses em locais.</summary>
    public List<ProfileLocation> Locations { get; set; } = new();

    /// <summary>Subcategorias / interesses.</summary>
    public List<ProfileInterestCategory> InterestCategories { get; set; } = new();
}

/// <summary>Item de relacionamento. CustomText só quando Kind = Custom.</summary>
public sealed class ProfileRelationshipType
{
    /// <summary>Discriminador do tipo.</summary>
    public ProfileRelationshipTypeKind Kind { get; set; }

    /// <summary>Texto livre quando Kind = Custom.</summary>
    public string? CustomText { get; set; }
}

/// <summary>Item de interesse em local. CustomText só quando Kind = Custom.</summary>
public sealed class ProfileLocation
{
    /// <summary>Discriminador do local.</summary>
    public ProfileLocationKind Kind { get; set; }

    /// <summary>Texto livre quando Kind = Custom.</summary>
    public string? CustomText { get; set; }
}

/// <summary>Item de interesse/categoria. CustomText só quando Kind = Custom.</summary>
public sealed class ProfileInterestCategory
{
    /// <summary>Discriminador da categoria.</summary>
    public ProfileInterestCategoryKind Kind { get; set; }

    /// <summary>Texto livre quando Kind = Custom.</summary>
    public string? CustomText { get; set; }
}

/// <summary>Options JSON compartilhadas para Metadata (enums com JsonStringEnumMemberName).</summary>
public static class ProfileMetadataJsonOptions
{
    /// <summary>Instância compartilhada (camelCase + JsonStringEnumConverter).</summary>
    public static JsonSerializerOptions Default { get; } = Create();

    private static JsonSerializerOptions Create()
    {
        var options = new JsonSerializerOptions
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
            DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
            WriteIndented = false
        };
        options.Converters.Add(new JsonStringEnumConverter());
        return options;
    }
}
