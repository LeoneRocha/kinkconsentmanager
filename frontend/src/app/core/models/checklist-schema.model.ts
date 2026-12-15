import { ChecklistItemOrigin } from './enums/checklist-item-origin';
import { ChecklistParticipantRole } from './enums/checklist-participant-role';
import { ChecklistQuestionType } from './enums/checklist-question-type';
import { ChecklistRolePair } from './enums/checklist-role-pair';
import { ChecklistScaleLevel } from './enums/checklist-scale-level';

/** Identificador de uma escala nas respostas: o nível numérico congelado (o 0 é válido). */
export type ScaleId = ChecklistScaleLevel;

/** Lista das escalas nativas, usada como padrão quando o catálogo não declara escalas. */
export const BUILT_IN_SCALE_IDS: readonly ChecklistScaleLevel[] = [
  ChecklistScaleLevel.NotApplicable,
  ChecklistScaleLevel.HardLimit,
  ChecklistScaleLevel.SoftLimit,
  ChecklistScaleLevel.Curious,
  ChecklistScaleLevel.Enjoy,
  ChecklistScaleLevel.Favorite,
];

/** Todos os papéis de participante, na ordem de exibição. */
export const ALL_PARTICIPANT_ROLES: readonly ChecklistParticipantRole[] = [
  ChecklistParticipantRole.Top,
  ChecklistParticipantRole.Bottom,
  ChecklistParticipantRole.Switch,
  ChecklistParticipantRole.Dominant,
  ChecklistParticipantRole.Submissive,
  ChecklistParticipantRole.Sadist,
  ChecklistParticipantRole.Masochist,
  ChecklistParticipantRole.Fetishist,
  ChecklistParticipantRole.Rigger,
  ChecklistParticipantRole.Bunny,
  ChecklistParticipantRole.Other,
];

/**
 * Opção de escala de resposta, com ordem, cores e ícone de exibição.
 * No modo híbrido do catálogo 3.0, `id` e `value` são o mesmo `ChecklistScaleLevel` (o 0 é válido).
 */
export interface ScaleOption {
  readonly id: ChecklistScaleLevel;
  readonly value?: ChecklistScaleLevel;
  readonly order: number;
  readonly label?: string;
  readonly color: string;
  readonly contrastColor: string;
  readonly icon: string;
}

/** Opção de uma pergunta de escolha, identificada por `optionUid` e `id` legado. */
export interface ChoiceOptionDefinition {
  readonly optionUid: string;
  readonly questionUid: string;
  readonly languageStringKey: string;
  readonly id: string;
  readonly value: string;
  readonly order: number;
  readonly label?: string;
}

/** Pergunta do catálogo, identificada por `questionUid` e pelo `id` legado. */
export interface ItemDefinition {
  readonly questionUid: string;
  readonly groupUid: string;
  readonly languageStringKey: string;
  readonly order: number;
  readonly origin: ChecklistItemOrigin;
  readonly profileEligible: boolean;
  readonly id: string;
  readonly groupId?: string;
  readonly participantRoles?: readonly ChecklistParticipantRole[];
  readonly type: ChecklistQuestionType;
  readonly dualRole?: boolean;
  readonly rolePairId?: ChecklistRolePair;
  readonly scaleRef?: string;
  readonly scales?: readonly ScaleOption[];
  readonly options?: readonly ChoiceOptionDefinition[];
  readonly allowOtherOption?: boolean;
  readonly maxLength?: number;
}

/** Grupo do catálogo, identificado por `groupUid` e pelo `id` legado, com suas perguntas. */
export interface GroupDefinition {
  readonly groupUid: string;
  readonly languageStringKey: string;
  readonly origin: ChecklistItemOrigin;
  readonly id: string;
  readonly order: number;
  readonly defaultDualRole: boolean;
  readonly rolePairId: ChecklistRolePair;
  readonly participantRoles?: readonly ChecklistParticipantRole[];
  readonly items: readonly ItemDefinition[];
}

/** Catálogo normalizado do checklist: escalas, conjuntos de escalas e grupos. */
export interface ChecklistSchema {
  readonly schemaVersion: string;
  readonly supersedes?: readonly string[];
  readonly participantRoles?: readonly ChecklistParticipantRole[];
  readonly scales: readonly ScaleOption[];
  readonly scaleSets?: Readonly<Record<string, readonly ScaleOption[]>>;
  readonly groups: readonly GroupDefinition[];
}
