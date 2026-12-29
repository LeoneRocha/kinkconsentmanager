import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { ScaleOption } from '../../../../core/models';
import { LegendBarComponent } from '../../../../shared/components';
import { HeaderToggleDirective } from '../../../../shared/directives';

export interface ChecklistLegendSectionLabels {
  readonly title: string;
  readonly showLabel: string;
  readonly hideLabel: string;
  /** Explica o nível "Interesse / Curiosidade" ou, na Simplificada, as três respostas; sem texto, a nota não aparece. */
  readonly curiousHint?: string;
}

export const DEFAULT_CHECKLIST_LEGEND_SECTION_LABELS: ChecklistLegendSectionLabels = {
  title: 'Legenda da Escala',
  showLabel: 'Expandir legenda',
  hideLabel: 'Ocultar legenda',
};

/**
 * Standalone collapsible section (Ocultar/Mostrar) hosting the scale legend of the checklist.
 */
@Component({
  selector: 'app-checklist-legend-section',
  imports: [HeaderToggleDirective, LegendBarComponent],
  templateUrl: './checklist-legend-section.component.html',
  styleUrl: './checklist-legend-section.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChecklistLegendSectionComponent {
  readonly scales = input.required<readonly ScaleOption[]>();
  readonly scaleLabels = input.required<Readonly<Record<string, string>>>();
  readonly labels = input<ChecklistLegendSectionLabels>(DEFAULT_CHECKLIST_LEGEND_SECTION_LABELS);

  readonly expanded = model<boolean>(true);

  protected readonly toggleLabel = computed<string>(() =>
    this.expanded() ? this.labels().hideLabel : this.labels().showLabel,
  );

  protected toggleExpanded(): void {
    this.expanded.update((expanded) => !expanded);
  }
}
