export type AccountKind = 'General' | 'Admin';
export type PlanTier = 'Free' | 'Paid';

/** IDs JSON do enum ProfilePainTolerance (wire format). */
export type ProfilePainToleranceId =
  'dont_know' | 'very_low' | 'low' | 'medium' | 'high' | 'very_high';

export const PROFILE_PAIN_TOLERANCES = [
  'dont_know',
  'very_low',
  'low',
  'medium',
  'high',
  'very_high',
] as const satisfies readonly ProfilePainToleranceId[];

/** IDs JSON do enum ProfileExperienceLevel (wire format). */
export type ProfileExperienceLevelId = 'none' | '0_3' | '3_5' | '5_10' | '10_plus' | 'custom';

export const PROFILE_EXPERIENCE_LEVELS = [
  'none',
  '0_3',
  '3_5',
  '5_10',
  '10_plus',
  'custom',
] as const satisfies readonly ProfileExperienceLevelId[];

/** Kind IDs — ProfileRelationshipTypeKind */
export type ProfileRelationshipTypeKindId =
  | 'not_informed'
  | 'casual_sessions'
  | 'monogamy'
  | 'non_monogamy'
  | 'cuckolding'
  | 'multiple_partners'
  | 'swing'
  | 'polyamory'
  | 'tpe'
  | 'epe'
  | 'ppe'
  | 'availability_24_7'
  | 'custom';

export const PROFILE_RELATIONSHIP_TYPE_KINDS = [
  'not_informed',
  'casual_sessions',
  'monogamy',
  'non_monogamy',
  'cuckolding',
  'multiple_partners',
  'swing',
  'polyamory',
  'tpe',
  'epe',
  'ppe',
  'availability_24_7',
  'custom',
] as const satisfies readonly ProfileRelationshipTypeKindId[];

/** Kind IDs — ProfileLocationKind */
export type ProfileLocationKindId = 'private' | 'public_controlled' | 'clubs_meetings' | 'custom';

export const PROFILE_LOCATION_KINDS = [
  'private',
  'public_controlled',
  'clubs_meetings',
  'custom',
] as const satisfies readonly ProfileLocationKindId[];

/** Kind IDs — ProfileInterestCategoryKind */
export type ProfileInterestCategoryKindId =
  | 'sexual_acts'
  | 'bondage'
  | 'shibari_rope'
  | 'sadism_masochism'
  | 'domination_submission'
  | 'humiliation_degradation'
  | 'role_play'
  | 'fetishes'
  | 'people'
  | 'clothing'
  | 'restraint_equipment'
  | 'stimulation_equipment'
  | 'bodily_fluids'
  | 'custom';

export const PROFILE_INTEREST_CATEGORY_KINDS = [
  'sexual_acts',
  'bondage',
  'shibari_rope',
  'sadism_masochism',
  'domination_submission',
  'humiliation_degradation',
  'role_play',
  'fetishes',
  'people',
  'clothing',
  'restraint_equipment',
  'stimulation_equipment',
  'bodily_fluids',
  'custom',
] as const satisfies readonly ProfileInterestCategoryKindId[];

/** IDs de participantRoles reutilizados do checklist. */
export const PROFILE_PARTICIPANT_ROLE_IDS = [
  'top',
  'bottom',
  'switch',
  'dominant',
  'submissive',
  'sadist',
  'masochist',
  'fetishist',
  'rigger',
  'bunny',
  'other',
] as const;

export type ProfileParticipantRoleId = (typeof PROFILE_PARTICIPANT_ROLE_IDS)[number];

/** Limites centralizados dos itens personalizados do perfil (fácil ajuste no frontend). */
export const PROFILE_CUSTOM_LIMITS = {
  maxTextLength: 100,
  freeMaxItemsPerSection: 3,
  paidMaxItemsPerSection: 20,
} as const;

/** Objeto por item (wire = Metadata). */
export interface ProfileRelationshipType {
  readonly kind: ProfileRelationshipTypeKindId;
  readonly customText: string | null;
}

export interface ProfileLocation {
  readonly kind: ProfileLocationKindId;
  readonly customText: string | null;
}

export interface ProfileInterestCategory {
  readonly kind: ProfileInterestCategoryKindId;
  readonly customText: string | null;
}

export interface UserProfileDto {
  readonly id: number;
  readonly displayName: string;
  readonly roles: readonly string[];
  readonly painTolerance: ProfilePainToleranceId;
  readonly theoreticalExperience: ProfileExperienceLevelId;
  readonly theoreticalExperienceYears: number | null;
  readonly practicalExperience: ProfileExperienceLevelId;
  readonly practicalExperienceYears: number | null;
  readonly relationshipTypes: readonly ProfileRelationshipType[];
  readonly locations: readonly ProfileLocation[];
  readonly interestCategories: readonly ProfileInterestCategory[];
  readonly accountKind: AccountKind;
  readonly planTier: PlanTier;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly includeProfileInShareByDefault?: boolean;
}

export interface UpsertUserProfileRequest {
  readonly displayName: string;
  readonly roles: readonly string[];
  readonly painTolerance: ProfilePainToleranceId;
  readonly theoreticalExperience: ProfileExperienceLevelId;
  readonly theoreticalExperienceYears: number | null;
  readonly practicalExperience: ProfileExperienceLevelId;
  readonly practicalExperienceYears: number | null;
  readonly relationshipTypes: readonly ProfileRelationshipType[];
  readonly locations: readonly ProfileLocation[];
  readonly interestCategories: readonly ProfileInterestCategory[];
  readonly includeProfileInShareByDefault?: boolean;
}

/**
 * Snapshot Zero-PII do perfil anexado ao checklist compartilhado.
 * Nunca contém Login, Email, UserKinkId, AccountKind nem PlanTier.
 */
export interface SharedProfilePublicDto {
  readonly displayName: string;
  readonly roles: readonly string[];
  readonly painTolerance: ProfilePainToleranceId;
  readonly theoreticalExperience: ProfileExperienceLevelId;
  readonly theoreticalExperienceYears: number | null;
  readonly practicalExperience: ProfileExperienceLevelId;
  readonly practicalExperienceYears: number | null;
  readonly relationshipTypes: readonly ProfileRelationshipType[];
  readonly locations: readonly ProfileLocation[];
  readonly interestCategories: readonly ProfileInterestCategory[];
  readonly capturedAtUtc: string;
}
