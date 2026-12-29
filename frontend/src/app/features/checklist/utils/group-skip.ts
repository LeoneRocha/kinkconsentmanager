import { GroupDefinition, ItemResponseValue } from '../../../core/models';
import { ChecklistQuestionType, ChecklistReviewStatusType } from '../../../core/models/enums';
import { buildSkipPatch, isSkipped } from '../../../core/utils/scale-presentation.helper';
import { getItemAnswer, isDualRoleScaleItem } from './checklist-view.helpers';

/** Alteração de resposta de uma pergunta dentro de um lote. */
export interface ItemAnswerChange {
  readonly itemId: string;
  readonly patch: Partial<ItemResponseValue>;
}

/** Estado e efeito do Pular em grupo sobre as perguntas visíveis. */
export interface GroupSkip {
  /** Há ao menos uma pergunta de escala visível. */
  readonly hasTargets: boolean;
  /** Todas as visíveis já estão em "Não se aplica": o botão limpa. */
  readonly allSkipped: boolean;
  /** O lote a aplicar: 0 em todos os papéis ou, com tudo pulado, a limpeza. */
  readonly changes: readonly ItemAnswerChange[];
}

/**
 * Monta o Pular em grupo dos grupos visíveis (já filtrados e sem os recolhidos). As perguntas já respondidas também
 * são trocadas, e a pré-preenchida passa a contar como revisada.
 */
export function buildGroupSkip(
  groups: readonly GroupDefinition[],
  answers: Readonly<Record<string, ItemResponseValue>>,
): GroupSkip {
  const targets = groups.flatMap((group) =>
    group.items
      .filter((item) => item.type === ChecklistQuestionType.ScaleMatrix)
      .map((item) => ({
        itemId: item.id,
        answer: getItemAnswer(answers, item.id),
        fields: isDualRoleScaleItem(group, item)
          ? (['primaryScale', 'secondaryScale'] as const)
          : (['primaryScale'] as const),
      })),
  );
  const allSkipped =
    targets.length > 0 && targets.every((target) => isSkipped(target.answer, target.fields));
  return {
    hasTargets: targets.length > 0,
    allSkipped,
    changes: targets.map(({ itemId, answer, fields }) => ({
      itemId,
      patch: {
        // Numa pergunta isolada já pulada o patch limparia: aqui o lote decide por todas.
        ...buildSkipPatch(allSkipped ? answer : undefined, fields),
        ...(answer?.reviewStatus === ChecklistReviewStatusType.Prefilled
          ? { reviewStatus: ChecklistReviewStatusType.Reviewed }
          : {}),
      },
    })),
  };
}
