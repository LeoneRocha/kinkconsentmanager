using System.Text.Json.Serialization;

namespace KinkConsentManager.Core.Domain.Enums;

/// <summary>Faixa de experiência teórica ou prática (wire JSON snake_case).</summary>
public enum ProfileExperienceLevelType : short
{
    /// <summary>Wire JSON: `none`.</summary>
    [JsonStringEnumMemberName("none")]
    None = 0,

    /// <summary>Wire JSON: `0_3`.</summary>

    [JsonStringEnumMemberName("0_3")]
    Years0To3 = 1,

    /// <summary>Wire JSON: `3_5`.</summary>

    [JsonStringEnumMemberName("3_5")]
    Years3To5 = 2,

    /// <summary>Wire JSON: `5_10`.</summary>

    [JsonStringEnumMemberName("5_10")]
    Years5To10 = 3,

    /// <summary>Wire JSON: `10_plus`.</summary>

    [JsonStringEnumMemberName("10_plus")]
    Years10Plus = 4,

    /// <summary>Wire JSON: `custom`.</summary>

    [JsonStringEnumMemberName("custom")]
    Custom = 5
}
