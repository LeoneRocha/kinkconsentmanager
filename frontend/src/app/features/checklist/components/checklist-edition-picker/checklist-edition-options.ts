import { ChecklistVersionType } from '../../../../core/models/enums';

/** Chaves de texto e ícone de cada edição que o passo 1 sabe mostrar. */
export const CHECKLIST_EDITION_TEXTS: Partial<
  Record<
    ChecklistVersionType,
    { readonly title: string; readonly hint: string; readonly icon: string }
  >
> = {
  [ChecklistVersionType.Minimal]: {
    title: 'modePickerEditionMinimalTitle',
    hint: 'modePickerEditionMinimalHint',
    icon: 'fa-solid fa-clipboard-check',
  },
  [ChecklistVersionType.Complete]: {
    title: 'modePickerEditionCompleteTitle',
    hint: 'modePickerEditionCompleteHint',
    icon: 'fa-solid fa-book-open',
  },
};

/** Aviso do cartão de outra edição quando já há conteúdo: subida possível ou necessidade de recomeçar. */
export function editionNoteKey(
  current: ChecklistVersionType,
  edition: ChecklistVersionType,
): string | null {
  if (current === ChecklistVersionType.Minimal && edition === ChecklistVersionType.Complete) {
    return 'modePickerEditionUpgradeHint';
  }
  if (current === ChecklistVersionType.Complete && edition === ChecklistVersionType.Minimal) {
    return 'modePickerEditionRestartHint';
  }
  return null;
}
