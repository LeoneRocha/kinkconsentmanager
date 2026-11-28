import { ChecklistViewMode } from '../../../../core/models';
import { CardCarouselItem } from '../../../../shared/components/card-carousel';
import { ChecklistModeSelectorLabels } from './checklist-mode-selector.models';

/**
 * Opção de modo exibida no carrossel da tela inicial do checklist.
 * Centralize aqui novos modos ou alterações de ícone/conteúdo.
 */
export interface ChecklistModeOption extends CardCarouselItem {
  readonly mode: ChecklistViewMode;
  readonly icon: string;
  readonly title: string;
  readonly badge: string;
  readonly description: string;
  readonly howToFill: string;
}

/**
 * Monta as opções do carrossel a partir dos labels i18n.
 * Ordem = ordem de exibição no carrossel.
 */
export function buildChecklistModeOptions(
  labels: ChecklistModeSelectorLabels,
): readonly ChecklistModeOption[] {
  return [
    {
      id: 'quick_fill',
      mode: 'quick_fill',
      label: labels.quickFillTitle,
      icon: 'fa-solid fa-bolt',
      title: labels.quickFillTitle,
      badge: labels.quickFillBadge,
      description: labels.quickFillDesc,
      howToFill: labels.quickFillHowToFill,
    },
    {
      id: 'stepper',
      mode: 'stepper',
      label: labels.stepperTitle,
      icon: 'fa-solid fa-route',
      title: labels.stepperTitle,
      badge: labels.stepperBadge,
      description: labels.stepperDesc,
      howToFill: labels.stepperHowToFill,
    },
    {
      id: 'classic',
      mode: 'classic',
      label: labels.classicTitle,
      icon: 'fa-solid fa-grip',
      title: labels.classicTitle,
      badge: labels.classicBadge,
      description: labels.classicDesc,
      howToFill: labels.classicHowToFill,
    },
    {
      id: 'full',
      mode: 'full',
      label: labels.fullTitle,
      icon: 'fa-solid fa-list-check',
      title: labels.fullTitle,
      badge: labels.fullBadge,
      description: labels.fullDesc,
      howToFill: labels.fullHowToFill,
    },
  ];
}
