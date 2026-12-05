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
}
