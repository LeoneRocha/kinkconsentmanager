import { ChangeDetectionStrategy, Component, computed, input, model, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTooltipModule } from '@angular/material/tooltip';
import {
  ProgressIndicatorComponent,
  ReadAloudButtonComponent,
} from '../../../../shared/components';
import { HeaderToggleDirective } from '../../../../shared/directives';
import { AutosaveCountdownComponent } from '../autosave-countdown';

export interface ChecklistProgressBarLabels {
  readonly progressLabel: string;
  readonly saveButton: string;
  readonly saveNowTooltip: string;
  readonly exportButton: string;
  readonly clearButton: string;
  readonly autosaveToggleLabel: string;
  readonly autosaveCountdownTooltip: string;
  readonly autosaveCountdownLabel: string;
  readonly compactEnableLabel?: string;
  readonly compactDisableLabel?: string;
}

export const DEFAULT_CHECKLIST_PROGRESS_BAR_LABELS: ChecklistProgressBarLabels = {
  progressLabel: 'Progresso',
  saveButton: 'Salvar',
  saveNowTooltip: 'Salvar agora (criptografado)',
  exportButton: 'Exportar',
  clearButton: 'Apagar preenchimento',
  autosaveToggleLabel: 'Salvamento automático',
  autosaveCountdownTooltip: 'Próximo salvamento automático, se houver alteração',
  autosaveCountdownLabel: 'Próximo salvamento automático',
  compactEnableLabel: 'Ocultar detalhes do progresso',
  compactDisableLabel: 'Expandir detalhes do progresso',
};

/**
 * Always-visible checklist progress bar hosting encrypted Save, Export, Clear, and Autosave controls
 * alongside optional projected step-rail chrome, with a compact-mode toggle.
 */
@Component({
  selector: 'app-checklist-progress-bar',
  imports: [
    AutosaveCountdownComponent,
    HeaderToggleDirective,
    MatButtonModule,
    MatSlideToggleModule,
    MatTooltipModule,
    ProgressIndicatorComponent,
    ReadAloudButtonComponent,
  ],
  templateUrl: './checklist-progress-bar.component.html',
  styleUrl: './checklist-progress-bar.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChecklistProgressBarComponent {
  readonly answeredCount = input<number>(0);
  readonly totalCount = input<number>(0);
  readonly progressPercentage = input<number>(0);
  /** Posição atual no checklist (0 a 100); move só a barra, não o número. */
  readonly positionPercentage = input<number | null>(null);
  readonly autosaveText = input<string>('Autosave criptografado ativo (a cada 1 min)');
  readonly isAutosaving = input<boolean>(false);
  readonly hasUnsavedChanges = input<boolean>(false);
  readonly autosaveEnabled = input<boolean>(true);
  readonly isOnlineAutosave = input<boolean>(false);
  /** Instante (epoch em ms) do próximo salvamento automático; `null` quando não há contagem. */
  readonly nextAutosaveAt = input<number | null>(null);
  readonly hasAnswers = input<boolean>(false);
  readonly labels = input<ChecklistProgressBarLabels>(DEFAULT_CHECKLIST_PROGRESS_BAR_LABELS);

  readonly saveNow = output<void>();
  readonly goToExport = output<void>();
  readonly clearAll = output<void>();
  readonly autosaveEnabledChange = output<boolean>();

  readonly compactMode = model<boolean>(true);

  protected readonly isChecklistComplete = computed<boolean>(
    () => this.totalCount() > 0 && this.answeredCount() >= this.totalCount(),
  );

  protected readonly compactToggleLabel = computed<string>(() =>
    this.compactMode()
      ? (this.labels().compactDisableLabel ??
        DEFAULT_CHECKLIST_PROGRESS_BAR_LABELS.compactDisableLabel!)
      : (this.labels().compactEnableLabel ??
        DEFAULT_CHECKLIST_PROGRESS_BAR_LABELS.compactEnableLabel!),
  );

  protected speechForProgress(): string {
    return [
      this.labels().progressLabel,
      `${this.answeredCount()} / ${this.totalCount()} (${this.progressPercentage()}%)`,
    ]
      .map((part) => part.replace(/\s+/g, ' ').trim())
      .filter((part) => part.length > 0)
      .join('. ');
  }

  protected toggleCompactMode(): void {
    this.compactMode.update((compact) => !compact);
  }

  protected onAutosaveEnabledModelChange(value: unknown): void {
    this.autosaveEnabledChange.emit(Boolean(value));
  }
}
