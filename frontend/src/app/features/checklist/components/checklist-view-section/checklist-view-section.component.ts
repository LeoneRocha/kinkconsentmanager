import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { ChecklistViewMode } from '../../../../core/models';
import { HeaderToggleDirective } from '../../../../shared/directives';

export interface ChecklistViewSectionLabels {
  readonly title: string;
  readonly showLabel: string;
  readonly hideLabel: string;
  readonly quickFillMode: string;
  readonly stepperMode: string;
  readonly classicMode: string;
  readonly fullMode: string;
}

export const DEFAULT_CHECKLIST_VIEW_SECTION_LABELS: ChecklistViewSectionLabels = {
  title: 'Visualização',
  showLabel: 'Expandir visualização',
  hideLabel: 'Ocultar visualização',
  quickFillMode: 'Preenchimento Rápido',
  stepperMode: 'Guiado (Passos)',
  classicMode: 'Modo Clássico',
  fullMode: 'Página Única',
};

interface ViewModeOption {
  readonly label: string;
  readonly value: ChecklistViewMode;
}

/**
 * Standalone collapsible section (Ocultar/Mostrar) for choosing the checklist view mode.
 */
@Component({
  selector: 'app-checklist-view-section',
  imports: [HeaderToggleDirective, MatButtonToggleModule],
  templateUrl: './checklist-view-section.component.html',
  styleUrl: './checklist-view-section.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChecklistViewSectionComponent {
  readonly viewMode = input.required<ChecklistViewMode>();
  readonly labels = input<ChecklistViewSectionLabels>(DEFAULT_CHECKLIST_VIEW_SECTION_LABELS);

  readonly viewModeChange = output<ChecklistViewMode>();
  /** Preenchimento Rápido escolhido com ponteiro (clique ou toque), não pelo teclado. */
  readonly quickFillPointerSelected = output<void>();

  protected readonly expanded = signal<boolean>(false);

  protected readonly toggleLabel = computed<string>(() =>
    this.expanded() ? this.labels().hideLabel : this.labels().showLabel,
  );

  protected readonly viewModeOptions = computed<readonly ViewModeOption[]>(() => [
    { label: this.labels().quickFillMode, value: 'quick_fill' },
    { label: this.labels().stepperMode, value: 'stepper' },
    { label: this.labels().classicMode, value: 'classic' },
    { label: this.labels().fullMode, value: 'full' },
  ]);

  protected readonly activeModeLabel = computed<string>(
    () => this.viewModeOptions().find((option) => option.value === this.viewMode())?.label ?? '',
  );

  protected toggleExpanded(): void {
    this.expanded.update((expanded) => !expanded);
  }

  /** Só o clique ou toque real tem `detail` maior que 0; a escolha pelo teclado mantém o foco no grupo. */
  protected onOptionClick(mode: ChecklistViewMode, event: MouseEvent): void {
    if (mode === 'quick_fill' && event.detail > 0) {
      this.quickFillPointerSelected.emit();
    }
  }

  protected onViewModeModelChange(value: ChecklistViewMode | null): void {
    if (value !== null) {
      this.viewModeChange.emit(value);
    }
  }
}
