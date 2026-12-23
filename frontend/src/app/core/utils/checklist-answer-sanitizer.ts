import {
  DEFAULT_OTHER_TEXT_MAX_LENGTH,
  ItemResponseValue,
  OTHER_OPTION_VALUE,
} from '../models/checklist-answer.model';
import { RawEnumValue } from '../models/checklist-catalog.raw.model';
import { parseOrigin, parseReviewStatus, parseScaleLevel } from '../models/enums';
import { ChecklistScaleLevelType } from '../models/enums/checklist-scale-level-type';
import { ItemDefinition } from '../models/checklist-schema.model';

/** Alias legado de `__other__` (D-17: os dois são equivalentes e o canônico é `__other__`). */
const OTHER_ALIAS = 'other';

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

  return cleaned;
}
