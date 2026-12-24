import { ChecklistViewMode, ChecklistViewModePreference } from '../models/checklist-answer.model';
import { ChecklistViewModeType } from '../models/enums/checklist-view-mode-type';

/** Modo do app para cada número do contrato. */
const VIEW_MODE_BY_TYPE: Readonly<Record<ChecklistViewModeType, ChecklistViewMode>> = {
  [ChecklistViewModeType.Classic]: 'classic',
  [ChecklistViewModeType.QuickFill]: 'quick_fill',
  [ChecklistViewModeType.Stepper]: 'stepper',
  [ChecklistViewModeType.Full]: 'full',
};

/** Número do contrato para cada modo do app. */
const TYPE_BY_VIEW_MODE: Readonly<Record<ChecklistViewMode, ChecklistViewModeType>> = {
  classic: ChecklistViewModeType.Classic,
  quick_fill: ChecklistViewModeType.QuickFill,
  stepper: ChecklistViewModeType.Stepper,
  full: ChecklistViewModeType.Full,
};

/** Converte o modo no número do contrato. */
export function toViewModeType(mode: ChecklistViewMode): ChecklistViewModeType {
  return TYPE_BY_VIEW_MODE[mode];
}

/** Converte o número do contrato no modo; `null` para tipo errado ou número desconhecido. */
export function fromViewModeType(value: unknown): ChecklistViewMode | null {
  return typeof value === 'number' && Object.hasOwn(VIEW_MODE_BY_TYPE, value)
    ? VIEW_MODE_BY_TYPE[value as ChecklistViewModeType]
    : null;
}

/** Milissegundos da data ISO, ou `null` quando ausente ou ilegível. */
export function toTimestamp(value: unknown): number | null {
  const time = typeof value === 'string' ? Date.parse(value) : Number.NaN;
  return Number.isNaN(time) ? null : time;
}

/** Regra do mais recente: o remoto vale sem data local ou quando é mais novo ou igual. */
export function shouldAdoptRemoteViewMode(
  remote: ChecklistViewModePreference,
  localUpdatedAt: string | null | undefined,
): boolean {
  const remoteTime = toTimestamp(remote.updatedAt);
  if (remoteTime === null) {
    return false;
  }
  const localTime = toTimestamp(localUpdatedAt);
  return localTime === null || remoteTime >= localTime;
}
