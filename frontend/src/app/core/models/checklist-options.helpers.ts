import {
  BUILT_IN_SCALE_IDS,
  ChecklistSchema,
  ChoiceOptionDefinition,
  ItemDefinition,
  ScaleId,
  ScaleOption,
} from './checklist-schema.model';
import { ItemResponseValue } from './checklist-answer.model';
import { scaleLevelToLegacyKey } from './enums/checklist-enum-wire';
import { ChecklistOptOutType } from './enums/checklist-opt-out-type';
import { OptOutLabels } from './export-config.model';

/**
 * Nível gravado nas respostas para uma escala: o `value` quando informado; senão o `id`.
 * O 0 (`NotApplicable`) é válido: a escolha usa `??`, nunca checagem falsy.
 */
export function getScaleAnswerValue(scale: ScaleOption): ScaleId {
  return scale.value ?? scale.id;
}

/** Devolve as escalas ordenadas por `order`, sem alterar a lista original. */
export function resolveOrderedScales(scales: readonly ScaleOption[]): readonly ScaleOption[] {
  return [...scales].sort((a, b) => a.order - b.order);
}

/** Rótulo da escala: tradução pela chave legada do `id` ou do valor, depois `label` do catálogo e, por fim, a chave legada. */
export function resolveScaleLabel(
  scale: ScaleOption,
  scaleLabels: Readonly<Record<string, string>>,
): string {
  const value = scaleLevelToLegacyKey(getScaleAnswerValue(scale));
  const key = scaleLevelToLegacyKey(scale.id);
  return scaleLabels[key] ?? scaleLabels[value] ?? scale.label ?? key;
}

/** Escalas efetivas do item, por precedência: `item.scales`, `scaleSets[item.scaleRef]` e as escalas padrão, sempre ordenadas. */
export function resolveItemScales(
  defaultScales: readonly ScaleOption[],
  item?: ItemDefinition,
  scaleSets?: Readonly<Record<string, readonly ScaleOption[]>>,
): readonly ScaleOption[] {
  if (item?.scales && item.scales.length > 0) {
    return resolveOrderedScales(item.scales);
  }
  if (item?.scaleRef && scaleSets) {
    const referenced = scaleSets[item.scaleRef];
    if (referenced && referenced.length > 0) {
      return resolveOrderedScales(referenced);
    }
  }
  return resolveOrderedScales(defaultScales);
}

/** Reúne os níveis das escalas aceitas pelo schema; sem schema, ou sem escalas, usa as escalas nativas. */
export function collectValidScaleValues(schema: ChecklistSchema | null): ReadonlySet<ScaleId> {
  if (!schema) {
    return new Set<ScaleId>(BUILT_IN_SCALE_IDS);
  }

  const values = new Set<ScaleId>();
  const addScales = (scales: readonly ScaleOption[] | undefined): void => {
    if (!scales) {
      return;
    }
    for (const scale of scales) {
      values.add(scale.id);
      values.add(getScaleAnswerValue(scale));
    }
  };

  addScales(schema.scales);
  if (schema.scaleSets) {
    for (const key of Object.keys(schema.scaleSets)) {
      addScales(schema.scaleSets[key]);
    }
  }
  for (const group of schema.groups) {
    for (const item of group.items) {
      addScales(item.scales);
    }
  }

  return values.size > 0 ? values : new Set<ScaleId>(BUILT_IN_SCALE_IDS);
}

/** Normaliza uma opção de escolha, preservando UIDs e `languageStringKey` e completando `value` e `order` quando ausentes. */
export function normalizeChoiceOption(
  option: ChoiceOptionDefinition,
  fallbackOrder: number,
): ChoiceOptionDefinition {
  return {
    optionUid: option.optionUid,
    questionUid: option.questionUid,
    languageStringKey: option.languageStringKey,
    id: option.id,
    value: option.value.trim().length > 0 ? option.value : option.id,
    order: Number.isFinite(option.order) ? option.order : fallbackOrder,
    ...(option.label !== undefined ? { label: option.label } : {}),
  };
}

/** Normaliza as opções mantendo a ordem recebida, já que o catálogo as entrega ordenadas por `order`. */
export function resolveOrderedChoiceOptions(
  options?: readonly ChoiceOptionDefinition[],
): readonly ChoiceOptionDefinition[] {
  if (!options || options.length === 0) {
    return [];
  }
  return options.map((option, index) => normalizeChoiceOption(option, index + 1));
}

/** Rótulo da opção: tradução por ID ou valor, depois `label` do catálogo e, por fim, o `value`. */
export function resolveChoiceOptionLabel(
  option: ChoiceOptionDefinition,
  optionLabels: Readonly<Record<string, string>>,
): string {
  return optionLabels[option.id] ?? optionLabels[option.value] ?? option.label ?? option.value;
}

/** Uma das recusas oferecidas na tela. */
export interface OptOutChoice {
  readonly value: ChecklistOptOutType;
  readonly label: string;
  /** Valor só de interface (radios e listas de opções); nunca é gravado como `selectedOption`. */
  readonly uiValue: string;
}

/** Valor de interface de uma recusa. O 0 é válido. */
export function optOutUiValue(optOut: ChecklistOptOutType): string {
  return `__optout_${optOut}__`;
}

/** Rótulo da recusa. O 0 é "Não se aplica". */
export function resolveOptOutLabel(optOut: ChecklistOptOutType, labels: OptOutLabels): string {
  return optOut === ChecklistOptOutType.NotApplicable ? labels.notApplicable : labels.preferNot;
}

/** As duas recusas, na ordem de exibição. */
export function resolveOptOutChoices(labels: OptOutLabels): readonly OptOutChoice[] {
  return [ChecklistOptOutType.NotApplicable, ChecklistOptOutType.PreferNotToAnswer].map(
    (value) => ({
      value,
      label: resolveOptOutLabel(value, labels),
      uiValue: optOutUiValue(value),
    }),
  );
}

/** Patch que marca (ou, com `undefined`, desmarca) a recusa, apagando opções e textos. */
export function optOutPatch(optOut: ChecklistOptOutType | undefined): Partial<ItemResponseValue> {
  return {
    optOut,
    selectedOption: undefined,
    selectedOptionUid: undefined,
    selectedOptions: undefined,
    selectedOptionUids: undefined,
    otherText: undefined,
    customText: undefined,
  };
}
