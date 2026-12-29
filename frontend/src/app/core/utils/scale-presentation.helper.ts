import { getScaleAnswerValue, resolveOrderedScales } from '../models/checklist-options.helpers';
import { ItemResponseValue, ScaleField } from '../models/checklist-answer.model';
import { ChecklistSchema, ScaleOption } from '../models/checklist-schema.model';
import { ChecklistScaleLevelType, ChecklistVersionType } from '../models/enums';

/** Níveis da Simplificada mostrados como botão, na ordem Não, Talvez, Sim. O 0 fica de fora. */
const SIMPLIFIED_BUTTON_LEVELS: readonly ChecklistScaleLevelType[] = [
  ChecklistScaleLevelType.HardLimit,
  ChecklistScaleLevelType.Curious,
  ChecklistScaleLevelType.Enjoy,
];

/** Botões da escala e o nível gravado por Pular, quando a edição o oferece. */
export interface ScalePresentation {
  /** Níveis mostrados como botão. */
  readonly buttons: readonly ScaleOption[];
  /** Nível gravado por "Pular"; `null` nas edições sem o link. */
  readonly skip: ScaleOption | null;
}

/** Localiza o nível na lista ordenada; o 0 é válido e entra na busca. */
function findScaleByLevel(
  scales: readonly ScaleOption[],
  level: ChecklistScaleLevelType,
): ScaleOption | undefined {
  return scales.find((scale) => getScaleAnswerValue(scale) === level);
}

/**
 * Separa os botões e o Pular a partir do schema.
 * Na Simplificada o 0 nunca vira botão; nas demais edições os seis níveis atuais permanecem.
 */
export function resolveScalePresentation(schema: ChecklistSchema): ScalePresentation {
  const ordered = resolveOrderedScales(schema.scales);
  if (schema.versionType !== ChecklistVersionType.Simplified) {
    return { buttons: ordered, skip: null };
  }

  const skip = findScaleByLevel(ordered, ChecklistScaleLevelType.NotApplicable) ?? null;
  const buttons = SIMPLIFIED_BUTTON_LEVELS.flatMap((level) => {
    const scale = findScaleByLevel(ordered, level);
    return scale === undefined ? [] : [scale];
  });
  return { buttons, skip };
}

/**
 * Recorta os botões da apresentação às escalas efetivas do item, preservando a ordem de `buttons`.
 */
export function resolvePresentedItemScales(
  presentation: ScalePresentation,
  itemScales: readonly ScaleOption[],
): readonly ScaleOption[] {
  const allowed = new Set(itemScales.map((scale) => getScaleAnswerValue(scale)));
  return presentation.buttons.filter((scale) => allowed.has(getScaleAnswerValue(scale)));
}

/** Todos os papéis com 0. Comparar com `=== 0`, nunca por valor falsy. */
export function isSkipped(
  answer: ItemResponseValue | undefined,
  fields: readonly ScaleField[],
): boolean {
  if (answer === undefined || fields.length === 0) {
    return false;
  }
  return fields.every((field) => answer[field] === ChecklistScaleLevelType.NotApplicable);
}

/** Patch de Pular: 0 em todos os papéis ou, se já estiver pulada, limpa todos. */
export function buildSkipPatch(
  answer: ItemResponseValue | undefined,
  fields: readonly ScaleField[],
): Partial<ItemResponseValue> {
  const nextValue = isSkipped(answer, fields) ? undefined : ChecklistScaleLevelType.NotApplicable;
  const patch: {
    primaryScale?: ChecklistScaleLevelType;
    secondaryScale?: ChecklistScaleLevelType;
  } = {};
  for (const field of fields) {
    if (field === 'primaryScale') {
      patch.primaryScale = nextValue;
    } else {
      patch.secondaryScale = nextValue;
    }
  }
  return patch;
}
