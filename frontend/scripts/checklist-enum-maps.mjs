/**
 * Mapas string legada -> número dos enumeradores do checklist (fonte única para o script do catálogo).
 *
 * Os números são congelados e devem coincidir com `backend/.../Domain/Enums/*.cs` e
 * `frontend/src/app/core/models/enums/*.ts` (protegido pelo spec `enum-parity.spec.ts`).
 */

/** Tipos de pergunta. */
export const QUESTION_TYPE_MAP = Object.freeze({
  single_choice: 0,
  multiple_choice: 1,
  restricted_text: 2,
  scale_matrix: 3,
});

/** Origens de pergunta ou grupo. */
export const ORIGIN_MAP = Object.freeze({ base: 0, custom: 1 });

/** Pares de papéis. */
export const ROLE_PAIR_MAP = Object.freeze({
  general: 0,
  giving_receiving: 1,
  dominant_submissive: 2,
  self_partner: 3,
});

/** Grupos de ordenação (`ChecklistOrderGroupType`); no catálogo, só como número. */
export const ORDER_GROUP_MAP = Object.freeze({ multiple_choice: 0, scale_choice: 1 });

/** Nomes de ícone aceitos no catálogo (`CHECKLIST_ICON_NAMES`, em `core/models/checklist-icon.model.ts`). */
export const ICON_NAMES = Object.freeze([
  'single-choice',
  'multiple-choice',
  'text',
  'scale',
  'give',
  'receive',
  'dominant',
  'submissive',
  'self',
  'partner',
  'standing-give',
  'standing-receive',
  'give-symbol',
  'shield',
  'care',
  'medical',
  'mind',
  'camera',
  'timer',
  'traffic-light',
  'stop',
  'agreement',
  'privacy',
  'identity',
  'link',
  'tools',
  'guiding-touch',
  'open-hands',
  'hand-clasp',
  'heart',
  'massage',
  'kiss',
  'feather',
  'talk',
  'fire',
  'bed',
  'star',
  'dragon',
  'magic',
  'leash',
  'collar-leash',
  'rope-tying',
  'bound-wrists',
  'bound-hands',
  'handcuffs',
  'key',
  'blindfold',
  'theater',
  'doctor',
  'school',
  'gavel',
  'kneeling',
  'kneeling-open',
  'collar-hands',
  'crown',
  'rules',
  'journal',
  'paw',
  'service',
  'droplet',
  'shower',
  'eye',
  'group',
  'crowd',
  'anonymous',
  'flogger',
  'whip',
  'paddle',
  'touch-spark',
  'fist',
  'lungs',
  'wind',
  'warning',
  'waves',
  'ice',
  'bolt',
  'heat',
  'shirt',
  'shoes',
  'gloves',
  'mask',
  'gem',
]);

/** Papéis de participante. */
export const PARTICIPANT_ROLE_MAP = Object.freeze({
  top: 0,
  bottom: 1,
  switch: 2,
  dominant: 3,
  submissive: 4,
  sadist: 5,
  masochist: 6,
  fetishist: 7,
  rigger: 8,
  bunny: 9,
  other: 10,
});

/** Níveis de escala. */
export const SCALE_LEVEL_MAP = Object.freeze({
  not_applicable: 0,
  hard_limit: 1,
  soft_limit: 2,
  curious: 3,
  enjoy: 4,
  favorite: 5,
});

/** Status de revisão. */
export const REVIEW_STATUS_MAP = Object.freeze({ prefilled: 0, reviewed: 1 });

/** Recusa de resposta (`ChecklistOptOutType`). */
export const OPT_OUT_MAP = Object.freeze({ not_applicable: 0, prefer_not_to_answer: 1 });

/**
 * Converte um valor (string legada ou número já mapeado) no número do fio.
 * Lança erro se estiver fora do mapa.
 * @param {Readonly<Record<string, number>>} map Mapa string -> número.
 * @param {unknown} value Valor lido do catálogo.
 * @param {string} label Rótulo para a mensagem de erro.
 * @returns {number} Número do fio.
 */
export function toWireNumber(map, value, label) {
  if (typeof value === 'number' && Object.values(map).includes(value)) return value;
  if (typeof value === 'string' && Object.hasOwn(map, value)) return map[value];
  throw new Error(`Unmapped enum value at ${label}: ${JSON.stringify(value)}`);
}
