import { getScaleAnswerValue } from '../models/checklist-options.helpers';
import { ChecklistSchema } from '../models/checklist-schema.model';
import {
  ChecklistQuestionType,
  ChecklistScaleLevelType,
  ChecklistVersionType,
} from '../models/enums';

/**
 * Níveis da Simplificada. O 0 fica no schema porque é o valor gravado por "Pular";
 * `collectValidScaleValues` lê `schema.scales`, e sem o 0 a resposta de Pular seria descartada.
 */
export const SIMPLIFIED_LEVELS: ReadonlySet<ChecklistScaleLevelType> = new Set([
  ChecklistScaleLevelType.NotApplicable,
  ChecklistScaleLevelType.HardLimit,
  ChecklistScaleLevelType.Curious,
  ChecklistScaleLevelType.Enjoy,
]);

/**
 * Projeta o catálogo da Completa na Simplificada: só perguntas de escala, grupos que ainda tenham pergunta,
 * e os níveis 0, 1, 3 e 4. Reescreve `versionType` para 4, para `isEditionReady` reconhecer a edição ativa.
 */
export function projectSimplifiedCatalog(complete: ChecklistSchema): ChecklistSchema {
  return {
    ...complete,
    versionType: ChecklistVersionType.Simplified,
    scales: complete.scales.filter((scale) => SIMPLIFIED_LEVELS.has(getScaleAnswerValue(scale))),
    groups: complete.groups
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => item.type === ChecklistQuestionType.ScaleMatrix),
      }))
      .filter((group) => group.items.length > 0),
  };
}
