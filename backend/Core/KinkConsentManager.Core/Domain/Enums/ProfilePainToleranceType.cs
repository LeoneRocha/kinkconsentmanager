using System.Text.Json.Serialization;

namespace KinkConsentManager.Core.Domain.Enums;

/// <summary>Tolerância à dor no perfil (wire JSON snake_case).</summary>
public enum ProfilePainToleranceType : short
{
    /// <summary>Wire JSON: `dont_know`.</summary>
    [JsonStringEnumMemberName("dont_know")]
    DontKnow = 0,

    /// <summary>Wire JSON: `very_low`.</summary>

    [JsonStringEnumMemberName("very_low")]
    VeryLow = 1,

    /// <summary>Wire JSON: `low`.</summary>

    [JsonStringEnumMemberName("low")]
    Low = 2,

    /// <summary>Wire JSON: `medium`.</summary>

    [JsonStringEnumMemberName("medium")]
    Medium = 3,

    /// <summary>Wire JSON: `high`.</summary>

    [JsonStringEnumMemberName("high")]
    High = 4,

    /// <summary>Wire JSON: `very_high`.</summary>

    [JsonStringEnumMemberName("very_high")]
    VeryHigh = 5
}
