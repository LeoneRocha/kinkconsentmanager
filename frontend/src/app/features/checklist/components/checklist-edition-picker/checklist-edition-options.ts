import { ChecklistVersionType } from '../../../../core/models/enums';

/** Chaves de texto e ícone de cada edição que o passo 1 sabe mostrar. */
export const CHECKLIST_EDITION_TEXTS: Partial<
  Record<
    ChecklistVersionType,
    {
      readonly title: string;
      readonly hint: string;
      /** Apresentação no passo 2, para quem ainda não começou. */
      readonly intro: string;
      readonly icon: string;
    }
  >
> = {
  [ChecklistVersionType.Minimal]: {
    title: 'modePickerEditionMinimalTitle',
    hint: 'modePickerEditionMinimalHint',
    intro: 'modePickerEditionIntroMinimal',
    icon: 'fa-solid fa-clipboard-check',
  },
  [ChecklistVersionType.Complete]: {
    title: 'modePickerEditionCompleteTitle',
    hint: 'modePickerEditionCompleteHint',
    intro: 'modePickerEditionIntroComplete',
    icon: 'fa-solid fa-book-open',
  },
};

/** Aviso do cartão da Mínima com a Completa em uso: exige recomeçar. A subida é explicada no passo 2. */
export function editionNoteKey(
  current: ChecklistVersionType,
  edition: ChecklistVersionType,
): string | null {
  if (current === ChecklistVersionType.Complete && edition === ChecklistVersionType.Minimal) {
    return 'modePickerEditionRestartHint';
  }
  return null;
}
