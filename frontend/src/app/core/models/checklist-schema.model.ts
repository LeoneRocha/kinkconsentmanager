import { ChecklistIcons } from './checklist-icon.model';
import { ChecklistItemOriginType } from './enums/checklist-item-origin-type';
import { ChecklistOrderGroupType } from './enums/checklist-order-group-type';
import { ChecklistParticipantRoleType } from './enums/checklist-participant-role-type';
import { ChecklistQuestionType } from './enums/checklist-question-type';
import { ChecklistRolePairType } from './enums/checklist-role-pair-type';
import { ChecklistScaleLevelType } from './enums/checklist-scale-level-type';
import { ChecklistVersionType } from './enums/checklist-version-type';

/** Identificador de uma escala nas respostas: o nível numérico congelado (o 0 é válido). */
export type ScaleId = ChecklistScaleLevelType;

/** Lista das escalas nativas, usada como padrão quando o catálogo não declara escalas. */
export const BUILT_IN_SCALE_IDS: readonly ChecklistScaleLevelType[] = [
  ChecklistScaleLevelType.NotApplicable,
  ChecklistScaleLevelType.HardLimit,
  ChecklistScaleLevelType.SoftLimit,
  ChecklistScaleLevelType.Curious,
  ChecklistScaleLevelType.Enjoy,
  ChecklistScaleLevelType.Favorite,
];

/** Todos os papéis de participante, na ordem de exibição. */
export const ALL_PARTICIPANT_ROLES: readonly ChecklistParticipantRoleType[] = [
  ChecklistParticipantRoleType.Top,
  ChecklistParticipantRoleType.Bottom,
  ChecklistParticipantRoleType.Switch,
  ChecklistParticipantRoleType.Dominant,
  ChecklistParticipantRoleType.Submissive,
  ChecklistParticipantRoleType.Sadist,
  ChecklistParticipantRoleType.Masochist,
  ChecklistParticipantRoleType.Fetishist,
  ChecklistParticipantRoleType.Rigger,
  ChecklistParticipantRoleType.Bunny,
  ChecklistParticipantRoleType.Other,
];

/**
 * Opção de escala de resposta, com ordem, cores e ícone de exibição.
 * No modo híbrido do catálogo 3.0, `id` e `value` são o mesmo `ChecklistScaleLevelType` (o 0 é válido).
 */
export interface ScaleOption {
  readonly id: ChecklistScaleLevelType;
  readonly value?: ChecklistScaleLevelType;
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
  readonly origin: ChecklistItemOriginType;
  readonly profileEligible: boolean;
  readonly id: string;
  readonly groupId?: string;
  readonly participantRoles?: readonly ChecklistParticipantRoleType[];
  readonly type: ChecklistQuestionType;
  readonly dualRole?: boolean;
  readonly rolePairId?: ChecklistRolePairType;
  /** Ícones próprios da pergunta; o que faltar vem do grupo. */
  readonly icons?: ChecklistIcons;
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
  readonly origin: ChecklistItemOriginType;
  readonly id: string;
  readonly order: number;
  /** Grupo de ordenação: ordena antes do `orderLanguage` e do `order`; o normalizador sempre preenche. */
  readonly orderGroup?: ChecklistOrderGroupType;
  /** Ícones definidos no catálogo; ausente quando o grupo não tem nenhum. */
  readonly icons?: ChecklistIcons;
  readonly defaultDualRole: boolean;
  readonly rolePairId: ChecklistRolePairType;
  readonly participantRoles?: readonly ChecklistParticipantRoleType[];
  readonly items: readonly ItemDefinition[];
}

/** Catálogo normalizado do checklist: escalas, conjuntos de escalas e grupos. */
export interface ChecklistSchema {
  readonly schemaVersion: string;
  /** Versão do checklist a que este catálogo pertence (arquivo inteiro, nunca por pergunta); o normalizador sempre preenche (ausente = Mínima). */
  readonly versionType?: ChecklistVersionType;
  readonly supersedes?: readonly string[];
  readonly participantRoles?: readonly ChecklistParticipantRoleType[];
  readonly scales: readonly ScaleOption[];
  readonly scaleSets?: Readonly<Record<string, readonly ScaleOption[]>>;
  readonly groups: readonly GroupDefinition[];
}
