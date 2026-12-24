import { ChecklistItemOriginType } from './checklist-item-origin-type';
import { ChecklistOptOutType } from './checklist-opt-out-type';
import { ChecklistParticipantRoleType } from './checklist-participant-role-type';
import { ChecklistQuestionType } from './checklist-question-type';
import { ChecklistReviewStatusType } from './checklist-review-status-type';
import { ChecklistRolePairType } from './checklist-role-pair-type';
import { ChecklistScaleLevelType } from './checklist-scale-level-type';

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

const ORIGIN_BY_LEGACY: LegacyMap<ChecklistItemOriginType> = {
  base: ChecklistItemOriginType.Base,
  custom: ChecklistItemOriginType.Custom,
};

const ROLE_PAIR_BY_LEGACY: LegacyMap<ChecklistRolePairType> = {
  general: ChecklistRolePairType.General,
  giving_receiving: ChecklistRolePairType.GivingReceiving,
  dominant_submissive: ChecklistRolePairType.DominantSubmissive,
  self_partner: ChecklistRolePairType.SelfPartner,
};

const PARTICIPANT_ROLE_BY_LEGACY: LegacyMap<ChecklistParticipantRoleType> = {
  top: ChecklistParticipantRoleType.Top,
  bottom: ChecklistParticipantRoleType.Bottom,
  switch: ChecklistParticipantRoleType.Switch,
  dominant: ChecklistParticipantRoleType.Dominant,
  submissive: ChecklistParticipantRoleType.Submissive,
  sadist: ChecklistParticipantRoleType.Sadist,
  masochist: ChecklistParticipantRoleType.Masochist,
  fetishist: ChecklistParticipantRoleType.Fetishist,
  rigger: ChecklistParticipantRoleType.Rigger,
  bunny: ChecklistParticipantRoleType.Bunny,
  other: ChecklistParticipantRoleType.Other,
};

const SCALE_LEVEL_BY_LEGACY: LegacyMap<ChecklistScaleLevelType> = {
  not_applicable: ChecklistScaleLevelType.NotApplicable,
  hard_limit: ChecklistScaleLevelType.HardLimit,
  soft_limit: ChecklistScaleLevelType.SoftLimit,
  curious: ChecklistScaleLevelType.Curious,
  enjoy: ChecklistScaleLevelType.Enjoy,
  favorite: ChecklistScaleLevelType.Favorite,
};

const REVIEW_STATUS_BY_LEGACY: LegacyMap<ChecklistReviewStatusType> = {
  prefilled: ChecklistReviewStatusType.Prefilled,
  reviewed: ChecklistReviewStatusType.Reviewed,
};

const OPT_OUT_BY_LEGACY: LegacyMap<ChecklistOptOutType> = {
  not_applicable: ChecklistOptOutType.NotApplicable,
  prefer_not_to_answer: ChecklistOptOutType.PreferNotToAnswer,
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
const OPT_OUT_KEYS = invert(OPT_OUT_BY_LEGACY);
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
export function parseOrigin(raw: unknown): ChecklistItemOriginType | null {
  return parseWire(raw, ORIGIN_BY_LEGACY, ORIGIN_KEYS);
}

/** Lê o par de papéis (string legada ou número); não mapeado devolve `null`. */
export function parseRolePair(raw: unknown): ChecklistRolePairType | null {
  return parseWire(raw, ROLE_PAIR_BY_LEGACY, ROLE_PAIR_KEYS);
}

/** Lê o papel de participante (string legada ou número); não mapeado devolve `null`. */
export function parseParticipantRole(raw: unknown): ChecklistParticipantRoleType | null {
  return parseWire(raw, PARTICIPANT_ROLE_BY_LEGACY, PARTICIPANT_ROLE_KEYS);
}

/** Lê o nível de escala (string legada ou número); não mapeado devolve `null`. */
export function parseScaleLevel(raw: unknown): ChecklistScaleLevelType | null {
  return parseWire(raw, SCALE_LEVEL_BY_LEGACY, SCALE_LEVEL_KEYS);
}

/** Lê o status de revisão (string legada ou número); não mapeado devolve `null`. */
export function parseReviewStatus(raw: unknown): ChecklistReviewStatusType | null {
  return parseWire(raw, REVIEW_STATUS_BY_LEGACY, REVIEW_STATUS_KEYS);
}

/** Lê a recusa de resposta (string legada ou número); 0 é válido e fora do mapa vira `null`. */
export function parseOptOut(raw: unknown): ChecklistOptOutType | null {
  return parseWire(raw, OPT_OUT_BY_LEGACY, OPT_OUT_KEYS);
}

/** Devolve a string legada do tipo de pergunta. */
export function questionTypeToLegacyKey(value: ChecklistQuestionType): string {
  return QUESTION_TYPE_KEYS[value];
}

/** Devolve a string legada da origem. */
export function originToLegacyKey(value: ChecklistItemOriginType): string {
  return ORIGIN_KEYS[value];
}

/** Devolve a string legada do par de papéis (chave i18n `roles.<par>`). */
export function rolePairToLegacyKey(value: ChecklistRolePairType): string {
  return ROLE_PAIR_KEYS[value];
}

/** Devolve a string legada do papel de participante (chave i18n `participantRoles.<papel>`). */
export function participantRoleToLegacyKey(value: ChecklistParticipantRoleType): string {
  return PARTICIPANT_ROLE_KEYS[value];
}

/** Devolve a string legada do nível de escala (view v2 e chave i18n `scales.<id>`). */
export function scaleLevelToLegacyKey(value: ChecklistScaleLevelType): string {
  return SCALE_LEVEL_KEYS[value];
}

/** Devolve a string legada do status de revisão. */
export function reviewStatusToLegacyKey(value: ChecklistReviewStatusType): string {
  return REVIEW_STATUS_KEYS[value];
}

/** String legada da recusa de resposta. */
export function optOutToLegacyKey(value: ChecklistOptOutType): string {
  return OPT_OUT_KEYS[value];
}
