import {
  PROFILE_CUSTOM_LIMITS,
  ProfileChecklistDefaults,
  ProfileExperienceLevelId,
  ProfileInterestCategoryKindId,
  ProfileLocationKindId,
  ProfilePainToleranceId,
  ProfileRelationshipTypeKindId,
  UserProfileDto,
} from '../../../core/models';
import { canonicalizeChecklistDefaults } from './profile-checklist-defaults.helpers';

/** Forma canônica do perfil, usada para comparar o salvo com o formulário. */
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
  /** Forma canônica das respostas padrão do checklist (nunca persistida; só comparação em memória). */
  readonly checklistDefaults: string;
}

/** Estado bruto do formulário de `/profile` necessário para montar o snapshot comparável. */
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
  readonly checklistDefaults?: ProfileChecklistDefaults | null;
}

/** Snapshot usado quando ainda não existe perfil salvo. */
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
  checklistDefaults: canonicalizeChecklistDefaults(null),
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
    checklistDefaults: canonicalizeChecklistDefaults(profile.checklistDefaults),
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
    checklistDefaults: canonicalizeChecklistDefaults(input.checklistDefaults),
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
    a.checklistDefaults === b.checklistDefaults &&
    areStringArraysEqual(a.roles, b.roles) &&
    areStringArraysEqual(a.relationshipTypes, b.relationshipTypes) &&
    areStringArraysEqual(a.locations, b.locations) &&
    areStringArraysEqual(a.interestCategories, b.interestCategories)
  );
}

/** Remove espaços, descarta vazios e duplicados e ordena os textos. */
function normalizeSortedStrings(values: readonly string[]): string[] {
  return Array.from(
    new Set(values.map((value) => value.trim()).filter((value) => value.length > 0)),
  ).sort((left, right) => left.localeCompare(right));
}

/** Mantém os anos apenas para o nível `custom`; nos demais níveis (ou valor inválido) retorna `null`. */
function normalizeExperienceYears(
  level: ProfileExperienceLevelId,
  years: number | null | undefined,
): number | null {
  if (level !== 'custom' || years === null || years === undefined || Number.isNaN(years)) {
    return null;
  }
  return Number(years);
}

/** Converte os itens do perfil salvo em tokens ordenados e sem duplicados (`kind` ou `custom:<texto>`). */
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

/** Converte as seleções do formulário em tokens canônicos, incluindo itens personalizados e o rascunho de texto pendente. */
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

/** Compara dois arrays de textos posição a posição. */
function areStringArraysEqual(left: readonly string[], right: readonly string[]): boolean {
  if (left.length !== right.length) {
    return false;
  }
  return left.every((item, index) => item === right[index]);
}
