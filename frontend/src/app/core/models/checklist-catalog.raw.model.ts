/**
 * Valor de um enumerador como chega do catálogo: string legada (2.0) ou número (3.0).
 * A normalização (`parse*`) acontece no orquestrador do catálogo (`normalizeChecklistCatalog`).
 */
export type RawEnumValue = string | number;

/** Nomes de ícone como chegam do catálogo, ainda sem conferência. */
export interface RawIcons {
  readonly primary?: string;
  readonly secondary?: string;
}

/** Escala crua: `id` e `value` em string legada (2.0) ou número (3.0). */
export interface RawScaleOption {
  readonly id: RawEnumValue;
  readonly value?: RawEnumValue;
  readonly order: number;
  readonly label?: string;
  readonly color: string;
  readonly contrastColor: string;
  readonly icon: string;
}

/**
 * Opção como chega dos adapters (inclui catálogos legados 1.0.0, onde a opção pode ser só o ID).
 */
export type RawChoiceOptionDefinition =
  | string
  | {
      readonly optionUid?: string;
      readonly questionUid?: string;
      readonly languageStringKey?: string;
      readonly id: string;
      readonly value?: string;
      readonly order?: number;
      readonly label?: string;
    };

/**
 * Pergunta crua: UIDs, ordem, origem e elegibilidade de perfil são opcionais (ausentes em 1.0.0).
 */
export interface RawItemDefinition {
  readonly questionUid?: string;
  readonly groupUid?: string;
  readonly languageStringKey?: string;
  readonly order?: number;
  readonly origin?: RawEnumValue;
  readonly profileEligible?: boolean;
  readonly id: string;
  readonly groupId?: string;
  readonly participantRoles?: readonly RawEnumValue[];
  readonly type: RawEnumValue;
  readonly dualRole?: boolean;
  readonly rolePairId?: RawEnumValue;
  /** Nomes dos ícones próprios da pergunta; `null` ou ausente usa os do grupo. */
  readonly icons?: RawIcons | null;
  readonly scaleRef?: string;
  readonly scales?: readonly RawScaleOption[];
  readonly options?: readonly RawChoiceOptionDefinition[];
  readonly allowOtherOption?: boolean;
  readonly maxLength?: number;
}

export interface RawGroupDefinition {
  readonly groupUid?: string;
  readonly languageStringKey?: string;
  readonly origin?: RawEnumValue;
  readonly id: string;
  readonly order: number;
  /** Grupo de ordenação (`ChecklistOrderGroupType`); ausente em catálogos antigos. */
  readonly orderGroup?: RawEnumValue;
  /** Nomes dos ícones; `null` ou ausente quando o grupo não define nenhum. */
  readonly icons?: RawIcons | null;
  readonly defaultDualRole: boolean;
  readonly rolePairId: RawEnumValue;
  readonly participantRoles?: readonly RawEnumValue[];
  readonly items: readonly RawItemDefinition[];
}

/**
 * JSON de catálogo recebido de um adapter, antes da normalização e validação pelo orquestrador.
 */
export interface RawChecklistCatalog {
  readonly schemaVersion: string;
  readonly supersedes?: readonly string[];
  /** Versão do checklist do arquivo de catálogo; ausente (catálogo 3.0) equivale a Mínima. */
  readonly versionType?: RawEnumValue;
  readonly participantRoles?: readonly RawEnumValue[];
  readonly scales: readonly RawScaleOption[];
  readonly scaleSets?: Readonly<Record<string, readonly RawScaleOption[]>>;
  readonly groups: readonly RawGroupDefinition[];
}
