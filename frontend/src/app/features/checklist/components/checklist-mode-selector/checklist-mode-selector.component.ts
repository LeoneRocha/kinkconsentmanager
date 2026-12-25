import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  input,
  output,
  viewChild,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { ChecklistViewMode } from '../../../../core/models';
import { ReadAloudButtonComponent } from '../../../../shared/components';
import {
  CardCarouselComponent,
  CardCarouselLabels,
  CardCarouselSlideDirective,
} from '../../../../shared/components/card-carousel';
import { buildChecklistModeOptions, ChecklistModeOption } from './checklist-mode-options';
import { ChecklistModeSelectorLabels } from './checklist-mode-selector.models';

export type { ChecklistModeSelectorLabels } from './checklist-mode-selector.models';

/**
 * Start screen for /checklist letting users pick a filling mode with instructions or import a JSON draft.
 */
@Component({
  selector: 'app-checklist-mode-selector',
  imports: [
    MatButtonModule,
    CardCarouselComponent,
    CardCarouselSlideDirective,
    ReadAloudButtonComponent,
  ],
  templateUrl: './checklist-mode-selector.component.html',
  styleUrl: './checklist-mode-selector.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChecklistModeSelectorComponent {
  readonly labels = input.required<ChecklistModeSelectorLabels>();
  readonly answeredCount = input<number>(0);
  readonly totalCount = input<number>(0);
  readonly progressPercentage = input<number>(0);
  readonly isImporting = input<boolean>(false);
  /** Mostra o passo 0, de restaurar um backup; quem usa o componente decide quando ele é seguro. */
  readonly canImport = input<boolean>(true);
  /** Sem checklist escolhido no passo 1, o passo 2 mostra só o título e a dica. */
  readonly isEditionChosen = input<boolean>(true);
  /** Há preenchimento iniciado (em qualquer edição): só então o círculo do passo 2 fica verde. */
  readonly hasStartedChecklist = input<boolean>(false);
  /** Mínima em uso com respostas e Completa marcada: o passo 2 oferece migrar ou iniciar novo. */
  readonly isUpgradeChoice = input<boolean>(false);
  /** Apresentação da edição marcada, só para quem ainda não começou. */
  readonly editionIntro = input<string | null>(null);
  /** Modo do botão expresso: Clássico fora do celular, Preenchimento Rápido no celular. */
  readonly expressMode = input<ChecklistViewMode>('classic');

  readonly selectMode = output<ChecklistViewMode>();
  readonly startNew = output<ChecklistViewMode>();
  readonly importJsonFile = output<File>();
  readonly exportResult = output<void>();

  private readonly jsonFileInput = viewChild<ElementRef<HTMLInputElement>>('jsonFileInput');

  protected readonly hasSavedProgress = computed<boolean>(() => this.answeredCount() > 0);

  protected readonly isCompleted = computed<boolean>(
    () => this.totalCount() > 0 && this.answeredCount() >= this.totalCount(),
  );

  protected readonly quickStartText = computed<string>(() =>
    this.isCompleted() ? this.labels().completedMessage : this.labels().quickStartMessage,
  );

  /** Parágrafo antes da sugestão de modo: a escolha de migração ou a apresentação da edição. */
  protected readonly leadText = computed<string | null>(() =>
    this.isUpgradeChoice() ? this.labels().upgradeChoiceHint : this.editionIntro(),
  );

  protected readonly progressBannerLabel = computed<string>(() =>
    this.isCompleted() ? this.labels().completedLabel : this.labels().existingProgressLabel,
  );

  protected readonly modeCards = computed<readonly ChecklistModeOption[]>(() =>
    buildChecklistModeOptions(this.labels()),
  );

  protected readonly carouselLabels = computed<CardCarouselLabels>(() => {
    const l = this.labels();
    return {
      regionLabel: l.carouselLabel,
      previousLabel: l.previousModeLabel,
      nextLabel: l.nextModeLabel,
      goToItemLabel: l.goToModeLabel,
    };
  });

  protected readonly actionButtonLabel = computed(() => {
    if (this.isUpgradeChoice()) {
      return this.labels().migrateInModeButton;
    }
    return this.hasSavedProgress() ? this.labels().continueButton : this.labels().startButton;
  });

  protected readonly quickStartButtonLabel = computed(() => {
    if (this.isUpgradeChoice()) {
      return this.labels().migrateButton;
    }
    if (this.isCompleted()) {
      return this.labels().reviewButton;
    }
    return this.hasSavedProgress()
      ? this.labels().quickStartContinueButton
      : this.labels().quickStartButton;
  });

  protected speechForHero(): string {
    const labels = this.labels();
    return this.joinSpeech(labels.pageTitle, labels.pageSubtitle);
  }

  protected speechForQuickStart(): string {
    const labels = this.labels();
    const hasStartNew = this.hasSavedProgress() || this.isUpgradeChoice();
    return this.joinSpeech(
      this.leadText(),
      this.quickStartText(),
      this.quickStartButtonLabel(),
      hasStartNew ? labels.startNewButton : null,
      this.isCompleted() ? labels.exportButton : null,
    );
  }

  protected speechForMode(card: ChecklistModeOption): string {
    const labels = this.labels();
    return this.joinSpeech(
      card.title,
      card.badge,
      card.description,
      labels.howToFillLabel,
      card.howToFill,
      this.actionButtonLabel(),
    );
  }

  protected speechForImport(): string {
    const labels = this.labels();
    return this.joinSpeech(labels.importTitle, labels.importDesc, labels.importButton);
  }

  protected onSelectMode(mode: ChecklistViewMode): void {
    this.selectMode.emit(mode);
  }

  protected onExpressStart(): void {
    this.selectMode.emit(this.expressMode());
  }

  protected onExportClick(): void {
    this.exportResult.emit();
  }

  protected onStartNewClick(event: Event, mode: ChecklistViewMode): void {
    event.preventDefault();
    event.stopPropagation();
    this.startNew.emit(mode);
  }

  protected onImportTriggerClick(): void {
    if (this.isImporting()) {
      return;
    }
    this.jsonFileInput()?.nativeElement.click();
  }

  protected onFileSelected(event: Event): void {
    const inputElement = event.target as HTMLInputElement | null;
    const selectedFile = inputElement?.files?.[0];
    if (selectedFile) {
      this.importJsonFile.emit(selectedFile);
    }
    if (inputElement) {
      inputElement.value = '';
    }
  }

  private joinSpeech(...parts: Array<string | null | undefined>): string {
    return parts
      .map((part) => part?.replace(/\s+/g, ' ').trim() ?? '')
      .filter((part) => part.length > 0)
      .join('. ');
  }
}
