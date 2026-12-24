import {
  DEFAULT_OTHER_TEXT_MAX_LENGTH,
  ItemResponseValue,
  OTHER_OPTION_VALUE,
} from '../models/checklist-answer.model';
import { RawEnumValue } from '../models/checklist-catalog.raw.model';
import {
  ChecklistOptOutType,
  ChecklistQuestionType,
  parseOptOut,
  parseOrigin,
  parseReviewStatus,
  parseScaleLevel,
} from '../models/enums';
import { ChecklistScaleLevelType } from '../models/enums/checklist-scale-level-type';
import { ItemDefinition } from '../models/checklist-schema.model';

/** Alias legado de `__other__` (D-17: os dois são equivalentes e o canônico é `__other__`). */
const OTHER_ALIAS = 'other';

/**
 * Destino de cada valor antigo da escala em uma pergunta que passou a escolha única: o ID da opção ou, em
 * "Não se aplica", a recusa. Valor ausente do mapa descarta a resposta.
 */
export type LegacyScaleChoiceTargets = Readonly<
  Partial<Record<ChecklistScaleLevelType, string | ChecklistOptOutType>>
>;

/**
 * Monta o mapa conservador de uma pergunta a partir do destino de cada escala antiga (Limite Rígido, Limite Flexível e
 * Curiosidade). "Não se aplica" vira a recusa de mesmo nome; "Gosto" e "Favorito" são descartados. Nenhum destino é
 * afirmativo.
 */
function conservativeTargets(
  hardLimit: string,
  softLimit: string,
  curious: string,
): LegacyScaleChoiceTargets {
  return {
    [ChecklistScaleLevelType.NotApplicable]: ChecklistOptOutType.NotApplicable,
    [ChecklistScaleLevelType.HardLimit]: hardLimit,
    [ChecklistScaleLevelType.SoftLimit]: softLimit,
    [ChecklistScaleLevelType.Curious]: curious,
  };
}

/** Perguntas de atração e fantasia: os dois limites viram "Não me atrai"; Curiosidade vira "Tenho curiosidade". */
function attractionTargets(prefix: string): LegacyScaleChoiceTargets {
  return conservativeTargets(`${prefix}_no_appeal`, `${prefix}_no_appeal`, `${prefix}_curious`);
}

/**
 * Lista única e explícita das perguntas que eram de escala e passaram a escolha única, com o mapa de conversão de cada
 * uma. Nenhuma outra pergunta é convertida. Para trocar as opções de uma pergunta, troque o mapa dela aqui.
 */
export const LEGACY_SCALE_CHOICE_MAP: ReadonlyMap<string, LegacyScaleChoiceTargets> = new Map([
  [
    'item_photos_videos',
    conservativeTargets('opt_pv_no', 'opt_pv_maybe_talk', 'opt_pv_maybe_talk'),
  ],
  [
    'item_visible_marks',
    conservativeTargets('opt_vm_none', 'opt_vm_maybe_talk', 'opt_vm_maybe_talk'),
  ],
  [
    'item_real_names',
    conservativeTargets('opt_rn_nickname_only', 'opt_rn_maybe_talk', 'opt_rn_maybe_talk'),
  ],
  ['item_attraction_older_partners', attractionTargets('opt_aop')],
  ['item_attraction_amputees', attractionTargets('opt_aam')],
  ['item_fantasy_creatures', attractionTargets('opt_fcr')],
  ['item_fantasy_transformation', attractionTargets('opt_ftr')],
  ['item_fantasy_futanari', attractionTargets('opt_ffu')],
  ['item_fantasy_vore', attractionTargets('opt_fvo')],
]);

/** Versão mutável de `ItemResponseValue`, usada para montar a resposta limpa. */
type MutableResponse = { -readonly [K in keyof ItemResponseValue]: ItemResponseValue[K] };

/** Indica se o valor é um objeto literal (não nulo e não array). */
export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** Devolve o valor bruto (string não vazia ou número) de um enumerador que não pertence ao mapa; senão, `null`. */
function rawEnumValue(value: unknown): RawEnumValue | null {
  if (typeof value === 'string' && value.length > 0) {
    return value;
  }
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/** Devolve a string quando não é vazia; caso contrário, `null`. */
function nonEmptyString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

/** `other` vira `__other__`; demais valores passam sem alteração. */
export function canonicalOption(option: string): string {
  return option === OTHER_ALIAS ? OTHER_OPTION_VALUE : option;
}

/** Opção sem UID próprio (`__other__`) fica `null` no estado interno; `''` e não strings também. */
function normalizeUid(uid: unknown): string | null {
  const value = nonEmptyString(uid);
  return value === null || canonicalOption(value) === OTHER_OPTION_VALUE ? null : value;
}

/** Limpa as opções múltiplas: remove vazias e duplicadas, normaliza `other` e mantém os UIDs alinhados por índice. */
function sanitizeSelectedOptions(
  rawOptions: unknown,
  rawUids: unknown,
): Pick<MutableResponse, 'selectedOptions' | 'selectedOptionUids'> {
  if (!Array.isArray(rawOptions)) {
    return {};
  }
  const options: string[] = [];
  const uids: (string | null)[] = [];
  const hasUids = Array.isArray(rawUids);
  rawOptions.forEach((rawOption: unknown, index) => {
    const option = nonEmptyString(rawOption);
    if (option === null) {
      return;
    }
    const canonical = canonicalOption(option);
    if (options.includes(canonical)) {
      return;
    }
    options.push(canonical);
    uids.push(hasUids ? normalizeUid((rawUids as unknown[])[index]) : null);
  });
  if (options.length === 0) {
    return {};
  }
  return hasUids
    ? { selectedOptions: options, selectedOptionUids: uids }
    : { selectedOptions: options };
}

/**
 * Lê uma escala (string legada ou número). Valor mapeado vira o enum (0 incluído) quando válido para o catálogo;
 * valor fora do mapa fica em `raw*`, preservado e sem uso na interface.
 */
function assignScale(
  target: MutableResponse,
  field: 'primaryScale' | 'secondaryScale',
  value: unknown,
  previousRaw: unknown,
  isValidScale: (value: ChecklistScaleLevelType) => boolean,
): void {
  const parsed = parseScaleLevel(value);
  if (parsed !== null) {
    if (isValidScale(parsed)) {
      target[field] = parsed;
    }
    return;
  }
  // Sem valor novo, o bruto já preservado numa leitura anterior é mantido.
  const raw = rawEnumValue(value ?? previousRaw);
  if (raw !== null) {
    if (field === 'primaryScale') {
      target.rawPrimaryScale = raw;
    } else {
      target.rawSecondaryScale = raw;
    }
  }
}

/**
 * Encurta o `otherText` de uma resposta carregada ao `maxLength` da pergunta (padrão 120), o limite cobrado pela API,
 * sem partir um par substituto (emoji). Sem item conhecido vale o padrão.
 */
export function clampOtherText(
  response: ItemResponseValue,
  item: Pick<ItemDefinition, 'maxLength'> | null,
): ItemResponseValue {
  const limit = item?.maxLength ?? DEFAULT_OTHER_TEXT_MAX_LENGTH;
  const text = response.otherText;
  if (text === undefined || text.length <= limit) {
    return response;
  }
  return { ...response, otherText: text.slice(0, limit).replace(/[\uD800-\uDBFF]$/, '') };
}

/**
 * Converte, ao carregar, a resposta em escala de uma pergunta que virou escolha única (só os IDs de
 * `LEGACY_SCALE_CHOICE_MAP`, e só quando o catálogo já a declara como escolha única). Uma opção ou recusa já
 * escolhida prevalece; as escalas são sempre removidas. Sem equivalente, a pergunta fica sem resposta.
 */
export function convertLegacyScaleAnswer(
  response: ItemResponseValue,
  item: Pick<ItemDefinition, 'id' | 'type' | 'options'> | null,
): ItemResponseValue {
  const targets = item ? LEGACY_SCALE_CHOICE_MAP.get(item.id) : undefined;
  if (!targets || item?.type !== ChecklistQuestionType.SingleChoice) {
    return response;
  }
  const converted: MutableResponse = { ...response };
  delete converted.primaryScale;
  delete converted.secondaryScale;
  delete converted.rawPrimaryScale;
  delete converted.rawSecondaryScale;

  if (converted.selectedOption !== undefined || converted.optOut !== undefined) {
    return converted;
  }
  const scale = response.primaryScale;
  // 0 é escala válida: a checagem é por ausência, nunca por valor falsy.
  const target = scale === undefined ? undefined : targets[scale];
  // A recusa vale 0: o destino é distinguido pelo tipo.
  if (typeof target === 'number') {
    converted.optOut = target;
    return converted;
  }
  const option = item.options?.find((candidate) => candidate.id === target);
  if (option) {
    converted.selectedOption = option.id;
    converted.selectedOptionUid = option.optionUid;
  }
  return converted;
}

/**
 * Converte, ao carregar, a resposta de escolha única de uma pergunta que passou a múltipla escolha: a opção salva vira
 * uma lista de um item. Se já houver lista, ela prevalece. As demais respostas passam sem alteração.
 */
export function convertSingleChoiceAnswer(
  response: ItemResponseValue,
  item: Pick<ItemDefinition, 'type'> | null,
): ItemResponseValue {
  if (
    item?.type !== ChecklistQuestionType.MultipleChoice ||
    response.selectedOption === undefined
  ) {
    return response;
  }
  const { selectedOption, selectedOptionUid, ...rest } = response;
  if (rest.selectedOptions !== undefined) {
    return rest;
  }
  return {
    ...rest,
    selectedOptions: [selectedOption],
    ...(selectedOptionUid === undefined ? {} : { selectedOptionUids: [selectedOptionUid] }),
  };
}

/** A recusa é exclusiva: opções e textos saem da resposta (minimização de dados). */
function dropOptOutContent(target: MutableResponse): void {
  delete target.selectedOption;
  delete target.selectedOptionUid;
  delete target.selectedOptions;
  delete target.selectedOptionUids;
  delete target.otherText;
  delete target.customText;
}

/**
 * Lê a recusa (0 é válido). Valor mapeado descarta opções e textos; valor fora do mapa fica em `rawOptOut`,
 * preservado e sem uso na interface.
 */
function assignOptOut(target: MutableResponse, raw: Record<string, unknown>): void {
  const optOut = parseOptOut(raw['optOut']);
  if (optOut !== null) {
    target.optOut = optOut;
    dropOptOutContent(target);
    return;
  }
  const rawOptOut = rawEnumValue(raw['optOut'] ?? raw['rawOptOut']);
  if (rawOptOut !== null) {
    target.rawOptOut = rawOptOut;
  }
}

/**
 * Normaliza os campos de chave, opção e metadados de uma resposta bruta.
 * As escalas só são validadas quando `isValidScale` é informado. Descarta `''`, normaliza `other` para `__other__`
 * e mantém `selectedOptionUids` alinhado por índice a `selectedOptions`. Devolve `{}` se nada sobreviver.
 */
export function sanitizeResponseFields(
  raw: Record<string, unknown>,
  isValidScale: (value: ChecklistScaleLevelType) => boolean = () => true,
): ItemResponseValue {
  const cleaned: MutableResponse = {};

  assignScale(cleaned, 'primaryScale', raw['primaryScale'], raw['rawPrimaryScale'], isValidScale);
  assignScale(
    cleaned,
    'secondaryScale',
    raw['secondaryScale'],
    raw['rawSecondaryScale'],
    isValidScale,
  );

  const questionUid = nonEmptyString(raw['questionUid']);
  if (questionUid !== null) {
    cleaned.questionUid = questionUid;
  }
  const legacyId = nonEmptyString(raw['legacyId']);
  if (legacyId !== null) {
    cleaned.legacyId = legacyId;
  }

  const selectedOption = nonEmptyString(raw['selectedOption']);
  if (selectedOption !== null) {
    cleaned.selectedOption = canonicalOption(selectedOption);
    const optionUid = normalizeUid(raw['selectedOptionUid']);
    if (optionUid !== null && cleaned.selectedOption !== OTHER_OPTION_VALUE) {
      cleaned.selectedOptionUid = optionUid;
    }
  }

  Object.assign(
    cleaned,
    sanitizeSelectedOptions(raw['selectedOptions'], raw['selectedOptionUids']),
  );

  const otherText = nonEmptyString(raw['otherText']);
  if (otherText !== null) {
    cleaned.otherText = otherText;
  }
  const customText = nonEmptyString(raw['customText']);
  if (customText !== null) {
    cleaned.customText = customText;
  }

  const origin = parseOrigin(raw['origin']);
  const rawOrigin = origin === null ? rawEnumValue(raw['origin'] ?? raw['rawOrigin']) : null;
  if (origin !== null) {
    cleaned.origin = origin;
  } else if (rawOrigin !== null) {
    cleaned.rawOrigin = rawOrigin;
  }
  const reviewStatus = parseReviewStatus(raw['reviewStatus']);
  const rawReviewStatus =
    reviewStatus === null ? rawEnumValue(raw['reviewStatus'] ?? raw['rawReviewStatus']) : null;
  if (reviewStatus !== null) {
    cleaned.reviewStatus = reviewStatus;
  } else if (rawReviewStatus !== null) {
    cleaned.rawReviewStatus = rawReviewStatus;
  }

  assignOptOut(cleaned, raw);

  return cleaned;
}
