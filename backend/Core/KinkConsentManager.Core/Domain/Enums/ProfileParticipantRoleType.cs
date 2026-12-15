using System.Text.Json.Serialization;

namespace KinkConsentManager.Core.Domain.Enums;

/// <summary>Papéis selecionáveis no perfil do usuário (armazenamento compacto numérico).</summary>
public enum ProfileParticipantRoleType : short
{
    /// <summary>Wire ID: `top`.</summary>
    [JsonStringEnumMemberName("top")]
    Top = 0,

    /// <summary>Wire ID: `bottom`.</summary>
    [JsonStringEnumMemberName("bottom")]
    Bottom = 1,

    /// <summary>Wire ID: `switch`.</summary>
    [JsonStringEnumMemberName("switch")]
    Switch = 2,

    /// <summary>Wire ID: `dominant`.</summary>
    [JsonStringEnumMemberName("dominant")]
    Dominant = 3,

    /// <summary>Wire ID: `submissive`.</summary>
    [JsonStringEnumMemberName("submissive")]
    Submissive = 4,

    /// <summary>Wire ID: `sadist`.</summary>
    [JsonStringEnumMemberName("sadist")]
    Sadist = 5,

    /// <summary>Wire ID: `masochist`.</summary>
    [JsonStringEnumMemberName("masochist")]
    Masochist = 6,

    /// <summary>Wire ID: `fetishist`.</summary>
    [JsonStringEnumMemberName("fetishist")]
    Fetishist = 7,

    /// <summary>Wire ID: `rigger`.</summary>
    [JsonStringEnumMemberName("rigger")]
    Rigger = 8,

    /// <summary>Wire ID: `bunny`.</summary>
    [JsonStringEnumMemberName("bunny")]
    Bunny = 9,

    /// <summary>Wire ID: `other`.</summary>
    [JsonStringEnumMemberName("other")]
    Other = 10,
}
