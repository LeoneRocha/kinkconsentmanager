import {
  GroupDefinition,
  ItemDefinition,
  ItemResponseValue,
  OTHER_OPTION_VALUE,
  ResolvedPreviewTexts,
  ResolvedRolePairLabels,
} from '../models';
import {
  ChecklistQuestionType,
  ChecklistReviewStatusType,
  rolePairToLegacyKey,
} from '../models/enums';

/** Verifica propriedade própria sem depender do protótipo do objeto. */
function hasOwnKey(obj: object, key: string): boolean {
  return Object.hasOwn(obj, key);
}

/** Título localizado do grupo; sem texto resolvido, usa o ID do grupo. */
export function getGroupTitle(group: GroupDefinition, texts: ResolvedPreviewTexts): string {
  const entry = hasOwnKey(texts.groups, group.id) ? texts.groups[group.id] : undefined;
  return entry?.title ?? group.id;
}

/** Descrição localizada do grupo; vazia quando não há. */
export function getGroupDescription(group: GroupDefinition, texts: ResolvedPreviewTexts): string {
  const entry = hasOwnKey(texts.groups, group.id) ? texts.groups[group.id] : undefined;
  return entry?.description ?? '';
}

/** Rótulo localizado da pergunta; sem texto resolvido, usa o ID do item. */
export function getItemLabel(item: ItemDefinition, texts: ResolvedPreviewTexts): string {
  const entry = hasOwnKey(texts.items, item.id) ? texts.items[item.id] : undefined;
  return entry?.label ?? item.id;
}

/** Dica localizada da pergunta; vazia quando não há. */
export function getItemTooltip(item: ItemDefinition, texts: ResolvedPreviewTexts): string {
  const entry = hasOwnKey(texts.items, item.id) ? texts.items[item.id] : undefined;
  return entry?.tooltip ?? '';
}

/** Indica se a pergunta de escala exibe dois seletores de papel, herdando o padrão do grupo. */
export function isDualRoleScaleItem(group: GroupDefinition, item: ItemDefinition): boolean {
  return (
    item.type === ChecklistQuestionType.ScaleMatrix && (item.dualRole ?? group.defaultDualRole)
  );
}

/** Rótulos de papel do item, herdando o par de papéis do grupo; sem texto, usa o ID do par. */
export function getItemRoleLabels(
  group: GroupDefinition,
  item: ItemDefinition,
  texts: ResolvedPreviewTexts,
): ResolvedRolePairLabels {
  const pairId = item.rolePairId ?? group.rolePairId;
  const pairKey = rolePairToLegacyKey(pairId);
  const labels = hasOwnKey(texts.roles, pairKey) ? texts.roles[pairKey] : undefined;
  return labels ?? { primary: pairKey };
}

/** Resposta registrada para o ID do item, ou `undefined` quando não existe. */
export function getItemAnswer(
  answers: Readonly<Record<string, ItemResponseValue>>,
  itemId: string,
): ItemResponseValue | undefined {
  return hasOwnKey(answers, itemId) ? answers[itemId] : undefined;
}

/** Indica se o item tem valor, independentemente da revisão (pré-preenchimentos incluídos). */
export function isQuestionFilled(
  item: ItemDefinition,
  answer: ItemResponseValue | undefined,
): boolean {
  if (!answer) {
    return false;
  }

  // Recusa conta como respondida nas perguntas sem escala (0 é "Não se aplica").
  if (item.type !== ChecklistQuestionType.ScaleMatrix && answer.optOut !== undefined) {
    return true;
  }

  switch (item.type) {
    case ChecklistQuestionType.ScaleMatrix:
      // `NotApplicable` vale 0: a checagem é por ausência, nunca por valor falsy.
      return (
        (answer.primaryScale !== undefined && answer.primaryScale !== null) ||
        (answer.secondaryScale !== undefined && answer.secondaryScale !== null)
      );

    case ChecklistQuestionType.SingleChoice:
      if (!answer.selectedOption || answer.selectedOption.trim().length === 0) {
        return false;
      }
      if (answer.selectedOption === OTHER_OPTION_VALUE) {
        return Boolean(answer.otherText?.trim());
      }
      return true;

    case ChecklistQuestionType.MultipleChoice: {
      const selected = answer.selectedOptions ?? [];
      if (selected.length === 0) {
        return false;
      }
      if (!selected.includes(OTHER_OPTION_VALUE)) {
        return true;
      }
      const hasRegularOption = selected.some((opt) => opt !== OTHER_OPTION_VALUE);
      return hasRegularOption || Boolean(answer.otherText?.trim());
    }

    case ChecklistQuestionType.RestrictedText:
      return Boolean(answer.customText?.trim());
  }
}

/** Indica se o item tem valor que não seja um pré-preenchimento do perfil ainda sem revisão. */
export function isQuestionAnswered(
  item: ItemDefinition,
  answer: ItemResponseValue | undefined,
): boolean {
  return (
    isQuestionFilled(item, answer) && answer?.reviewStatus !== ChecklistReviewStatusType.Prefilled
  );
}

/** Indica se todas as perguntas do grupo têm valor (pré-preenchimentos incluídos). */
export function isGroupFilled(
  group: GroupDefinition,
  answers: Readonly<Record<string, ItemResponseValue>>,
): boolean {
  return group.items.every((item) => isQuestionFilled(item, getItemAnswer(answers, item.id)));
}

/** Conta as perguntas do grupo com resposta efetiva, ignorando pré-preenchimentos sem revisão. */
export function countGroupAnsweredItems(
  group: GroupDefinition,
  answers: Readonly<Record<string, ItemResponseValue>>,
): number {
  let count = 0;
  for (const item of group.items) {
    if (isQuestionAnswered(item, getItemAnswer(answers, item.id))) {
      count += 1;
    }
  }
  return count;
}
