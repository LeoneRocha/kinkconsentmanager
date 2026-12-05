using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Models;

namespace KinkConsentManager.Core.Domain.DTOs.Profiles;

/// <summary>Request HTTP achatado para upsert do perfil.</summary>
public sealed record UpsertUserKinkProfileRequestDto(
    string DisplayName,
    IReadOnlyList<string> Roles,
    ProfilePainTolerance PainTolerance,
    ProfileExperienceLevel TheoreticalExperience,
    int? TheoreticalExperienceYears,
    ProfileExperienceLevel PracticalExperience,
    int? PracticalExperienceYears,
    IReadOnlyList<ProfileRelationshipType> RelationshipTypes,
    IReadOnlyList<ProfileLocation> Locations,
    IReadOnlyList<ProfileInterestCategory> InterestCategories,
    bool IncludeProfileInShareByDefault = false);

/// <summary>DTO de resposta do perfil (inclui AccountKind/PlanTier somente leitura).</summary>
public sealed record UserKinkProfileDto(
    long Id,
    string DisplayName,
    IReadOnlyList<string> Roles,
    ProfilePainTolerance PainTolerance,
    ProfileExperienceLevel TheoreticalExperience,
    int? TheoreticalExperienceYears,
    ProfileExperienceLevel PracticalExperience,
    int? PracticalExperienceYears,
    IReadOnlyList<ProfileRelationshipType> RelationshipTypes,
    IReadOnlyList<ProfileLocation> Locations,
    IReadOnlyList<ProfileInterestCategory> InterestCategories,
    AccountKind AccountKind,
    PlanTier PlanTier,
    DateTime CreatedAt,
    DateTime UpdatedAt,
    bool IncludeProfileInShareByDefault = false);
