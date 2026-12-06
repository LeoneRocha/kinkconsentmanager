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
        ["top"] = (short)ProfileParticipantRole.Top,
        ["bottom"] = (short)ProfileParticipantRole.Bottom,
        ["switch"] = (short)ProfileParticipantRole.Switch,
        ["dominant"] = (short)ProfileParticipantRole.Dominant,
        ["submissive"] = (short)ProfileParticipantRole.Submissive,
        ["sadist"] = (short)ProfileParticipantRole.Sadist,
        ["masochist"] = (short)ProfileParticipantRole.Masochist,
        ["fetishist"] = (short)ProfileParticipantRole.Fetishist,
        ["rigger"] = (short)ProfileParticipantRole.Rigger,
        ["bunny"] = (short)ProfileParticipantRole.Bunny,
        ["other"] = (short)ProfileParticipantRole.Other
    }.ToFrozenDictionary(StringComparer.Ordinal);

    /// <summary>Mapeamento reverso de código numérico compacto para role ID (wire).</summary>
    public static readonly FrozenDictionary<short, string> RoleCodeToId =
        RoleIdToCode.ToFrozenDictionary(kv => kv.Value, kv => kv.Key);

    /// <summary>Valores válidos de tolerância à dor.</summary>
    public static readonly FrozenSet<ProfilePainTolerance> PainTolerances =
        Enum.GetValues<ProfilePainTolerance>().ToFrozenSet();

    /// <summary>Valores válidos de experiência.</summary>
    public static readonly FrozenSet<ProfileExperienceLevel> ExperienceLevels =
        Enum.GetValues<ProfileExperienceLevel>().ToFrozenSet();

    /// <summary>Kinds válidos de relacionamento.</summary>
    public static readonly FrozenSet<ProfileRelationshipTypeKind> RelationshipTypeKinds =
        Enum.GetValues<ProfileRelationshipTypeKind>().ToFrozenSet();

    /// <summary>Kinds válidos de local.</summary>
    public static readonly FrozenSet<ProfileLocationKind> LocationKinds =
        Enum.GetValues<ProfileLocationKind>().ToFrozenSet();

    /// <summary>Kinds válidos de interesse.</summary>
    public static readonly FrozenSet<ProfileInterestCategoryKind> InterestCategoryKinds =
        Enum.GetValues<ProfileInterestCategoryKind>().ToFrozenSet();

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
