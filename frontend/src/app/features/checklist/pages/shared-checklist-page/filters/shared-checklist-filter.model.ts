import {
  ChecklistSchema,
  ItemResponseValue,
  ResolvedPreviewTexts,
} from '../../../../../core/models';
import { ChecklistScaleLevelType } from '../../../../../core/models/enums';

/** Identificador de filtro por escala: um nível numérico válido (incluindo `0`) ou `'not_answered'`. */
export type SharedScaleFilterId = ChecklistScaleLevelType | 'not_answered';

/** Escopo de papel considerado ao avaliar filtros de escala em itens de papel duplo. */
export type SharedFilterRoleScope = 'any' | 'primary' | 'secondary';

/** Entrada pura para filtragem do checklist na página compartilhada. */
export interface SharedChecklistFilterInput {
  readonly schema: ChecklistSchema | null;
  readonly answers: Readonly<Record<string, ItemResponseValue>>;
  readonly texts: ResolvedPreviewTexts | null;
  readonly scaleIds: ReadonlySet<SharedScaleFilterId>;
  readonly query: string;
  readonly roleScope?: SharedFilterRoleScope;
  readonly matchCategory?: boolean;
}

/** Resultado derivado da filtragem, mantendo o schema original intacto. */
export interface SharedFilteredView {
  readonly schema: ChecklistSchema | null;
  readonly shownCount: number;
  readonly totalCount: number;
  readonly isFiltered: boolean;
}

/** Modelo de apresentação de cada chip de filtro por escala. */
export interface SharedScaleFilterChip {
  readonly id: SharedScaleFilterId;
  readonly label: string;
  readonly count: number;
  readonly selected: boolean;
  readonly color?: string;
  readonly contrastColor?: string;
  readonly icon?: string;
  readonly isNotAnswered?: boolean;
}
