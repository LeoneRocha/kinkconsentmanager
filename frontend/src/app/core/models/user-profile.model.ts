/** Tipo da conta autenticada. */
export type AccountKind = 'General' | 'Admin';
/** Plano da conta, que define os limites de itens personalizados. */
export type PlanTier = 'Free' | 'Paid';

/** IDs JSON do enum `ProfilePainToleranceType` (formato de transporte). */
export type ProfilePainToleranceId =
  'dont_know' | 'very_low' | 'low' | 'medium' | 'high' | 'very_high';

/** Lista dos IDs de tolerância à dor, na ordem de exibição. */
export const PROFILE_PAIN_TOLERANCES = [
  'dont_know',
  'very_low',
  'low',
  'medium',
  'high',
  'very_high',
] as const satisfies readonly ProfilePainToleranceId[];

/** IDs JSON do enum `ProfileExperienceLevelType` (formato de transporte). */
export type ProfileExperienceLevelId = 'none' | '0_3' | '3_5' | '5_10' | '10_plus' | 'custom';

/** Lista dos IDs de nível de experiência, na ordem de exibição. */
export const PROFILE_EXPERIENCE_LEVELS = [
  'none',
  '0_3',
  '3_5',
  '5_10',
  '10_plus',
  'custom',
] as const satisfies readonly ProfileExperienceLevelId[];

/** IDs dos tipos de relacionamento (`ProfileRelationshipTypeKindType`). */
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

/** Lista dos IDs de tipo de relacionamento, na ordem de exibição. */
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

/** IDs dos tipos de local (`ProfileLocationKindType`). */
export type ProfileLocationKindId = 'private' | 'public_controlled' | 'clubs_meetings' | 'custom';

/** Lista dos IDs de tipo de local, na ordem de exibição. */
export const PROFILE_LOCATION_KINDS = [
  'private',
  'public_controlled',
  'clubs_meetings',
  'custom',
] as const satisfies readonly ProfileLocationKindId[];

/** IDs das categorias de interesse (`ProfileInterestCategoryKindType`). */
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

/** Lista dos IDs de categoria de interesse, na ordem de exibição. */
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

/** IDs de papéis de participante, reutilizados do checklist. */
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

/** Papel de participante aceito no perfil. */
export type ProfileParticipantRoleId = (typeof PROFILE_PARTICIPANT_ROLE_IDS)[number];

/** Limites dos itens personalizados do perfil, centralizados para facilitar o ajuste no frontend. */
export const PROFILE_CUSTOM_LIMITS = {
  maxTextLength: 100,
  freeMaxItemsPerSection: 3,
  paidMaxItemsPerSection: 20,
} as const;

/** Item de tipo de relacionamento do perfil (`Metadata` no transporte), com texto livre quando `kind` é `custom`. */
export interface ProfileRelationshipType {
  readonly kind: ProfileRelationshipTypeKindId;
  readonly customText: string | null;
}

/** Item de local do perfil, com texto livre quando `kind` é `custom`. */
export interface ProfileLocation {
  readonly kind: ProfileLocationKindId;
  readonly customText: string | null;
}

/** Item de categoria de interesse do perfil, com texto livre quando `kind` é `custom`. */
export interface ProfileInterestCategory {
  readonly kind: ProfileInterestCategoryKindId;
  readonly customText: string | null;
}

/**
 * Resposta padrão de uma pergunta elegível do checklist (wire do backend).
 * Opções vão como UID (`option_<guid>`) ou `__other__`; o ID legado e o alias `other` são rejeitados (422).
 * Dado sensível (LGPD): só em memória; nunca em cache persistente, link compartilhado, export ou log.
 */
export interface ProfileChecklistDefault {
  readonly questionUid?: string | null;
  readonly legacyId?: string | null;
  readonly selectedOptionUid?: string | null;
  readonly selectedOptionUids?: readonly string[] | null;
  readonly otherText?: string | null;
  readonly customText?: string | null;
}

/** Respostas padrão do perfil, indexadas por `questionUid`. */
export type ProfileChecklistDefaults = Readonly<Record<string, ProfileChecklistDefault>>;

/** Perfil do usuário autenticado, como devolvido pela API. */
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
  /** Define se o perfil entra por padrão nos links de compartilhamento novos. */
  readonly includeProfileInShareByDefault?: boolean;
  /** Respostas padrão do checklist; ausente/`null` quando não há nenhuma. */
  readonly checklistDefaults?: ProfileChecklistDefaults | null;
}

/** Corpo da criação ou atualização do perfil. */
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
  /** Ausente/`null` preserva; `{}` limpa; objeto substitui (semântica do PUT). */
  readonly checklistDefaults?: ProfileChecklistDefaults | null;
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
