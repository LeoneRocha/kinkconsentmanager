import {
  ItemDefinition,
  ItemResponseValue,
  OTHER_OPTION_VALUE,
  DEFAULT_OTHER_TEXT_MAX_LENGTH,
  ProfileChecklistDefault,
  ProfileChecklistDefaults,
} from '../../../core/models';
import { ChecklistQuestionType } from '../../../core/models/enums';

/** Subconjunto do `AnswerKeyResolver` usado nas conversões (facilita testar sem o catálogo real). */
export interface ChecklistDefaultsKeyResolver {
  itemByKey(key: string): ItemDefinition | null;
  optionUid(questionUid: string, idOrUid: string): string | null;
  optionLegacyId(questionUid: string, uidOrId: string): string | null;
}

/** Resultado da conversão estado interno -> payload. */
export interface ChecklistDefaultsDraft {
  readonly defaults: ProfileChecklistDefaults;
  /** `true` quando "Outro" foi marcado sem texto; o payload omite essa opção e o salvar deve ser barrado. */
  readonly hasIncompleteOther: boolean;
}

/** Tamanho máximo padrão de uma resposta de texto restrito. */
const DEFAULT_TEXT_MAX_LENGTH = 300;

/** Remove espaços nas extremidades e limita o texto ao tamanho máximo. */
function clampText(value: string | null | undefined, maxLength: number): string {
  return (value ?? '').trim().slice(0, maxLength);
}

/**
 * Converte as respostas padrão do perfil (UIDs) para o estado interno do `DynamicQuestionItemComponent`
 * (chaveado pelo ID legado da pergunta e da opção). Perguntas fora do catálogo ou não elegíveis são ignoradas.
 */
export function defaultsToAnswers(
  defaults: ProfileChecklistDefaults | null | undefined,
  resolver: ChecklistDefaultsKeyResolver,
): Record<string, ItemResponseValue> {
  const answers: Record<string, ItemResponseValue> = {};
  for (const [key, value] of Object.entries(defaults ?? {})) {
    const item = resolver.itemByKey(key);
    if (!item?.profileEligible || !value) {
      continue;
    }
    const answer = toAnswer(item, value, resolver);
    if (answer) {
      answers[item.id] = answer;
    }
  }
  return answers;
}

/** Converte uma resposta padrão salva (UIDs) na resposta interna do item, ou `null` se inválida. */
function toAnswer(
  item: ItemDefinition,
  value: ProfileChecklistDefault,
  resolver: ChecklistDefaultsKeyResolver,
): ItemResponseValue | null {
  switch (item.type) {
    case ChecklistQuestionType.SingleChoice:
      return toSingleChoiceAnswer(item, value, resolver);
    case ChecklistQuestionType.MultipleChoice:
      return toMultipleChoiceAnswer(item, value, resolver);
    case ChecklistQuestionType.RestrictedText: {
      const text = value.customText ?? '';
      return text.length > 0 ? { customText: text } : null;
    }
    default:
      return null;
  }
}

/** Converte o UID salvo no ID interno da opção; "Outro" só vale quando a pergunta o permite. */
function toOptionId(
  item: ItemDefinition,
  uid: string,
  resolver: ChecklistDefaultsKeyResolver,
): string | null {
  if (uid !== OTHER_OPTION_VALUE) {
    return resolver.optionLegacyId(item.questionUid, uid);
  }
  return item.allowOtherOption ? OTHER_OPTION_VALUE : null;
}

/** Converte uma escolha única salva. */
function toSingleChoiceAnswer(
  item: ItemDefinition,
  value: ProfileChecklistDefault,
  resolver: ChecklistDefaultsKeyResolver,
): ItemResponseValue | null {
  const uid = value.selectedOptionUid;
  if (!uid) {
    return null;
  }
  const selected = toOptionId(item, uid, resolver);
  if (!selected) {
    return null;
  }
  return selected === OTHER_OPTION_VALUE
    ? { selectedOption: selected, otherText: value.otherText ?? '' }
    : { selectedOption: selected };
}

/** Converte uma escolha múltipla salva, mantendo a ordem e descartando UIDs desconhecidos. */
function toMultipleChoiceAnswer(
  item: ItemDefinition,
  value: ProfileChecklistDefault,
  resolver: ChecklistDefaultsKeyResolver,
): ItemResponseValue | null {
  // Padrão salvo quando a pergunta ainda era de escolha única: vale como lista de um item.
  const single = value.selectedOptionUid ? [value.selectedOptionUid] : [];
  const selected = (value.selectedOptionUids ?? single)
    .map((uid) => toOptionId(item, uid, resolver))
    .filter((id): id is string => !!id);
  if (selected.length === 0) {
    return null;
  }
  return selected.includes(OTHER_OPTION_VALUE)
    ? { selectedOptions: selected, otherText: value.otherText ?? '' }
    : { selectedOptions: selected };
}

/**
 * Converte o estado interno (ID legado) para o payload do PUT (UIDs de opção ou `__other__`).
 * Só entram respostas completas; "Outro" sem texto é omitido e sinalizado em `hasIncompleteOther`.
 */
export function answersToDefaults(
  answers: Readonly<Record<string, ItemResponseValue>>,
  eligibleItems: readonly ItemDefinition[],
  resolver: ChecklistDefaultsKeyResolver,
): ChecklistDefaultsDraft {
  const defaults: Record<string, ProfileChecklistDefault> = {};
  let hasIncompleteOther = false;

  for (const item of eligibleItems) {
    const answer = answers[item.id];
    if (!answer) {
      continue;
    }
    const built = toDefault(item, answer, resolver);
    hasIncompleteOther ||= built.incompleteOther;
    if (built.value) {
      defaults[item.questionUid] = built.value;
    }
  }
  return { defaults, hasIncompleteOther };
}

/** Resultado parcial da conversão de uma resposta: o valor (ou `null`) e se há "outro" sem texto. */
interface BuiltDefault {
  readonly value: ProfileChecklistDefault | null;
  readonly incompleteOther: boolean;
}

/** Resultado sem valor e sem pendência de "outro". */
const EMPTY_BUILT: BuiltDefault = { value: null, incompleteOther: false };

/** Despacha a conversão da resposta interna conforme o tipo da pergunta. */
function toDefault(
  item: ItemDefinition,
  answer: ItemResponseValue,
  resolver: ChecklistDefaultsKeyResolver,
): BuiltDefault {
  switch (item.type) {
    case ChecklistQuestionType.SingleChoice:
      return buildSingle(item, answer, resolver);
    case ChecklistQuestionType.MultipleChoice:
      return buildMultiple(item, answer, resolver);
    case ChecklistQuestionType.RestrictedText: {
      const text = clampText(answer.customText, item.maxLength ?? DEFAULT_TEXT_MAX_LENGTH);
      return text.length > 0
        ? { value: { customText: text }, incompleteOther: false }
        : EMPTY_BUILT;
    }
    default:
      return EMPTY_BUILT;
  }
}

/** Converte uma escolha única; "outro" exige texto, senão é sinalizado como incompleto. */
function buildSingle(
  item: ItemDefinition,
  answer: ItemResponseValue,
  resolver: ChecklistDefaultsKeyResolver,
): BuiltDefault {
  const selected = answer.selectedOption;
  if (!selected) {
    return EMPTY_BUILT;
  }
  if (selected === OTHER_OPTION_VALUE) {
    const otherText = clampText(answer.otherText, item.maxLength ?? DEFAULT_OTHER_TEXT_MAX_LENGTH);
    return otherText.length > 0
      ? {
          value: { selectedOptionUid: OTHER_OPTION_VALUE, otherText },
          incompleteOther: false,
        }
      : { value: null, incompleteOther: true };
  }
  const uid = resolver.optionUid(item.questionUid, selected);
  return uid ? { value: { selectedOptionUid: uid }, incompleteOther: false } : EMPTY_BUILT;
}

/** Converte uma escolha múltipla, ordenando pelo catálogo e deixando "outro" por último. */
function buildMultiple(
  item: ItemDefinition,
  answer: ItemResponseValue,
  resolver: ChecklistDefaultsKeyResolver,
): BuiltDefault {
  const uids: string[] = [];
  for (const selected of answer.selectedOptions ?? []) {
    if (selected === OTHER_OPTION_VALUE) {
      continue;
    }
    const uid = resolver.optionUid(item.questionUid, selected);
    if (uid && !uids.includes(uid)) {
      uids.push(uid);
    }
  }
  // Ordem do catálogo (determinística), com "Outro" por último.
  const order = (item.options ?? []).map((option) => option.optionUid);
  uids.sort((left, right) => order.indexOf(left) - order.indexOf(right));

  const hasOther = (answer.selectedOptions ?? []).includes(OTHER_OPTION_VALUE);
  const otherText = hasOther
    ? clampText(answer.otherText, item.maxLength ?? DEFAULT_OTHER_TEXT_MAX_LENGTH)
    : '';
  const incompleteOther = hasOther && otherText.length === 0;

  if (hasOther && !incompleteOther) {
    uids.push(OTHER_OPTION_VALUE);
  }
  if (uids.length === 0) {
    return { value: null, incompleteOther };
  }
  return {
    value: {
      selectedOptionUids: uids,
      ...(otherText.length > 0 && hasOther ? { otherText } : {}),
    },
    incompleteOther,
  };
}

/**
 * Forma canônica (string) das respostas padrão, para comparar baseline x formulário sem depender
 * da ordem das chaves, de campos nulos ou de `questionUid`/`legacyId` redundantes.
 */
export function canonicalizeChecklistDefaults(
  defaults: ProfileChecklistDefaults | null | undefined,
): string {
  const entries = Object.entries(defaults ?? {})
    .map(([key, value]) => [key, canonicalEntry(value)] as const)
    .filter(([, value]) => value !== null)
    .sort(([left], [right]) => left.localeCompare(right));
  return JSON.stringify(entries);
}

/**
 * Forma canônica de uma resposta (`[opções, outro, texto]`), ou `null` quando vazia. A opção única entra na lista: um padrão
 * salvo antes de a pergunta virar múltipla escolha não conta como alteração do formulário.
 */
function canonicalEntry(value: ProfileChecklistDefault | null | undefined): unknown[] | null {
  if (!value) {
    return null;
  }
  const single = value.selectedOptionUid?.trim();
  const options = Array.from(
    new Set([...(single ? [single] : []), ...(value.selectedOptionUids ?? [])]),
  ).sort((a, b) => a.localeCompare(b));
  const other = value.otherText?.trim() ?? '';
  const custom = value.customText?.trim() ?? '';
  if (options.length === 0 && !custom) {
    return null;
  }
  return [options, other, custom];
}
