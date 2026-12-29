import { ChecklistVersionType } from '../../../../core/models/enums';
import { isEditionUpgrade } from '../../../../core/utils/checklist-version.helper';

/** Chaves de texto e ícone de cada edição que o passo 1 sabe mostrar. */
export const CHECKLIST_EDITION_TEXTS: Partial<
  Record<
    ChecklistVersionType,
    {
      readonly title: string;
      readonly hint: string;
      /** O subtítulo do cartão interpola `{{count}}` lido do catálogo. */
      readonly hintUsesCount: boolean;
      /** Apresentação no passo 2, para quem ainda não começou. */
      readonly intro: string;
      readonly icon: string;
    }
  >
> = {
  [ChecklistVersionType.Minimal]: {
    title: 'modePickerEditionMinimalTitle',
    hint: 'modePickerEditionMinimalHint',
    hintUsesCount: true,
    intro: 'modePickerEditionIntroMinimal',
    icon: 'fa-solid fa-clipboard-check',
  },
  [ChecklistVersionType.Complete]: {
    title: 'modePickerEditionCompleteTitle',
    hint: 'modePickerEditionCompleteHint',
    hintUsesCount: true,
    intro: 'modePickerEditionIntroComplete',
    icon: 'fa-solid fa-book-open',
  },
  [ChecklistVersionType.Simplified]: {
    title: 'modePickerEditionSimplifiedTitle',
    hint: 'modePickerEditionSimplifiedSubtitle',
    hintUsesCount: false,
    intro: 'modePickerEditionIntroSimplified',
    icon: 'fa-solid fa-list-check',
  },
};

/**
 * Aviso do cartão quando a troca exige novo preenchimento. A subida (0→1 ou 4→1) é explicada no passo 2;
 * o número da edição não indica ordem.
 */
export function editionNoteKey(
  current: ChecklistVersionType,
  edition: ChecklistVersionType,
): string | null {
  if (current !== edition && !isEditionUpgrade(current, edition)) {
    return 'modePickerEditionRestartHint';
  }
  return null;
}
