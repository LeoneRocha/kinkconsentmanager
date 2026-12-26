import {
  ChecklistIconName,
  ChecklistIcons,
  GroupDefinition,
  ItemDefinition,
  ItemResponseValue,
  ResolvedPreviewTexts,
  ResolvedRolePairLabels,
} from '../../../core/models';
import { ChecklistQuestionType, ChecklistRolePairType } from '../../../core/models/enums';
import {
  getGroupTitle,
  getItemAnswer,
  getItemLabel,
  getItemRoleLabels,
  getItemTooltip,
  isDualRoleScaleItem,
  isQuestionAnswered,
} from './checklist-view.helpers';

/** Campo da resposta que guarda a escala de um papel. */
export type ScaleField = 'primaryScale' | 'secondaryScale';

/** Um papel de uma pergunta de escala, com os textos já traduzidos. */
export interface QuickFillStepRole {
  readonly field: ScaleField;
  readonly label: string;
  readonly phrase?: string;
  readonly tooltip?: string;
  readonly icon: ChecklistIconName;
}

/** Passo do preenchimento rápido: um por pergunta. */
export interface QuickFillStep {
  readonly stepIndex: number;
  readonly key: string;
  readonly groupId: string;
  readonly groupTitle: string;
  readonly item: ItemDefinition;
  readonly itemId: string;
  readonly itemLabel: string;
  readonly itemTooltip: string;
  readonly itemType: ChecklistQuestionType;
  /** Um ou dois papéis nas perguntas de escala; vazio nas demais. */
  readonly roles: readonly QuickFillStepRole[];
  /** Ícone da pergunta sem escala, dela ou do grupo, quando o catálogo define um. */
  readonly icon?: ChecklistIconName;
}

const SINGLE_ROLE_ICON: ChecklistIconName = 'self';

/** Ícones usados quando o catálogo não os define, ou quando a pergunta troca o par do grupo. */
const ROLE_PAIR_ICONS: Readonly<
  Record<ChecklistRolePairType, readonly [ChecklistIconName, ChecklistIconName]>
> = {
  [ChecklistRolePairType.General]: [SINGLE_ROLE_ICON, SINGLE_ROLE_ICON],
  [ChecklistRolePairType.GivingReceiving]: ['give', 'receive'],
  [ChecklistRolePairType.DominantSubmissive]: ['dominant', 'submissive'],
  [ChecklistRolePairType.SelfPartner]: ['self', 'partner'],
};

/** Ícones do grupo que a pergunta herda: nenhum quando ela troca o par de papéis. */
function inheritedIcons(group: GroupDefinition, item: ItemDefinition): ChecklistIcons {
  const samePair = (item.rolePairId ?? group.rolePairId) === group.rolePairId;
  return (samePair ? group.icons : undefined) ?? {};
}

/** Ícone único da pergunta: o dela ou o do grupo; com dois ícones no grupo, cada um é de um papel e não serve aqui. */
function resolveSingleIcon(
  group: GroupDefinition,
  item: ItemDefinition,
): ChecklistIconName | undefined {
  const inherited = inheritedIcons(group, item);
  return item.icons?.primary ?? (inherited.secondary ? undefined : inherited.primary);
}

/** Papéis da pergunta de escala: os dois do par, ou um só com o título genérico. */
function buildRoles(
  group: GroupDefinition,
  item: ItemDefinition,
  texts: ResolvedPreviewTexts,
  singleRoleLabel: string,
): readonly QuickFillStepRole[] {
  if (!isDualRoleScaleItem(group, item)) {
    const labels: ResolvedRolePairLabels = getItemRoleLabels(group, item, texts);
    const icon = resolveSingleIcon(group, item) ?? SINGLE_ROLE_ICON;
    return [
      {
        field: 'primaryScale',
        label: singleRoleLabel,
        tooltip: labels.primaryTooltip,
        icon,
      },
    ];
  }
  const labels: ResolvedRolePairLabels = getItemRoleLabels(group, item, texts);
  const icons = { ...inheritedIcons(group, item), ...item.icons };
  const [primaryIcon, secondaryIcon] = ROLE_PAIR_ICONS[item.rolePairId ?? group.rolePairId];
  return [
    {
      field: 'primaryScale',
      label: labels.primary,
      phrase: labels.primaryPhrase,
      tooltip: labels.primaryTooltip,
      icon: icons.primary ?? primaryIcon,
    },
    {
      field: 'secondaryScale',
      label: labels.secondary ?? labels.primary,
      phrase: labels.secondaryPhrase,
      tooltip: labels.secondaryTooltip,
      icon: icons.secondary ?? secondaryIcon,
    },
  ];
}

/** Sequência de passos na ordem recebida dos grupos e itens; a chave do passo é o ID da pergunta. */
export function buildQuickFillSteps(
  groups: readonly GroupDefinition[],
  texts: ResolvedPreviewTexts,
  singleRoleLabel: string,
): readonly QuickFillStep[] {
  const result: QuickFillStep[] = [];
  for (const group of groups) {
    const groupTitle = getGroupTitle(group, texts);
    for (const item of group.items) {
      result.push({
        stepIndex: result.length,
        key: item.id,
        groupId: group.id,
        groupTitle,
        item,
        itemId: item.id,
        itemLabel: getItemLabel(item, texts),
        itemTooltip: getItemTooltip(item, texts),
        itemType: item.type,
        roles:
          item.type === ChecklistQuestionType.ScaleMatrix
            ? buildRoles(group, item, texts, singleRoleLabel)
            : [],
        icon:
          item.type === ChecklistQuestionType.ScaleMatrix
            ? undefined
            : resolveSingleIcon(group, item),
      });
    }
  }
  return result;
}

/** Papéis do passo ainda sem escala; "Não se aplica" vale 0 e conta como resposta. */
export function missingStepRoles(
  step: QuickFillStep,
  answer: ItemResponseValue | undefined,
): readonly QuickFillStepRole[] {
  return step.roles.filter((role) => answer?.[role.field] === undefined);
}

/** No passo de escala, todos os papéis precisam de resposta; nos demais, vale a regra do progresso. */
export function isQuickFillStepAnswered(
  step: QuickFillStep,
  answers: Readonly<Record<string, ItemResponseValue>>,
): boolean {
  const answer = getItemAnswer(answers, step.itemId);
  return step.itemType === ChecklistQuestionType.ScaleMatrix
    ? missingStepRoles(step, answer).length === 0
    : isQuestionAnswered(step.item, answer);
}
