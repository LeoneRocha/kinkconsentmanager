import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { Router } from '@angular/router';
import { Subscription, take } from 'rxjs';
import {
  ChecklistViewMode,
  GroupDefinition,
  ItemDefinition,
  ItemResponseValue,
  ResolvedPreviewTexts,
  SupportedLanguage,
} from '../../../../core/models';
import { SCHEMA_REPOSITORY_TOKEN } from '../../../../core/repositories';
import { APP_ROUTE_COMMANDS } from '../../../../core/routes';
import {
  AccessibilityService,
  ChecklistAutosaveService,
  ChecklistStateService,
  I18nService,
  TelemetryService,
  UiFeedbackHostService,
} from '../../../../core/services';
import { ChecklistHeaderComponent, ChecklistHeaderLabels } from '../../components/checklist-header';
import {
  ChecklistLegendSectionComponent,
  ChecklistLegendSectionLabels,
} from '../../components/checklist-legend-section';
import {
  ChecklistProgressBarComponent,
  ChecklistProgressBarLabels,
} from '../../components/checklist-progress-bar';
import {
  ChecklistStepRailComponent,
  ChecklistStepperComponent,
  ChecklistStepperLabels,
} from '../../components/checklist-stepper';
import { ClassicKinkSheetComponent } from '../../components/classic-kink-sheet';
import {
  FullViewCategoryNavComponent,
  FullViewContainerComponent,
} from '../../components/full-view-container';
import {
  QuickFillLabels,
  QuickFillWizardModalComponent,
} from '../../components/quick-fill-wizard-modal';

/**
 * Smart container coordinating checklist schema loading, stepper/classic/full view modes, localization, and navigation.
 */
@Component({
  selector: 'app-checklist-page',
  imports: [
    MatButtonModule,
    ChecklistHeaderComponent,
    ChecklistLegendSectionComponent,
    ChecklistProgressBarComponent,
    ChecklistStepRailComponent,
    ChecklistStepperComponent,
    ClassicKinkSheetComponent,
    FullViewCategoryNavComponent,
    FullViewContainerComponent,
    QuickFillWizardModalComponent,
  ],
  templateUrl: './checklist-page.component.html',
  styleUrl: './checklist-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChecklistPageComponent implements OnInit {
  private readonly schemaRepository = inject(SCHEMA_REPOSITORY_TOKEN);
  protected readonly checklistState = inject(ChecklistStateService);
  protected readonly autosave = inject(ChecklistAutosaveService);
  protected readonly i18n = inject(I18nService);
  private readonly accessibility = inject(AccessibilityService);
  private readonly feedbackHost = inject(UiFeedbackHostService);
  private readonly telemetry = inject(TelemetryService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  private readonly contentContainer = viewChild<ElementRef<HTMLElement>>('contentContainer');
  protected readonly stepperRef = viewChild(ChecklistStepperComponent);
  protected readonly fullViewRef = viewChild(FullViewContainerComponent);
  private loadSubscription: Subscription | null = null;

  private readonly isLoading = signal<boolean>(true);
  protected readonly loadError = signal<boolean>(false);
  private readonly reviewStepActive = signal<boolean>(false);
  /** Painel de revisão sobre o modo atual (não troca o viewMode). */
  protected readonly reviewPanelActive = signal<boolean>(false);
  private wasChecklistComplete = false;
  /** Evita reabrir a revisão final enquanto o usuário navega o stepper nesta sessão de modo. */
  private hasStepperUserNavigated = false;
  private stepperSessionMode: ChecklistViewMode | null = null;
  protected readonly emptyInvalidStepIds: ReadonlySet<string> = new Set();

  protected readonly schema = this.checklistState.schema;
  protected readonly filteredGroups = this.checklistState.filteredGroups;
  protected readonly answers = this.checklistState.answers;
  protected readonly viewMode = this.checklistState.viewMode;
  protected readonly searchQuery = this.checklistState.searchQuery;
  protected readonly onlyUnanswered = this.checklistState.onlyUnanswered;
  protected readonly answeredCount = this.checklistState.answeredItemsCount;
  protected readonly totalCount = this.checklistState.totalItemsCount;
  protected readonly progressPercentage = this.checklistState.progressPercentage;

  protected readonly hasAnswers = computed<boolean>(() => Object.keys(this.answers()).length > 0);

  protected readonly isChecklistComplete = computed<boolean>(
    () => this.totalCount() > 0 && this.answeredCount() >= this.totalCount(),
  );

  protected readonly areFullViewGroupsExpanded = computed<boolean>(() => {
    const groups = this.filteredGroups();
    const collapsed = this.fullViewRef()?.collapsedIds();
    if (!collapsed) {
      return true;
    }
    return groups.length > 0 && groups.every((group) => !collapsed.has(group.id));
  });

  protected readonly activeStepperStep = computed<number>(() => {
    const groups = this.filteredGroups();
    if (groups.length === 0) {
      return 0;
    }
    if (this.reviewStepActive()) {
      return groups.length;
    }
    return Math.min(this.checklistState.activeCategoryIndex(), groups.length - 1);
  });

  protected readonly resolvedTexts = computed<ResolvedPreviewTexts | null>(() => {
    const currentSchema = this.schema();
    this.i18n.currentLang();
    if (!currentSchema) {
      return null;
    }
    return this.i18n.buildResolvedPreviewTexts(currentSchema, '');
  });

  protected readonly headerLabels = computed<ChecklistHeaderLabels>(() => {
    this.i18n.currentLang();
    return {
      title: this.translateWithFallback('navChecklist', 'Checklist'),
      subtitle: this.i18n.translateUi('subtitle'),
      languageLabel: this.i18n.translateUi('languageLabel'),
      accordionMode: this.i18n.translateUi('accordionMode'),
      stepperMode: this.translateWithFallback('stepperMode', 'Guiado (Passos)'),
      classicMode: this.translateWithFallback('classicMode', 'Modo Clássico'),
      fullMode: this.i18n.translateUi('fullMode'),
      quickFillButton: this.i18n.translateUi('quickFillButton'),
      searchPlaceholder: this.i18n.translateUi('searchPlaceholder'),
      onlyUnanswered: this.i18n.translateUi('onlyUnanswered'),
      clearAll: this.i18n.translateUi('clearAll'),
      legendTitle: this.i18n.translateUi('legendTitle'),
      clearSearch: this.i18n.translateUi('clearSelection'),
      controlsSectionTitle: this.translateWithFallback(
        'headerControlsSection',
        'Visualização, Filtros e Ações',
      ),
      hideHeaderLabel: this.translateWithFallback('headerHide', 'Ocultar detalhes'),
      showHeaderLabel: this.translateWithFallback('headerShow', 'Expandir detalhes e opções'),
      hideHeaderAriaLabel: this.translateWithFallback(
        'headerHideAriaLabel',
        'Ocultar detalhes e opções do checklist',
      ),
      showHeaderAriaLabel: this.translateWithFallback(
        'headerShowAriaLabel',
        'Expandir detalhes e opções do checklist',
      ),
    };
  });

  protected readonly progressBarLabels = computed<ChecklistProgressBarLabels>(() => {
    this.i18n.currentLang();
    const isOnline = this.autosave.isOnlineMode();
    return {
      progressLabel: this.i18n.translateUi('progressLabel'),
      saveButton: this.translateWithFallback('saveButton', 'Salvar'),
      saveNowTooltip: isOnline
        ? this.translateWithFallback('autosaveOnlineSaveNow', 'Salvar agora (on-line)')
        : this.translateWithFallback('autosaveSaveNow', 'Salvar agora'),
      exportButton: this.i18n.translateUi('navExport'),
      autosaveToggleLabel: isOnline
        ? this.translateWithFallback('autosaveOnlineToggleLabel', 'Salvamento automático (on-line)')
        : this.translateWithFallback('autosaveToggleLabel', 'Salvamento automático'),
      compactEnableLabel: this.translateWithFallback(
        'progressCompactEnable',
        'Ocultar detalhes do progresso',
      ),
      compactDisableLabel: this.translateWithFallback(
        'progressCompactDisable',
        'Expandir detalhes do progresso',
      ),
    };
  });

  protected readonly legendSectionLabels = computed<ChecklistLegendSectionLabels>(() => {
    this.i18n.currentLang();
    return {
      title: this.i18n.translateUi('legendTitle'),
      showLabel: this.translateWithFallback('legendShow', 'Expandir legenda'),
      hideLabel: this.translateWithFallback('legendHide', 'Ocultar legenda'),
    };
  });

  protected readonly expandAllLabel = computed<string>(() => {
    this.i18n.currentLang();
    return this.translateWithFallback('expandAllCategories', 'Expandir tudo');
  });

  protected readonly collapseAllLabel = computed<string>(() => {
    this.i18n.currentLang();
    return this.translateWithFallback('collapseAllCategories', 'Recolher tudo');
  });

  protected readonly expandCategoryLabel = computed<string>(() => {
    this.i18n.currentLang();
    return this.translateWithFallback('expandCategory', 'Expandir categoria');
  });

  protected readonly collapseCategoryLabel = computed<string>(() => {
    this.i18n.currentLang();
    return this.translateWithFallback('collapseCategory', 'Recolher categoria');
  });

  protected readonly stepperLabels = computed<ChecklistStepperLabels>(() => {
    this.i18n.currentLang();
    return {
      modeTitle: this.translateWithFallback('stepperMode', 'Guiado (Passos)'),
      stepLabel: this.translateWithFallback('stepLabel', 'Passo'),
      stepOfLabel: this.translateWithFallback('stepOfLabel', 'de'),
      prevStep: this.translateWithFallback('prevStep', 'Passo Anterior'),
      nextStep: this.translateWithFallback('nextStep', 'Próximo Passo'),
      goToReview: this.translateWithFallback('goToReview', 'Ir para Revisão'),
      reviewTitle: this.translateWithFallback('reviewStepTitle', 'Revisão Final'),
      reviewSubtitle: this.translateWithFallback(
        'reviewStepSubtitle',
        'Todas as categorias estão abertas abaixo para revisão rápida. Você pode recolher ou expandir cada bloco e ajustar qualquer resposta antes de exportar.',
      ),
      expandAll: this.expandAllLabel(),
      collapseAll: this.collapseAllLabel(),
      expandCategory: this.expandCategoryLabel(),
      collapseCategory: this.collapseCategoryLabel(),
      finish: this.finishLabel(),
      otherPlaceholder: this.otherPlaceholder(),
      noResults: this.noResultsText(),
      readAloud: this.readAloudLabel(),
      stepIncompleteAlert: this.translateWithFallback(
        'stepIncompleteAlert',
        'Preencha todos os itens deste passo antes de avançar.',
      ),
    };
  });

  protected readonly quickFillLabels = computed<QuickFillLabels>(() => {
    this.i18n.currentLang();
    return {
      title: this.i18n.translateUi('quickFillTitle'),
      prev: this.i18n.translateUi('quickFillPrev'),
      next: this.i18n.translateUi('quickFillNext'),
      clearKey: this.i18n.translateUi('quickFillClearKey'),
      shortcutHint: this.i18n.translateUi('quickFillShortcutHint'),
      empty: this.i18n.translateUi('quickFillEmpty'),
      close: this.i18n.translateUi('quickFillClose'),
    };
  });

  protected readonly classicHint = computed<string>(() => {
    this.i18n.currentLang();
    return this.translateWithFallback(
      'classicSheetHint',
      'Visualização clássica em blocos por categoria: clique nos círculos para marcar ou desmarcar cada escala.',
    );
  });

  protected readonly backToChecklistModesLabel = computed<string>(() => {
    this.i18n.currentLang();
    return this.translateWithFallback('backToChecklistModes', 'Voltar ao Checklist');
  });

  protected readonly finishLabel = computed<string>(() => {
    this.i18n.currentLang();
    return this.i18n.translateUi('finishAndExport');
  });

  protected readonly completionLabels = computed<{
    title: string;
    message: string;
    reviewButton: string;
    exportButton: string;
  }>(() => {
    this.i18n.currentLang();
    return {
      title: this.translateWithFallback('checklistCompletedTitle', 'Checklist concluído!'),
      message: this.translateWithFallback(
        'checklistCompletedMessage',
        'Todas as questões visíveis foram respondidas. Você já pode revisar suas escolhas ou exportar seu resultado.',
      ),
      reviewButton: this.translateWithFallback('checklistCompletedReview', 'Revisar respostas'),
      exportButton: this.translateWithFallback('checklistCompletedExport', 'Exportar'),
    };
  });

  protected readonly noResultsText = computed<string>(() => {
    this.i18n.currentLang();
    return this.i18n.translateUi('noResults');
  });

  protected readonly otherPlaceholder = computed<string>(() => {
    this.i18n.currentLang();
    return this.i18n.translateUi('otherOptionPlaceholder');
  });

  protected readonly quickNavTitle = computed<string>(() => {
    this.i18n.currentLang();
    return this.i18n.translateUi('quickNavTitle');
  });

  protected readonly loadingErrorText = computed<string>(() => {
    this.i18n.currentLang();
    return this.i18n.translateUi('loadingError');
  });

  protected readonly retryLabel = computed<string>(() => {
    this.i18n.currentLang();
    return this.i18n.translateUi('retry');
  });

  protected readonly loadingSchemaLabel = computed<string>(() => {
    this.i18n.currentLang();
    return this.i18n.translateUi('loadingSchema');
  });

  protected readonly readAloudLabel = computed<string>(() => {
    this.i18n.currentLang();
    return this.translateWithFallback('accessibilityReadAloudItem', 'Ouvir leitura deste item');
  });

  protected readonly autosaveStatusText = computed<string>(() => {
    const lang = this.i18n.currentLang();
    const isOnline = this.autosave.isOnlineMode();

    if (this.autosave.isSaving()) {
      return isOnline
        ? this.translateWithFallback('autosaveOnlineSaving', 'Salvando preenchimento on-line...')
        : this.translateWithFallback('autosaveSaving', 'Salvando suas respostas...');
    }

    if (isOnline && this.autosave.syncError()) {
      return this.translateWithFallback(
        'autosaveOnlineError',
        'Não foi possível salvar on-line. Tente novamente.',
      );
    }

    const savedAt = this.autosave.lastAutosavedAt();
    if (!this.autosave.isEnabled()) {
      const disabledLabel = isOnline
        ? this.translateWithFallback(
            'autosaveOnlineDisabled',
            'Salvamento automático (on-line) desativado',
          )
        : this.translateWithFallback('autosaveDisabled', 'Salvamento automático desativado');
      return savedAt ? `${disabledLabel} • ${this.formatSavedTime(savedAt, lang)}` : disabledLabel;
    }

    if (savedAt) {
      const formattedTime = this.formatSavedTime(savedAt, lang);
      const prefix = isOnline
        ? this.translateWithFallback('autosaveOnlineSavedAt', 'Salvo on-line às')
        : this.translateWithFallback('autosaveSavedAt', 'Salvo automaticamente às');
      return `${prefix} ${formattedTime}`;
    }

    return isOnline
      ? this.translateWithFallback('autosaveOnlineActive', 'Salvamento on-line ativo')
      : this.translateWithFallback('autosaveActive', 'Salvamento automático ativo (a cada 1 min)');
  });

  constructor() {
    effect(() => {
      const currentSchema = this.schema();
      this.i18n.currentLang();
      if (!currentSchema) {
        return;
      }

      const labels: Record<string, string> = {};
      for (const group of currentSchema.groups) {
        const groupTitle = this.i18n.getGroupTitle(group.id);
        for (const item of group.items) {
          labels[item.id] = `${this.i18n.getItemLabel(item.id)} ${groupTitle}`.trim();
        }
      }

      untracked(() => {
        this.checklistState.setSearchableLabels(labels);
      });
    });

    effect(() => {
      const complete = this.isChecklistComplete();
      if (complete && !this.wasChecklistComplete) {
        this.wasChecklistComplete = true;
        const labels = untracked(() => this.completionLabels());
        untracked(() => {
          this.accessibility.announce(`${labels.title} ${labels.message}`, false);
        });
      } else if (!complete) {
        this.wasChecklistComplete = false;
      }
    });

    // Importado/online já 100% no modo guiado → abre a tela final de conclusão/revisão.
    effect(() => {
      const mode = this.viewMode();
      const complete = this.isChecklistComplete();
      const groups = this.filteredGroups();

      if (mode !== this.stepperSessionMode) {
        this.stepperSessionMode = mode;
        this.hasStepperUserNavigated = false;
      }

      if (mode !== 'stepper' || groups.length === 0 || !complete) {
        return;
      }

      if (
        !untracked(() => this.hasStepperUserNavigated) &&
        !untracked(() => this.reviewStepActive())
      ) {
        untracked(() => {
          this.reviewStepActive.set(true);
          this.checklistState.setActiveCategory(groups.length - 1);
        });
      }
    });
  }

  ngOnInit(): void {
    this.autosave.start(this.destroyRef);
    if (this.checklistState.schema() !== null) {
      this.isLoading.set(false);
      this.loadError.set(false);
      return;
    }
    this.loadSchema();
  }

  protected loadSchema(): void {
    this.loadSubscription?.unsubscribe();
    this.isLoading.set(true);
    this.loadError.set(false);

    this.loadSubscription = this.schemaRepository
      .getChecklistSchema('v1')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (loadedSchema) => {
          this.checklistState.initializeSchema(loadedSchema);
          this.isLoading.set(false);
          this.loadError.set(false);
        },
        error: () => {
          this.loadError.set(true);
          this.isLoading.set(false);
        },
      });
  }

  protected async onSaveNow(): Promise<void> {
    const isOnline = this.autosave.isOnlineMode();
    const saved = await this.autosave.saveNow();
    if (saved) {
      this.accessibility.announce(
        isOnline
          ? this.translateWithFallback(
              'autosaveOnlineSavedNow',
              'Preenchimento salvo on-line na sua conta.',
            )
          : this.translateWithFallback(
              'autosaveSavedNow',
              'Respostas salvas com segurança no seu aparelho.',
            ),
      );
    } else if (isOnline && this.autosave.syncError()) {
      this.accessibility.announce(
        this.translateWithFallback(
          'autosaveOnlineError',
          'Não foi possível salvar on-line. Tente novamente.',
        ),
      );
    }
  }

  protected onViewModeChange(mode: ChecklistViewMode): void {
    this.hasStepperUserNavigated = false;
    this.reviewStepActive.set(false);
    this.reviewPanelActive.set(false);
    this.checklistState.setViewMode(mode);
    this.telemetry.trackEvent('checklist_mode_selected', { mode, source: 'toolbar' });
  }

  protected onReviewChecklist(): void {
    if (this.onlyUnanswered()) {
      this.checklistState.setOnlyUnanswered(false);
    }
    if (this.searchQuery().trim().length > 0) {
      this.checklistState.setSearchQuery('');
    }
    this.telemetry.trackEvent('checklist_review_opened', {
      answeredCount: this.answeredCount(),
      totalCount: this.totalCount(),
      viewMode: this.viewMode(),
    });
    this.accessibility.announce(this.stepperLabels().reviewTitle, false);
    this.scrollToContentTop();

    // Revisão não é um modo: permanece no viewMode atual e só abre o painel de revisão.
    if (this.viewMode() === 'stepper') {
      this.reviewPanelActive.set(false);
      this.reviewStepActive.set(true);
      setTimeout(() => this.stepperRef()?.openReviewDetail());
      return;
    }

    this.reviewPanelActive.set(true);
  }

  protected onReviewPanelStepChange(stepIndex: number): void {
    if (stepIndex < this.filteredGroups().length) {
      this.reviewPanelActive.set(false);
    }
  }

  protected onBackToModeSelector(): void {
    void this.router.navigate(APP_ROUTE_COMMANDS.checklist);
  }

  protected onSearchQueryChange(query: string): void {
    this.hasStepperUserNavigated = true;
    this.reviewStepActive.set(false);
    this.reviewPanelActive.set(false);
    this.checklistState.setSearchQuery(query);
  }

  protected onOnlyUnansweredChange(enabled: boolean): void {
    this.hasStepperUserNavigated = true;
    this.reviewStepActive.set(false);
    this.reviewPanelActive.set(false);
    this.checklistState.setOnlyUnanswered(enabled);
  }

  protected onActiveStepChange(stepIndex: number): void {
    this.hasStepperUserNavigated = true;
    const groups = this.filteredGroups();
    if (groups.length > 0 && stepIndex >= groups.length) {
      this.reviewStepActive.set(true);
      this.accessibility.announce(this.stepperLabels().reviewTitle, false);
      this.scrollToContentTop();
      return;
    }

    this.reviewStepActive.set(false);
    this.checklistState.setActiveCategory(stepIndex);
    const group = groups[stepIndex];
    if (group) {
      this.accessibility.announce(this.i18n.getGroupTitle(group.id), false);
    }
    this.scrollToContentTop();
  }

  protected onAnswerChange(event: { itemId: string; patch: Partial<ItemResponseValue> }): void {
    this.checklistState.setItemAnswer(event.itemId, event.patch);
    if (this.accessibility.audioAssistEnabled() || this.accessibility.visualCaptionsEnabled()) {
      const label = this.i18n.getItemLabel(event.itemId);
      const scaleId = event.patch.primaryScale ?? event.patch.secondaryScale;
      const valueText = scaleId ? this.i18n.getScaleLabel(scaleId) : '';
      const message = valueText.length > 0 ? `${label}: ${valueText}` : label;
      this.accessibility.announce(message);
    }
  }

  protected onReadItemAloud(item: ItemDefinition): void {
    const label = this.i18n.getItemLabel(item.id);
    const tooltip = this.i18n.getItemTooltip(item.id);
    const answer = this.answers()[item.id];
    const parts = [label];
    if (tooltip.length > 0) {
      parts.push(tooltip);
    }
    if (answer?.primaryScale) {
      parts.push(this.i18n.getScaleLabel(answer.primaryScale));
    }
    if (answer?.secondaryScale) {
      parts.push(this.i18n.getScaleLabel(answer.secondaryScale));
    }
    this.accessibility.speak(parts.join('. '), { force: true });
  }

  protected onReadGroupAloud(group: GroupDefinition): void {
    const title = this.i18n.getGroupTitle(group.id);
    const description = this.i18n.getGroupDescription(group.id);
    const itemLabels = group.items.map((item) => this.i18n.getItemLabel(item.id));
    const parts = [title, description, ...itemLabels].filter(
      (part) => typeof part === 'string' && part.trim().length > 0,
    );
    this.accessibility.speak(parts.join('. '), { force: true });
  }

  protected onReadTextAloud(text: string): void {
    this.accessibility.speak(text, { force: true });
  }

  protected onClearAll(): void {
    this.feedbackHost
      .confirm({
        title: this.i18n.translateUi('clearConfirmTitle'),
        message: this.i18n.translateUi('clearConfirmMessage'),
        icon: 'fa-solid fa-triangle-exclamation',
        confirmLabel: this.i18n.translateUi('confirmYes'),
        cancelLabel: this.i18n.translateUi('confirmNo'),
        danger: true,
      })
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe((confirmed) => {
        if (!confirmed) {
          return;
        }
        const clearedCount = this.checklistState.answeredItemsCount();
        this.hasStepperUserNavigated = false;
        this.reviewStepActive.set(false);
        this.reviewPanelActive.set(false);
        this.checklistState.resetAllAnswers();
        void this.autosave.clearAutosave();
        this.telemetry.trackEvent('checklist_cleared', { answeredCount: clearedCount });
        this.accessibility.announce(
          this.translateWithFallback(
            'accessibilityClearedStatus',
            'Todas as respostas foram limpas.',
          ),
        );
      });
  }

  protected onAutosaveEnabledChange(enabled: boolean): void {
    this.autosave.setEnabled(enabled);
  }

  protected onFinishChecklist(): void {
    if (this.hasAnswers()) {
      void this.autosave.saveNow();
    }
    void this.router.navigate(APP_ROUTE_COMMANDS.checklistExport);
  }

  private translateWithFallback(key: string, fallback: string): string {
    const resolved = this.i18n.translateUi(key);
    return resolved === `ui.${key}` ? fallback : resolved;
  }

  private formatSavedTime(isoTimestamp: string, lang: SupportedLanguage): string {
    const parsed = new Date(isoTimestamp);
    if (Number.isNaN(parsed.getTime())) {
      return isoTimestamp;
    }
    try {
      return new Intl.DateTimeFormat(lang, {
        hour: '2-digit',
        minute: '2-digit',
      }).format(parsed);
    } catch {
      return parsed.toISOString().slice(11, 16);
    }
  }

  private scrollToContentTop(): void {
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      try {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch {
        // Ignore unimplemented window.scrollTo in non-browser DOM test environments.
      }
    }
  }
}
