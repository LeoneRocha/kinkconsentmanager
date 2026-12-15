using System.Text.Json.Serialization;

namespace KinkConsentManager.Core.Domain.Enums;

/// <summary>Kind de subcategoria / interesse no perfil.</summary>
public enum ProfileInterestCategoryKindType : short
{
    /// <summary>Wire JSON: `sexual_acts`.</summary>
    [JsonStringEnumMemberName("sexual_acts")]
    SexualActs = 0,

    /// <summary>Wire JSON: `bondage`.</summary>

    [JsonStringEnumMemberName("bondage")]
    Bondage = 1,

    /// <summary>Wire JSON: `shibari_rope`.</summary>

    [JsonStringEnumMemberName("shibari_rope")]
    ShibariRope = 2,

    /// <summary>Wire JSON: `sadism_masochism`.</summary>

    [JsonStringEnumMemberName("sadism_masochism")]
    SadismMasochism = 3,

    /// <summary>Wire JSON: `domination_submission`.</summary>

    [JsonStringEnumMemberName("domination_submission")]
    DominationSubmission = 4,

    /// <summary>Wire JSON: `humiliation_degradation`.</summary>

    [JsonStringEnumMemberName("humiliation_degradation")]
    HumiliationDegradation = 5,

    /// <summary>Wire JSON: `role_play`.</summary>

    [JsonStringEnumMemberName("role_play")]
    RolePlay = 6,

    /// <summary>Wire JSON: `fetishes`.</summary>

    [JsonStringEnumMemberName("fetishes")]
    Fetishes = 7,

    /// <summary>Wire JSON: `people`.</summary>

    [JsonStringEnumMemberName("people")]
    People = 8,

    /// <summary>Wire JSON: `clothing`.</summary>

    [JsonStringEnumMemberName("clothing")]
    Clothing = 9,

    /// <summary>Wire JSON: `restraint_equipment`.</summary>

    [JsonStringEnumMemberName("restraint_equipment")]
    RestraintEquipment = 10,

    /// <summary>Wire JSON: `stimulation_equipment`.</summary>

    [JsonStringEnumMemberName("stimulation_equipment")]
    StimulationEquipment = 11,

    /// <summary>Wire JSON: `bodily_fluids`.</summary>

    [JsonStringEnumMemberName("bodily_fluids")]
    BodilyFluids = 12,

    /// <summary>Wire JSON: `custom`.</summary>

    [JsonStringEnumMemberName("custom")]
    Custom = 13
}
