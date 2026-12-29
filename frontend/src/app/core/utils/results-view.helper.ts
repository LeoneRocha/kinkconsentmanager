import { ItemResponseValue } from '../models/checklist-answer.model';
import { getScaleAnswerValue } from '../models/checklist-options.helpers';
import { ChecklistSchema, ScaleOption } from '../models/checklist-schema.model';
import { ResolvedPreviewTexts } from '../models/export-config.model';
import { ChecklistScaleLevelType, ChecklistVersionType } from '../models/enums';

/** Papéis de escala de uma resposta. */
const SCALE_FIELDS = ['primaryScale', 'secondaryScale'] as const;

/**
 * Visão dos resultados (prévia, exportações, impressão e link público) da edição informada.
 * Na Simplificada, a resposta pulada aparece como "Não respondido": o nível 0 sai das escalas e das respostas.
 * Vale só para exibir; o valor gravado, o backup JSON e o progresso usam os dados originais.
 * Nas demais edições, devolve os mesmos objetos recebidos.
 */
export function resolveResultsSchema(schema: ChecklistSchema): ChecklistSchema {
  if (schema.versionType !== ChecklistVersionType.Simplified) {
    return schema;
  }
  return {
    ...schema,
    scales: schema.scales.filter(
      (scale) => getScaleAnswerValue(scale) !== ChecklistScaleLevelType.NotApplicable,
    ),
  };
}

/** Respostas da visão dos resultados; ver `resolveResultsSchema`. O original não é alterado. */
export function resolveResultsAnswers(
  schema: ChecklistSchema | null,
  answers: Readonly<Record<string, ItemResponseValue>>,
): Readonly<Record<string, ItemResponseValue>> {
  if (schema?.versionType !== ChecklistVersionType.Simplified) {
    return answers;
  }
  return Object.fromEntries(
    Object.entries(answers).map(([id, answer]) => [id, withoutSkippedRoles(answer)]),
  );
}

/** Cópia da resposta sem os papéis pulados. O 0 é comparado com `===`, nunca por valor falsy. */
function withoutSkippedRoles(answer: ItemResponseValue): ItemResponseValue {
  const copy: { -readonly [K in keyof ItemResponseValue]: ItemResponseValue[K] } = { ...answer };
  for (const field of SCALE_FIELDS) {
    if (copy[field] === ChecklistScaleLevelType.NotApplicable) {
      delete copy[field];
    }
  }
  return copy;
}

/**
 * Item "Não respondido" que a legenda moderna precisa acrescentar: só quando as escalas dos resultados não têm o
 * nível 0. Nas edições com seis níveis devolve `null`.
 */
export function resolveUnansweredLegendLabel(
  scales: readonly ScaleOption[],
  texts: ResolvedPreviewTexts,
): string | null {
  const hasNotApplicable = scales.some(
    (scale) => getScaleAnswerValue(scale) === ChecklistScaleLevelType.NotApplicable,
  );
  return hasNotApplicable ? null : texts.notAnsweredLabel;
}
