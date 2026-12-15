import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { HeaderToggleDirective } from '../../../../shared/directives';

export interface ChecklistCategoriesSectionLabels {
  readonly title: string;
  readonly showLabel: string;
  readonly hideLabel: string;
}

export const DEFAULT_CHECKLIST_CATEGORIES_SECTION_LABELS: ChecklistCategoriesSectionLabels = {
  title: 'Categorias',
  showLabel: 'Expandir categorias',
  hideLabel: 'Ocultar categorias',
};

/**
 * Standalone collapsible section (Ocultar/Mostrar) hosting the projected category navigation.
 */
@Component({
  selector: 'app-checklist-categories-section',
  imports: [HeaderToggleDirective],
  templateUrl: './checklist-categories-section.component.html',
  styleUrl: './checklist-categories-section.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChecklistCategoriesSectionComponent {
  readonly labels = input<ChecklistCategoriesSectionLabels>(
    DEFAULT_CHECKLIST_CATEGORIES_SECTION_LABELS,
  );

  protected readonly expanded = signal<boolean>(false);

  protected readonly toggleLabel = computed<string>(() =>
    this.expanded() ? this.labels().hideLabel : this.labels().showLabel,
  );

  protected toggleExpanded(): void {
    this.expanded.update((expanded) => !expanded);
  }
}
