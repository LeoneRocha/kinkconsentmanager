using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Models;

namespace KinkConsentManager.Core.Domain.DTOs.Profiles;

/// <summary>Request HTTP achatado para upsert do perfil.</summary>
/// <param name="DisplayName">Nome de exibição do perfil.</param>
/// <param name="Roles">IDs dos papéis do participante.</param>
/// <param name="PainTolerance">Tolerância à dor.</param>
/// <param name="TheoreticalExperience">Nível de experiência teórica.</param>
/// <param name="TheoreticalExperienceYears">Anos de experiência teórica; só vale no nível personalizado.</param>
/// <param name="PracticalExperience">Nível de experiência prática.</param>
/// <param name="PracticalExperienceYears">Anos de experiência prática; só vale no nível personalizado.</param>
/// <param name="RelationshipTypes">Tipos de relacionamento de interesse.</param>
/// <param name="Locations">Locais de interesse.</param>
/// <param name="InterestCategories">Categorias de interesse.</param>
/// <param name="IncludeProfileInShareByDefault">Indica se o perfil entra por padrão nos novos links compartilhados.</param>
/// <param name="ChecklistDefaults">Respostas padrão do checklist, chaveadas por <c>questionUid</c>.</param>
public sealed record UpsertUserKinkProfileRequestDto(
    string DisplayName,
    IReadOnlyList<string> Roles,
    ProfilePainToleranceType PainTolerance,
    ProfileExperienceLevelType TheoreticalExperience,
    int? TheoreticalExperienceYears,
    ProfileExperienceLevelType PracticalExperience,
    int? PracticalExperienceYears,
    IReadOnlyList<ProfileRelationshipType> RelationshipTypes,
    IReadOnlyList<ProfileLocation> Locations,
    IReadOnlyList<ProfileInterestCategory> InterestCategories,
    bool IncludeProfileInShareByDefault = false,
    IReadOnlyDictionary<string, ProfileChecklistDefault>? ChecklistDefaults = null);

/// <summary>DTO de resposta do perfil (inclui AccountKind/PlanTier somente leitura).</summary>
/// <param name="Id">Identificador do perfil.</param>
/// <param name="DisplayName">Nome de exibição do perfil.</param>
/// <param name="Roles">IDs dos papéis do participante.</param>
/// <param name="PainTolerance">Tolerância à dor.</param>
/// <param name="TheoreticalExperience">Nível de experiência teórica.</param>
/// <param name="TheoreticalExperienceYears">Anos de experiência teórica, quando informados.</param>
/// <param name="PracticalExperience">Nível de experiência prática.</param>
/// <param name="PracticalExperienceYears">Anos de experiência prática, quando informados.</param>
/// <param name="RelationshipTypes">Tipos de relacionamento de interesse.</param>
/// <param name="Locations">Locais de interesse.</param>
/// <param name="InterestCategories">Categorias de interesse.</param>
/// <param name="AccountKind">Tipo da conta (somente leitura).</param>
/// <param name="PlanTier">Plano da conta (somente leitura).</param>
/// <param name="CreatedAt">Data/hora UTC de criação do perfil.</param>
/// <param name="UpdatedAt">Data/hora UTC da última atualização do perfil.</param>
/// <param name="IncludeProfileInShareByDefault">Indica se o perfil entra por padrão nos novos links compartilhados.</param>
/// <param name="ChecklistDefaults">Respostas padrão do checklist, chaveadas por <c>questionUid</c>.</param>
public sealed record UserKinkProfileDto(
    long Id,
    string DisplayName,
    IReadOnlyList<string> Roles,
    ProfilePainToleranceType PainTolerance,
    ProfileExperienceLevelType TheoreticalExperience,
    int? TheoreticalExperienceYears,
    ProfileExperienceLevelType PracticalExperience,
    int? PracticalExperienceYears,
    IReadOnlyList<ProfileRelationshipType> RelationshipTypes,
    IReadOnlyList<ProfileLocation> Locations,
    IReadOnlyList<ProfileInterestCategory> InterestCategories,
    AccountKind AccountKind,
    PlanTier PlanTier,
    DateTime CreatedAt,
    DateTime UpdatedAt,
    bool IncludeProfileInShareByDefault = false,
    IReadOnlyDictionary<string, ProfileChecklistDefault>? ChecklistDefaults = null);
