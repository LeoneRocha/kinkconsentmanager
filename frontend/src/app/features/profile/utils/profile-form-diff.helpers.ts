import {
  PROFILE_CUSTOM_LIMITS,
  ProfileExperienceLevelId,
  ProfileInterestCategoryKindId,
  ProfileLocationKindId,
  ProfilePainToleranceId,
  ProfileRelationshipTypeKindId,
  UserProfileDto,
} from '../../../core/models';

export interface ProfileComparableSnapshot {
  readonly displayName: string;
  readonly roles: readonly string[];
  readonly painTolerance: ProfilePainToleranceId;
  readonly theoreticalExperience: ProfileExperienceLevelId;
  readonly theoreticalExperienceYears: number | null;
  readonly practicalExperience: ProfileExperienceLevelId;
  readonly practicalExperienceYears: number | null;
  readonly relationshipTypes: readonly string[];
  readonly locations: readonly string[];
  readonly interestCategories: readonly string[];
  readonly includeProfileInShareByDefault: boolean;
}

export interface ProfileFormComparableInput {
  readonly displayName: string;
  readonly roles: readonly string[];
  readonly painTolerance: ProfilePainToleranceId;
  readonly theoreticalExperience: ProfileExperienceLevelId;
  readonly theoreticalExperienceYears: number | null;
  readonly practicalExperience: ProfileExperienceLevelId;
  readonly practicalExperienceYears: number | null;
  readonly relationshipKindsSelected: readonly ProfileRelationshipTypeKindId[];
  readonly relationshipCustomText: string;
  readonly relationshipCustomItems: readonly string[];
  readonly locationKindsSelected: readonly ProfileLocationKindId[];
  readonly locationCustomText: string;
  readonly locationCustomItems: readonly string[];
  readonly interestKindsSelected: readonly ProfileInterestCategoryKindId[];
  readonly interestCustomText: string;
  readonly interestCustomItems: readonly string[];
  readonly includeProfileInShareByDefault: boolean;
}

const DEFAULT_EMPTY_SNAPSHOT: ProfileComparableSnapshot = {
  displayName: '',
  roles: [],
  painTolerance: 'dont_know',
  theoreticalExperience: 'none',
  theoreticalExperienceYears: null,
  practicalExperience: 'none',
  practicalExperienceYears: null,
  relationshipTypes: [],
  locations: [],
  interestCategories: [],
  includeProfileInShareByDefault: false,
};

/**
 * Constrói um snapshot canônico do perfil salvo no cache/API para comparação com o formulário.
 */
export function buildProfileSnapshotFromDto(
  profile: UserProfileDto | null,
): ProfileComparableSnapshot {
  if (!profile) {
    return DEFAULT_EMPTY_SNAPSHOT;
  }

  return {
    displayName: profile.displayName.trim(),
    roles: normalizeSortedStrings(profile.roles),
    painTolerance: profile.painTolerance,
    theoreticalExperience: profile.theoreticalExperience,
    theoreticalExperienceYears: normalizeExperienceYears(
      profile.theoreticalExperience,
      profile.theoreticalExperienceYears,
    ),
    practicalExperience: profile.practicalExperience,
    practicalExperienceYears: normalizeExperienceYears(
      profile.practicalExperience,
      profile.practicalExperienceYears,
    ),
    relationshipTypes: canonicalizeDtoItems(profile.relationshipTypes),
    locations: canonicalizeDtoItems(profile.locations),
    interestCategories: canonicalizeDtoItems(profile.interestCategories),
    includeProfileInShareByDefault: Boolean(profile.includeProfileInShareByDefault),
  };
}

/**
 * Constrói um snapshot canônico a partir do estado atual do formulário de `/profile`.
 */
export function buildProfileSnapshotFromForm(
  input: ProfileFormComparableInput,
): ProfileComparableSnapshot {
  return {
    displayName: input.displayName.trim(),
    roles: normalizeSortedStrings(input.roles),
    painTolerance: input.painTolerance,
    theoreticalExperience: input.theoreticalExperience,
    theoreticalExperienceYears: normalizeExperienceYears(
      input.theoreticalExperience,
      input.theoreticalExperienceYears,
    ),
    practicalExperience: input.practicalExperience,
    practicalExperienceYears: normalizeExperienceYears(
      input.practicalExperience,
      input.practicalExperienceYears,
    ),
    relationshipTypes: canonicalizeFormItems(
      input.relationshipKindsSelected,
      input.relationshipCustomItems,
      input.relationshipCustomText,
    ),
    locations: canonicalizeFormItems(
      input.locationKindsSelected,
      input.locationCustomItems,
      input.locationCustomText,
    ),
    interestCategories: canonicalizeFormItems(
      input.interestKindsSelected,
      input.interestCustomItems,
      input.interestCustomText,
    ),
    includeProfileInShareByDefault: Boolean(input.includeProfileInShareByDefault),
  };
}

/**
 * Compara dois snapshots canônicos do perfil para determinar se houve alteração real.
 */
export function areProfileSnapshotsEqual(
  a: ProfileComparableSnapshot,
  b: ProfileComparableSnapshot,
): boolean {
  return (
    a.displayName === b.displayName &&
    a.painTolerance === b.painTolerance &&
    a.theoreticalExperience === b.theoreticalExperience &&
    a.theoreticalExperienceYears === b.theoreticalExperienceYears &&
    a.practicalExperience === b.practicalExperience &&
    a.practicalExperienceYears === b.practicalExperienceYears &&
    a.includeProfileInShareByDefault === b.includeProfileInShareByDefault &&
    areStringArraysEqual(a.roles, b.roles) &&
    areStringArraysEqual(a.relationshipTypes, b.relationshipTypes) &&
    areStringArraysEqual(a.locations, b.locations) &&
    areStringArraysEqual(a.interestCategories, b.interestCategories)
  );
}

function normalizeSortedStrings(values: readonly string[]): string[] {
  return Array.from(
    new Set(values.map((value) => value.trim()).filter((value) => value.length > 0)),
  ).sort((left, right) => left.localeCompare(right));
}

function normalizeExperienceYears(
  level: ProfileExperienceLevelId,
  years: number | null | undefined,
): number | null {
  if (level !== 'custom' || years === null || years === undefined || Number.isNaN(years)) {
    return null;
  }
  return Number(years);
}

function canonicalizeDtoItems<TKind extends string>(
  items: ReadonlyArray<{ readonly kind: TKind; readonly customText: string | null }>,
): string[] {
  const tokens: string[] = [];
  for (const item of items) {
    if (item.kind === 'custom') {
      const trimmed = item.customText?.trim() ?? '';
      if (trimmed.length > 0) {
        tokens.push(`custom:${trimmed}`);
      }
    } else {
      tokens.push(item.kind);
    }
  }
  return Array.from(new Set(tokens)).sort((left, right) => left.localeCompare(right));
}

function canonicalizeFormItems<TKind extends string>(
  kinds: readonly TKind[],
  customItems: readonly string[],
  draftText: string,
): string[] {
  const tokens: string[] = [];
  for (const kind of kinds) {
    if (kind === 'custom') {
      for (const item of customItems) {
        const trimmed = item.trim();
        if (trimmed.length > 0) {
          tokens.push(`custom:${trimmed}`);
        }
      }
      const pendingDraft = draftText.trim().slice(0, PROFILE_CUSTOM_LIMITS.maxTextLength);
      if (pendingDraft.length > 0) {
        tokens.push(`custom:${pendingDraft}`);
      }
    } else {
      tokens.push(kind);
    }
  }
  return Array.from(new Set(tokens)).sort((left, right) => left.localeCompare(right));
}

function areStringArraysEqual(left: readonly string[], right: readonly string[]): boolean {
  if (left.length !== right.length) {
    return false;
  }
  return left.every((item, index) => item === right[index]);
}
