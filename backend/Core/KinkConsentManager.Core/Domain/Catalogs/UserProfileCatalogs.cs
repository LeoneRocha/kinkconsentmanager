using System.Collections.Frozen;
using KinkConsentManager.Core.Domain.Enums;

namespace KinkConsentManager.Core.Domain.Catalogs;

/// <summary>Catálogos estáticos de validação do perfil do usuário.</summary>
public static class UserProfileCatalogs
{
    /// <summary>IDs de participantRoles reutilizados do checklist.</summary>
    public static readonly FrozenSet<string> ParticipantRoles = new HashSet<string>(StringComparer.Ordinal)
    {
        "top", "bottom", "switch", "dominant", "submissive", "sadist", "masochist",
        "fetishist", "rigger", "bunny", "other"
    }.ToFrozenSet(StringComparer.Ordinal);

    /// <summary>Mapeamento canônico de role ID (wire) para código numérico compacto no banco.</summary>
    public static readonly FrozenDictionary<string, short> RoleIdToCode = new Dictionary<string, short>(StringComparer.Ordinal)
    {
        ["top"] = (short)ProfileParticipantRoleType.Top,
        ["bottom"] = (short)ProfileParticipantRoleType.Bottom,
        ["switch"] = (short)ProfileParticipantRoleType.Switch,
        ["dominant"] = (short)ProfileParticipantRoleType.Dominant,
        ["submissive"] = (short)ProfileParticipantRoleType.Submissive,
        ["sadist"] = (short)ProfileParticipantRoleType.Sadist,
        ["masochist"] = (short)ProfileParticipantRoleType.Masochist,
        ["fetishist"] = (short)ProfileParticipantRoleType.Fetishist,
        ["rigger"] = (short)ProfileParticipantRoleType.Rigger,
        ["bunny"] = (short)ProfileParticipantRoleType.Bunny,
        ["other"] = (short)ProfileParticipantRoleType.Other
    }.ToFrozenDictionary(StringComparer.Ordinal);

    /// <summary>Mapeamento reverso de código numérico compacto para role ID (wire).</summary>
    public static readonly FrozenDictionary<short, string> RoleCodeToId =
        RoleIdToCode.ToFrozenDictionary(kv => kv.Value, kv => kv.Key);

    /// <summary>Valores válidos de tolerância à dor.</summary>
    public static readonly FrozenSet<ProfilePainToleranceType> PainTolerances =
        Enum.GetValues<ProfilePainToleranceType>().ToFrozenSet();

    /// <summary>Valores válidos de experiência.</summary>
    public static readonly FrozenSet<ProfileExperienceLevelType> ExperienceLevels =
        Enum.GetValues<ProfileExperienceLevelType>().ToFrozenSet();

    /// <summary>Kinds válidos de relacionamento.</summary>
    public static readonly FrozenSet<ProfileRelationshipTypeKindType> RelationshipTypeKinds =
        Enum.GetValues<ProfileRelationshipTypeKindType>().ToFrozenSet();

    /// <summary>Kinds válidos de local.</summary>
    public static readonly FrozenSet<ProfileLocationKindType> LocationKinds =
        Enum.GetValues<ProfileLocationKindType>().ToFrozenSet();

    /// <summary>Kinds válidos de interesse.</summary>
    public static readonly FrozenSet<ProfileInterestCategoryKindType> InterestCategoryKinds =
        Enum.GetValues<ProfileInterestCategoryKindType>().ToFrozenSet();

    /// <summary>Indica se o role ID pertence ao catálogo de participantRoles.</summary>
    public static bool IsValidRole(string? roleId) =>
        !string.IsNullOrWhiteSpace(roleId) && ParticipantRoles.Contains(roleId.Trim());

    /// <summary>Converte um role ID (ex.: "top") no código numérico compacto.</summary>
    public static bool TryGetRoleCode(string? roleId, out short code)
    {
        if (string.IsNullOrWhiteSpace(roleId))
        {
            code = default;
            return false;
        }

        return RoleIdToCode.TryGetValue(roleId.Trim(), out code);
    }

    /// <summary>Converte um código numérico compacto no role ID canônico (ex.: "top").</summary>
    public static bool TryGetRoleId(short code, out string roleId) =>
        RoleCodeToId.TryGetValue(code, out roleId!);
}
