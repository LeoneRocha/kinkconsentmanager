using System.Text.Json.Serialization;

namespace KinkConsentManager.Core.Domain.Enums;

/// <summary>Kind de tipo de relacionamento no perfil.</summary>
public enum ProfileRelationshipTypeKindType : short
{
    /// <summary>Wire JSON: `not_informed`.</summary>
    [JsonStringEnumMemberName("not_informed")]
    NotInformed = 0,

    /// <summary>Wire JSON: `casual_sessions`.</summary>

    [JsonStringEnumMemberName("casual_sessions")]
    CasualSessions = 1,

    /// <summary>Wire JSON: `monogamy`.</summary>

    [JsonStringEnumMemberName("monogamy")]
    Monogamy = 2,

    /// <summary>Wire JSON: `non_monogamy`.</summary>

    [JsonStringEnumMemberName("non_monogamy")]
    NonMonogamy = 3,

    /// <summary>Wire JSON: `cuckolding`.</summary>

    [JsonStringEnumMemberName("cuckolding")]
    Cuckolding = 4,

    /// <summary>Wire JSON: `multiple_partners`.</summary>

    [JsonStringEnumMemberName("multiple_partners")]
    MultiplePartners = 5,

    /// <summary>Wire JSON: `swing`.</summary>

    [JsonStringEnumMemberName("swing")]
    Swing = 6,

    /// <summary>Wire JSON: `polyamory`.</summary>

    [JsonStringEnumMemberName("polyamory")]
    Polyamory = 7,

    /// <summary>Wire JSON: `tpe`.</summary>

    [JsonStringEnumMemberName("tpe")]
    Tpe = 8,

    /// <summary>Wire JSON: `epe`.</summary>

    [JsonStringEnumMemberName("epe")]
    Epe = 9,

    /// <summary>Wire JSON: `ppe`.</summary>

    [JsonStringEnumMemberName("ppe")]
    Ppe = 10,

    /// <summary>Wire JSON: `availability_24_7`.</summary>

    [JsonStringEnumMemberName("availability_24_7")]
    Availability247 = 11,

    /// <summary>Wire JSON: `custom`.</summary>

    [JsonStringEnumMemberName("custom")]
    Custom = 12
}
