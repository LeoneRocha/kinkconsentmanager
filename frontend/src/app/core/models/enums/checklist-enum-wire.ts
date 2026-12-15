import { ChecklistItemOrigin } from './checklist-item-origin';
import { ChecklistParticipantRole } from './checklist-participant-role';
import { ChecklistQuestionType } from './checklist-question-type';
import { ChecklistReviewStatus } from './checklist-review-status';
import { ChecklistRolePair } from './checklist-role-pair';
import { ChecklistScaleLevel } from './checklist-scale-level';

/**
 * Mapas e leitores de fio (wire) dos enumeradores do checklist. O fio aceita a string legada (v1/v2/catálogo 2.0)
 * e o número congelado (v3/catálogo 3.0). Valor ausente, fora do mapa ou de tipo inesperado vira `null`.
 * O 0 é um valor válido: nunca usar checagem falsy sobre estes enums.
 */

/** Mapa string legada -> valor, usado pelos `parse*`. */
type LegacyMap<T extends number> = Readonly<Record<string, T>>;

/** Mapa valor -> string legada, usado pelos `*ToLegacyKey`. */
type LegacyKeys<T extends number> = Readonly<Record<T, string>>;

const QUESTION_TYPE_BY_LEGACY: LegacyMap<ChecklistQuestionType> = {
  single_choice: ChecklistQuestionType.SingleChoice,
  multiple_choice: ChecklistQuestionType.MultipleChoice,
  restricted_text: ChecklistQuestionType.RestrictedText,
  scale_matrix: ChecklistQuestionType.ScaleMatrix,
};

const ORIGIN_BY_LEGACY: LegacyMap<ChecklistItemOrigin> = {
  base: ChecklistItemOrigin.Base,
  custom: ChecklistItemOrigin.Custom,
};

const ROLE_PAIR_BY_LEGACY: LegacyMap<ChecklistRolePair> = {
  general: ChecklistRolePair.General,
  giving_receiving: ChecklistRolePair.GivingReceiving,
  dominant_submissive: ChecklistRolePair.DominantSubmissive,
  self_partner: ChecklistRolePair.SelfPartner,
};

const PARTICIPANT_ROLE_BY_LEGACY: LegacyMap<ChecklistParticipantRole> = {
  top: ChecklistParticipantRole.Top,
  bottom: ChecklistParticipantRole.Bottom,
  switch: ChecklistParticipantRole.Switch,
  dominant: ChecklistParticipantRole.Dominant,
  submissive: ChecklistParticipantRole.Submissive,
  sadist: ChecklistParticipantRole.Sadist,
  masochist: ChecklistParticipantRole.Masochist,
  fetishist: ChecklistParticipantRole.Fetishist,
  rigger: ChecklistParticipantRole.Rigger,
  bunny: ChecklistParticipantRole.Bunny,
  other: ChecklistParticipantRole.Other,
};

const SCALE_LEVEL_BY_LEGACY: LegacyMap<ChecklistScaleLevel> = {
  not_applicable: ChecklistScaleLevel.NotApplicable,
  hard_limit: ChecklistScaleLevel.HardLimit,
  soft_limit: ChecklistScaleLevel.SoftLimit,
  curious: ChecklistScaleLevel.Curious,
  enjoy: ChecklistScaleLevel.Enjoy,
  favorite: ChecklistScaleLevel.Favorite,
};

const REVIEW_STATUS_BY_LEGACY: LegacyMap<ChecklistReviewStatus> = {
  prefilled: ChecklistReviewStatus.Prefilled,
  reviewed: ChecklistReviewStatus.Reviewed,
};

/** Inverte um mapa string legada -> valor. */
function invert<T extends number>(map: LegacyMap<T>): LegacyKeys<T> {
  const result = {} as Record<number, string>;
  for (const [legacy, value] of Object.entries(map)) {
    result[value] = legacy;
  }
  return result as LegacyKeys<T>;
}

const QUESTION_TYPE_KEYS = invert(QUESTION_TYPE_BY_LEGACY);
const ORIGIN_KEYS = invert(ORIGIN_BY_LEGACY);
const ROLE_PAIR_KEYS = invert(ROLE_PAIR_BY_LEGACY);
const PARTICIPANT_ROLE_KEYS = invert(PARTICIPANT_ROLE_BY_LEGACY);
const SCALE_LEVEL_KEYS = invert(SCALE_LEVEL_BY_LEGACY);
const REVIEW_STATUS_KEYS = invert(REVIEW_STATUS_BY_LEGACY);

/**
 * Leitor tolerante: string legada (comparação exata) ou número inteiro presente no mapa.
 * Qualquer outro tipo (`null`, `undefined`, booleano, objeto, array) ou valor fora do mapa devolve `null`.
 */
function parseWire<T extends number>(
  raw: unknown,
  byLegacy: LegacyMap<T>,
  keys: LegacyKeys<T>,
): T | null {
  if (typeof raw === 'string') {
    return Object.hasOwn(byLegacy, raw) ? byLegacy[raw] : null;
  }
  if (typeof raw === 'number' && Number.isInteger(raw) && Object.hasOwn(keys, raw)) {
    return raw as T;
  }
  return null;
}

/** Lê o tipo de pergunta (string legada ou número); não mapeado devolve `null`. */
export function parseQuestionType(raw: unknown): ChecklistQuestionType | null {
  return parseWire(raw, QUESTION_TYPE_BY_LEGACY, QUESTION_TYPE_KEYS);
}

/** Lê a origem (string legada ou número); não mapeado devolve `null`. */
export function parseOrigin(raw: unknown): ChecklistItemOrigin | null {
  return parseWire(raw, ORIGIN_BY_LEGACY, ORIGIN_KEYS);
}

/** Lê o par de papéis (string legada ou número); não mapeado devolve `null`. */
export function parseRolePair(raw: unknown): ChecklistRolePair | null {
  return parseWire(raw, ROLE_PAIR_BY_LEGACY, ROLE_PAIR_KEYS);
}

/** Lê o papel de participante (string legada ou número); não mapeado devolve `null`. */
export function parseParticipantRole(raw: unknown): ChecklistParticipantRole | null {
  return parseWire(raw, PARTICIPANT_ROLE_BY_LEGACY, PARTICIPANT_ROLE_KEYS);
}

/** Lê o nível de escala (string legada ou número); não mapeado devolve `null`. */
export function parseScaleLevel(raw: unknown): ChecklistScaleLevel | null {
  return parseWire(raw, SCALE_LEVEL_BY_LEGACY, SCALE_LEVEL_KEYS);
}

/** Lê o status de revisão (string legada ou número); não mapeado devolve `null`. */
export function parseReviewStatus(raw: unknown): ChecklistReviewStatus | null {
  return parseWire(raw, REVIEW_STATUS_BY_LEGACY, REVIEW_STATUS_KEYS);
}

/** Devolve a string legada do tipo de pergunta. */
export function questionTypeToLegacyKey(value: ChecklistQuestionType): string {
  return QUESTION_TYPE_KEYS[value];
}

/** Devolve a string legada da origem. */
export function originToLegacyKey(value: ChecklistItemOrigin): string {
  return ORIGIN_KEYS[value];
}

/** Devolve a string legada do par de papéis (chave i18n `roles.<par>`). */
export function rolePairToLegacyKey(value: ChecklistRolePair): string {
  return ROLE_PAIR_KEYS[value];
}

/** Devolve a string legada do papel de participante (chave i18n `participantRoles.<papel>`). */
export function participantRoleToLegacyKey(value: ChecklistParticipantRole): string {
  return PARTICIPANT_ROLE_KEYS[value];
}

/** Devolve a string legada do nível de escala (view v2 e chave i18n `scales.<id>`). */
export function scaleLevelToLegacyKey(value: ChecklistScaleLevel): string {
  return SCALE_LEVEL_KEYS[value];
}

/** Devolve a string legada do status de revisão. */
export function reviewStatusToLegacyKey(value: ChecklistReviewStatus): string {
  return REVIEW_STATUS_KEYS[value];
}
