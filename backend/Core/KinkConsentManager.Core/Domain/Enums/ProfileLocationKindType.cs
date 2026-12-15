using System.Text.Json.Serialization;

namespace KinkConsentManager.Core.Domain.Enums;

/// <summary>Kind de interesse em local no perfil.</summary>
public enum ProfileLocationKindType : short
{
    /// <summary>Wire JSON: `private`.</summary>
    [JsonStringEnumMemberName("private")]
    Private = 0,

    /// <summary>Wire JSON: `public_controlled`.</summary>

    [JsonStringEnumMemberName("public_controlled")]
    PublicControlled = 1,

    /// <summary>Wire JSON: `clubs_meetings`.</summary>

    [JsonStringEnumMemberName("clubs_meetings")]
    ClubsMeetings = 2,

    /// <summary>Wire JSON: `custom`.</summary>

    [JsonStringEnumMemberName("custom")]
    Custom = 3
}
