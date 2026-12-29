import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  OnInit,
  afterNextRender,
  computed,
  effect,
  inject,
  linkedSignal,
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
import {
  CHECKLIST_CATALOG_DEFAULT_REQUEST,
  DEFAULT_CHECKLIST_CHROME_PREFERENCES,
  USER_PREFERENCES_REPOSITORY_TOKEN,
} from '../../../../core/repositories';
import { buildCatalogRequestForVersion } from '../../../../core/utils/checklist-version.helper';
import { APP_ROUTE_COMMANDS } from '../../../../core/routes';
import {
  AccessibilityService,
  ChecklistAutosaveService,
  ChecklistStateService,
  I18nService,
  QuestionTextService,
  TelemetryService,
  UiFeedbackHostService,
  ChecklistCatalogService,
} from '../../../../core/services';
import { ChecklistHeaderComponent, ChecklistHeaderLabels } from '../../components/checklist-header';
import {
  ChecklistCategoriesSectionComponent,
  ChecklistCategoriesSectionLabels,
} from '../../components/checklist-categories-section';
import {
  ChecklistLegendSectionComponent,
  ChecklistLegendSectionLabels,
} from '../../components/checklist-legend-section';
import {
  ChecklistProgressBarComponent,
  ChecklistProgressBarLabels,
} from '../../components/checklist-progress-bar';
import {
  ChecklistViewSectionComponent,
  ChecklistViewSectionLabels,
} from '../../components/checklist-view-section';
import { ScrollPositionDirective } from '../../../../shared/directives';
import { isDualRoleScaleItem } from '../../utils/checklist-view.helpers';
import { SkipQuestionLinkTexts } from '../../../../shared/components';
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
import { ChecklistVersionType } from '../../../../core/models/enums';
import { ItemAnswerChange } from '../../utils/group-skip';

/** Contêiner inteligente da página de checklist: carrega o schema, alterna os modos stepper/clássico/completo, aplica a localização e coordena a navegação. */
@Component({
  selector: 'app-checklist-page',
  imports: [
    MatButtonModule,
    ChecklistHeaderComponent,
    ChecklistCategoriesSectionComponent,
    ChecklistLegendSectionComponent,
    ChecklistProgressBarComponent,
    ChecklistViewSectionComponent,
    ChecklistStepRailComponent,
    ChecklistStepperComponent,
    ClassicKinkSheetComponent,
    FullViewCategoryNavComponent,
    FullViewContainerComponent,
    QuickFillWizardModalComponent,
    ScrollPositionDirective,
  ],
  templateUrl: './checklist-page.component.html',
  styleUrl: './checklist-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChecklistPageComponent implements OnInit {
  private readonly checklistCatalog = inject(ChecklistCatalogService);
  private readonly catalogRequest = inject(CHECKLIST_CATALOG_DEFAULT_REQUEST);
  protected readonly checklistState = inject(ChecklistStateService);
  protected readonly autosave = inject(ChecklistAutosaveService);
  protected readonly i18n = inject(I18nService);
  private readonly questionText = inject(QuestionTextService);
  private readonly accessibility = inject(AccessibilityService);
  private readonly feedbackHost = inject(UiFeedbackHostService);
  private readonly telemetry = inject(TelemetryService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly userPreferences = inject(USER_PREFERENCES_REPOSITORY_TOKEN);
  /** Preferências dos painéis do escopo ativo, relidas (sem gravar) quando a conta muda. */
  private readonly savedChromePrefs = linkedSignal({
    source: this.userPreferences.preferenceScope,
    computation: () =>
      this.userPreferences.getChecklistChrome() ?? DEFAULT_CHECKLIST_CHROME_PREFERENCES,
  });

  /** Estado expandido da seção de modo de visualização, persistido no navegador. */
  protected readonly viewSectionExpanded = linkedSignal(
    () => this.savedChromePrefs().viewSectionExpanded,
  );
  /** Modo compacto da barra de progresso (inverso de `progressExpanded`), persistido no navegador. */
  protected readonly progressCompactMode = linkedSignal(
    () => !this.savedChromePrefs().progressExpanded,
  );
  /** Estado expandido da legenda da escala, persistido no navegador. */
  protected readonly legendExpanded = linkedSignal(() => this.savedChromePrefs().legendExpanded);

  /** Referência ao contêiner de conteúdo da página. */
  private readonly pageRoot = viewChild.required<ElementRef<HTMLElement>>('pageRoot');
  private readonly contentContainer = viewChild<ElementRef<HTMLElement>>('contentContainer');
  /** Referência ao stepper, quando renderizado. */
  protected readonly stepperRef = viewChild(ChecklistStepperComponent);
  /** Referência à visualização completa, quando renderizada. */
  protected readonly fullViewRef = viewChild(FullViewContainerComponent);
  private readonly quickFillRef = viewChild(QuickFillWizardModalComponent);
  /** Assinatura da carga do schema em andamento, cancelada ao recarregar. */
  private loadSubscription: Subscription | null = null;

  /** Indica se o schema está sendo carregado. */
  private readonly isLoading = signal<boolean>(true);
  /** Indica falha na carga do schema. */
  protected readonly loadError = signal<boolean>(false);
  /** Indica se o passo final de revisão do stepper está ativo. */
  private readonly reviewStepActive = signal<boolean>(false);
  /** Painel de revisão sobre o modo atual (não troca o viewMode). */
  protected readonly reviewPanelActive = signal<boolean>(false);
  /** Estado anterior de conclusão, usado para anunciar a conclusão uma única vez. */
  private wasChecklistComplete = false;
  /** Evita reabrir a revisão final enquanto o usuário navega o stepper nesta sessão de modo. */
  private hasStepperUserNavigated = false;
  /** Modo de visualização da sessão atual do stepper, para reiniciar a navegação ao trocar de modo. */
  private stepperSessionMode: ChecklistViewMode | null = null;
  /** Conjunto vazio de passos inválidos repassado à trilha de passos. */
  protected readonly emptyInvalidStepIds: ReadonlySet<string> = new Set();
  /** Edição de um catálogo sem `versionType`, para o template. */
  protected readonly minimalVersion = ChecklistVersionType.Minimal;

  /** Schema do checklist carregado no estado. */
  protected readonly schema = this.checklistState.schema;
  /** Grupos visíveis após busca e filtros. */
  protected readonly filteredGroups = this.checklistState.filteredGroups;
  /** Respostas atuais do checklist. */
  protected readonly answers = this.checklistState.answers;
  /** Modo de visualização ativo. */
  protected readonly viewMode = this.checklistState.viewMode;
  /** Texto da busca atual. */
  protected readonly searchQuery = this.checklistState.searchQuery;
  /** Total de itens respondidos. */
  protected readonly answeredCount = this.checklistState.answeredItemsCount;
  /** Total de itens do checklist. */
  protected readonly totalCount = this.checklistState.totalItemsCount;
  /** Percentual de progresso (0 a 100). */
  protected readonly progressPercentage = this.checklistState.progressPercentage;

  /** Indica se existe ao menos uma resposta. */
  protected readonly hasAnswers = computed<boolean>(() => Object.keys(this.answers()).length > 0);

  /** Indica se todos os itens foram respondidos. */
  protected readonly isChecklistComplete = computed<boolean>(
    () => this.totalCount() > 0 && this.answeredCount() >= this.totalCount(),
  );

  /** Indica se todos os grupos da visualização completa estão expandidos. */
  protected readonly areFullViewGroupsExpanded = computed<boolean>(() => {
    const groups = this.filteredGroups();
    const collapsed = this.fullViewRef()?.collapsedIds();
    if (!collapsed) {
      return true;
    }
    return groups.length > 0 && groups.every((group) => !collapsed.has(group.id));
  });

  /** Passo ativo do stepper (o índice após o último grupo é a revisão). */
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

  /** Quanto do conteúdo já passou pela tela (0 a 100), usado nos modos em que tudo fica numa página. */
  protected readonly scrollPosition = signal<number>(0);

  /**
   * Onde a pessoa está no checklist (0 a 100): a pergunta aberta no Preenchimento Rápido, a categoria aberta no Guiado e
   * a rolagem no Clássico e na Página Única. A barra recua ao voltar; o progresso não muda.
   */
  protected readonly positionPercentage = computed<number>(() => {
    if (this.reviewPanelActive()) {
      return 100;
    }
    switch (this.viewMode()) {
      case 'quick_fill':
        return this.quickFillRef()?.positionPercentage() ?? 100;
      case 'stepper':
        return this.stepperPosition();
      default:
        return this.scrollPosition();
    }
  });

  /** Perguntas até o fim da categoria aberta, em percentual; na revisão, 100. */
  private readonly stepperPosition = computed<number>(() => {
    const groups = this.filteredGroups();
    const count = (list: readonly GroupDefinition[]): number =>
      list.reduce((sum, group) => sum + group.items.length, 0);
    const total = count(groups);
    return total === 0 ? 100 : (count(groups.slice(0, this.activeStepperStep() + 1)) / total) * 100;
  });

  /** Textos do schema resolvidos para o idioma atual. */
  protected readonly resolvedTexts = computed<ResolvedPreviewTexts | null>(() => {
    const currentSchema = this.schema();
    this.i18n.currentLang();
    if (!currentSchema) {
      return null;
    }
    return this.i18n.buildResolvedPreviewTexts(currentSchema, '');
  });

  /** Rótulos traduzidos de cabeçalho da página. */
  protected readonly headerLabels = computed<ChecklistHeaderLabels>(() => {
    this.i18n.currentLang();
    return {
      title: this.translateWithFallback('navChecklist', 'Checklist'),
      subtitle: this.i18n.translateUi('subtitle'),
    };
  });

  /** Rótulos traduzidos de seção de modos de visualização. */
  protected readonly viewSectionLabels = computed<ChecklistViewSectionLabels>(() => {
    this.i18n.currentLang();
    return {
      title: this.translateWithFallback('headerControlsSection', 'Visualização'),
      showLabel: this.translateWithFallback('viewShow', 'Expandir visualização'),
      hideLabel: this.translateWithFallback('viewHide', 'Ocultar visualização'),
      quickFillMode: this.i18n.translateUi('quickFillButton'),
      stepperMode: this.translateWithFallback('stepperMode', 'Guiado (Passos)'),
      classicMode: this.translateWithFallback('classicMode', 'Modo Clássico'),
      fullMode: this.i18n.translateUi('fullMode'),
    };
  });

  /** Rótulos traduzidos de barra de progresso, que variam conforme o modo on-line ou local. */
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
      clearButton: this.translateWithFallback('clearAll', 'Apagar preenchimento'),
      autosaveToggleLabel: isOnline
        ? this.translateWithFallback('autosaveOnlineToggleLabel', 'Salvamento automático (on-line)')
        : this.translateWithFallback('autosaveToggleLabel', 'Salvamento automático'),
      autosaveCountdownLabel: this.translateWithFallback(
        'autosaveCountdownLabel',
        'Próximo salvamento automático',
      ),
      autosaveCountdownTooltip: this.translateWithFallback(
        'autosaveCountdownTooltip',
        'Próximo salvamento automático, se houver alteração',
      ),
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

  /** Rótulos traduzidos de seção de categorias. */
  protected readonly categoriesSectionLabels = computed<ChecklistCategoriesSectionLabels>(() => {
    this.i18n.currentLang();
    return {
      title: this.quickNavTitle(),
      showLabel: this.translateWithFallback('categoriesShow', 'Expandir categorias'),
      hideLabel: this.translateWithFallback('categoriesHide', 'Ocultar categorias'),
    };
  });

  /** Rótulos traduzidos de seção de legenda. */
  protected readonly legendSectionLabels = computed<ChecklistLegendSectionLabels>(() => {
    this.i18n.currentLang();
    return {
      title: this.i18n.translateUi('legendTitle'),
      showLabel: this.translateWithFallback('legendShow', 'Expandir legenda'),
      hideLabel: this.translateWithFallback('legendHide', 'Ocultar legenda'),
      // Na Simplificada a nota explica os três botões: Não, Talvez e Sim.
      curiousHint: this.translateWithFallback(
        this.checklistState.versionType() === ChecklistVersionType.Simplified
          ? 'legendSimplifiedHint'
          : 'legendCuriousHint',
        '',
      ),
    };
  });

  /** Na Simplificada, a legenda chama o nível 0 pelo nome do botão: "Pular". */
  protected readonly legendScaleLabels = computed<Readonly<Record<string, string>>>(() => {
    const scaleLabels = this.resolvedTexts()?.scales ?? {};
    return this.checklistState.versionType() === ChecklistVersionType.Simplified
      ? { ...scaleLabels, not_applicable: this.i18n.translateUi('questionSkip') }
      : scaleLabels;
  });

  /** Rótulo de expandir todas as categorias. */
  protected readonly expandAllLabel = computed<string>(() => {
    this.i18n.currentLang();
    return this.translateWithFallback('expandAllCategories', 'Expandir tudo');
  });

  /** Rótulo de recolher todas as categorias. */
  protected readonly collapseAllLabel = computed<string>(() => {
    this.i18n.currentLang();
    return this.translateWithFallback('collapseAllCategories', 'Recolher tudo');
  });

  /** Rótulo de expandir uma categoria. */
  protected readonly expandCategoryLabel = computed<string>(() => {
    this.i18n.currentLang();
    return this.translateWithFallback('expandCategory', 'Expandir categoria');
  });

  /** Rótulo de recolher uma categoria. */
  protected readonly collapseCategoryLabel = computed<string>(() => {
    this.i18n.currentLang();
    return this.translateWithFallback('collapseCategory', 'Recolher categoria');
  });

  /** Rótulos traduzidos de stepper. */
  protected readonly stepperLabels = computed<ChecklistStepperLabels>(() => {
    this.i18n.currentLang();
    return {
      modeTitle: this.translateWithFallback('stepperMode', 'Guiado (Passos)'),
      stepLabel: this.translateWithFallback('stepLabel', 'Passo'),
      stepOfLabel: this.translateWithFallback('stepOfLabel', 'de'),
      prevStep: this.translateWithFallback('prevStep', 'Passo Anterior'),
      nextStep: this.translateWithFallback('nextStep', 'Próximo Passo'),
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
      prefilledBadge: this.prefilledBadgeLabel(),
      prefilledBadgeAria: this.prefilledBadgeAriaLabel(),
      shortcutHint: this.translateWithFallback(
        'stepperShortcutHint',
        'Atalho: ← e → mudam de passo.',
      ),
    };
  });

  /** Texto do selo de resposta pré-preenchida do perfil. */
  protected readonly prefilledBadgeLabel = computed<string>(() => {
    this.i18n.currentLang();
    return this.translateWithFallback('prefilledBadge', 'Pré-preenchida do perfil');
  });

  /** Rótulo acessível do selo de resposta pré-preenchida. */
  protected readonly prefilledBadgeAriaLabel = computed<string>(() => {
    this.i18n.currentLang();
    return this.translateWithFallback(
      'prefilledBadgeAria',
      'Resposta pré-preenchida do seu perfil, ainda não revisada',
    );
  });

  /** Textos do Pular em grupo do Guiado: o alcance é o passo. */
  protected readonly stepSkipTexts = computed<SkipQuestionLinkTexts>(() =>
    this.groupSkipTexts('stepSkipHint'),
  );

  /** Textos do Pular em grupo do Clássico e da Página Única: o alcance são os grupos abertos. */
  protected readonly openGroupsSkipTexts = computed<SkipQuestionLinkTexts>(() =>
    this.groupSkipTexts('openGroupsSkipHint'),
  );

  /** Botão Pular em grupo com a dica do alcance informado. */
  private groupSkipTexts(hintKey: string): SkipQuestionLinkTexts {
    this.i18n.currentLang();
    return {
      skip: this.i18n.translateUi('questionSkip'),
      hint: this.i18n.translateUi(hintKey),
      skipped: this.i18n.translateUi('groupSkipClear'),
    };
  }

  /** Rótulos traduzidos de preenchimento rápido. */
  protected readonly quickFillLabels = computed<QuickFillLabels>(() => {
    this.i18n.currentLang();
    return {
      title: this.i18n.translateUi('quickFillTitle'),
      prev: this.i18n.translateUi('quickFillPrev'),
      next: this.i18n.translateUi('quickFillNext'),
      clearKey: this.i18n.translateUi('quickFillClearKey'),
      shortcutHint: this.i18n.translateUi('quickFillShortcutHint'),
      choiceHint: this.i18n.translateUi('quickFillChoiceHint'),
      multipleHint: this.i18n.translateUi('quickFillMultipleHint'),
      textHint: this.i18n.translateUi('quickFillTextHint'),
      empty: this.i18n.translateUi('quickFillEmpty'),
      close: this.i18n.translateUi('quickFillClose'),
      nextBlocked: this.i18n.translateUi('quickFillNextBlocked'),
      incompleteAlert: this.i18n.translateUi('quickFillIncompleteAlert'),
      singleRole: this.i18n.translateUi('quickFillSingleRole'),
      answered: this.i18n.translateUi('quickFillAnswered'),
      pending: this.i18n.translateUi('quickFillPending'),
      change: this.i18n.translateUi('quickFillChange'),
      answer: this.i18n.translateUi('quickFillAnswer'),
      sameAnswer: this.i18n.translateUi('quickFillSameAnswer'),
      sameAnswerConfirmTitle: this.i18n.translateUi('quickFillSameAnswerConfirmTitle'),
      sameAnswerConfirmMessage: this.i18n.translateUi('quickFillSameAnswerConfirmMessage'),
      sameAnswerFillMessage: this.i18n.translateUi('quickFillSameAnswerFillMessage'),
      sameAnswerConfirmYes: this.i18n.translateUi('quickFillSameAnswerConfirmYes'),
      clear: this.i18n.translateUi('quickFillClear'),
      clearConfirmTitle: this.i18n.translateUi('quickFillClearConfirmTitle'),
      clearConfirmMessage: this.i18n.translateUi('quickFillClearConfirmMessage'),
      clearConfirmYes: this.i18n.translateUi('quickFillClearConfirmYes'),
      roleMissing: this.i18n.translateUi('quickFillRoleMissing'),
      dualHint: this.i18n.translateUi('quickFillDualHint'),
      dualHintWithoutSame: this.i18n.translateUi('quickFillDualHintWithoutSame'),
      dualHintSimplified: this.i18n.translateUi('quickFillDualHintSimplified'),
      shortcutHintSimplified: this.i18n.translateUi('quickFillShortcutHintSimplified'),
      questionSkip: this.i18n.translateUi('questionSkip'),
      questionSkipHint: this.i18n.translateUi('quickFillSkipHint'),
      questionSkipped: this.i18n.translateUi('questionSkipped'),
      info: this.i18n.translateUi('notificationTitleInfo'),
      prefilledBadge: this.prefilledBadgeLabel(),
      prefilledBadgeAria: this.prefilledBadgeAriaLabel(),
    };
  });

  /** Dica de uso da visualização clássica. */
  protected readonly classicHint = computed<string>(() => {
    this.i18n.currentLang();
    return this.translateWithFallback(
      'classicSheetHint',
      'Visualização clássica em blocos por categoria: clique nos círculos para marcar ou desmarcar cada escala.',
    );
  });

  /** Rótulo do botão de voltar à seleção de modos do checklist. */
  protected readonly backToChecklistModesLabel = computed<string>(() => {
    this.i18n.currentLang();
    return this.translateWithFallback('backToChecklistModes', 'Voltar ao Checklist');
  });

  /** Rótulo do botão de finalizar e exportar. */
  protected readonly finishLabel = computed<string>(() => {
    this.i18n.currentLang();
    return this.i18n.translateUi('finishAndExport');
  });

  /** Textos do banner de conclusão do checklist. */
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

  /** Mensagem de nenhum resultado para os filtros. */
  protected readonly noResultsText = computed<string>(() => {
    this.i18n.currentLang();
    return this.i18n.translateUi('noResults');
  });

  /** Placeholder do campo de texto livre ("outro"). */
  protected readonly otherPlaceholder = computed<string>(() => {
    this.i18n.currentLang();
    return this.i18n.translateUi('otherOptionPlaceholder');
  });

  /** Título da navegação rápida por categorias. */
  protected readonly quickNavTitle = computed<string>(() => {
    this.i18n.currentLang();
    return this.i18n.translateUi('quickNavTitle');
  });

  /** Mensagem de erro na carga do schema. */
  protected readonly loadingErrorText = computed<string>(() => {
    this.i18n.currentLang();
    return this.i18n.translateUi('loadingError');
  });

  /** Rótulo do botão de tentar novamente. */
  protected readonly retryLabel = computed<string>(() => {
    this.i18n.currentLang();
    return this.i18n.translateUi('retry');
  });

  /** Mensagem exibida durante a carga do schema. */
  protected readonly loadingSchemaLabel = computed<string>(() => {
    this.i18n.currentLang();
    return this.i18n.translateUi('loadingSchema');
  });

  /** Aviso de que as respostas da conta não puderam ser carregadas. */
  protected readonly accountLoadErrorText = computed<string>(() => {
    this.i18n.currentLang();
    return this.i18n.translateUi('accountLoadError');
  });

  /** Rótulo acessível do botão de leitura em voz alta. */
  protected readonly readAloudLabel = computed<string>(() => {
    this.i18n.currentLang();
    return this.translateWithFallback('accessibilityReadAloudItem', 'Ouvir leitura deste item');
  });

  /** Texto de status do salvamento automático (salvando, erro, desativado ou horário do último salvamento). */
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

  /**
   * Registra os efeitos que indexam rótulos para busca, anunciam a conclusão do checklist
   * e abrem a revisão final no stepper quando o checklist já chega completo.
   */
  constructor() {
    effect(() => {
      const currentSchema = this.schema();
      this.i18n.currentLang();
      if (!currentSchema) {
        return;
      }

      const labels: Record<string, string> = {};
      for (const group of currentSchema.groups) {
        const groupTitle = this.questionText.groupTitle(group);
        for (const item of group.items) {
          labels[item.id] = `${this.questionText.questionLabel(item)} ${groupTitle}`.trim();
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

  /** Inicia o autosave e carrega o schema, a menos que o estado já o possua. */
  ngOnInit(): void {
    this.autosave.start(this.destroyRef);
    if (this.checklistState.schema() !== null) {
      this.isLoading.set(false);
      this.loadError.set(false);
      return;
    }
    this.loadSchema();
  }

  /** Carrega o schema do catálogo e inicializa o estado, sinalizando falhas. */
  protected loadSchema(): void {
    this.loadSubscription?.unsubscribe();
    this.isLoading.set(true);
    this.loadError.set(false);

    this.loadSubscription = this.checklistCatalog
      .load(buildCatalogRequestForVersion(this.catalogRequest, this.checklistState.versionType()))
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

  /** Consulta a conta de novo depois de uma falha. */
  protected onRetryAccountLoad(): void {
    // O botão sai da tela com o carregamento; o foco vai para o contêiner da página, que permanece.
    this.pageRoot().nativeElement.focus({ preventScroll: true });
    void this.autosave.restoreFromAutosave();
  }

  /** Salva imediatamente e anuncia o resultado (sucesso ou erro on-line) por acessibilidade. */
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
          : this.translateWithFallback('autosaveSavedNow', 'Respostas salvas neste aparelho.'),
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

  /** Troca o modo de visualização, reinicia a revisão e registra a telemetria. */
  protected onViewModeChange(mode: ChecklistViewMode): void {
    this.hasStepperUserNavigated = false;
    this.reviewStepActive.set(false);
    this.reviewPanelActive.set(false);
    this.checklistState.setViewMode(mode);
    this.telemetry.trackEvent('checklist_mode_selected', { mode, source: 'toolbar' });
  }

  /** Depois de escolher o Preenchimento Rápido com ponteiro, as setas devem agir no assistente, não no seletor. */
  protected onQuickFillPointerSelected(): void {
    afterNextRender(() => this.quickFillRef()?.focusQuestion(), { injector: this.injector });
  }

  /** Atualiza e persiste o estado expandido/oculto da seção de modo de visualização. */
  protected onViewSectionExpandedChange(expanded: boolean): void {
    this.viewSectionExpanded.set(expanded);
    this.persistChecklistChromePreferences();
  }

  /** Atualiza e persiste o estado compacto/expandido da barra de progresso. */
  protected onProgressCompactModeChange(compact: boolean): void {
    this.progressCompactMode.set(compact);
    this.persistChecklistChromePreferences();
  }

  /** Atualiza e persiste o estado expandido/oculto da legenda da escala. */
  protected onLegendExpandedChange(expanded: boolean): void {
    this.legendExpanded.set(expanded);
    this.persistChecklistChromePreferences();
  }

  private persistChecklistChromePreferences(): void {
    this.userPreferences.saveChecklistChrome({
      viewSectionExpanded: this.viewSectionExpanded(),
      progressExpanded: !this.progressCompactMode(),
      legendExpanded: this.legendExpanded(),
    });
  }

  /** Abre a revisão sobre o modo atual (no stepper, vai ao passo final) e registra a telemetria. */
  protected onReviewChecklist(): void {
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

  /** Fecha o painel de revisão quando o usuário volta a um passo de categoria. */
  protected onReviewPanelStepChange(stepIndex: number): void {
    if (stepIndex < this.filteredGroups().length) {
      this.reviewPanelActive.set(false);
    }
  }

  /** Navega de volta à seleção de modos do checklist. */
  protected onBackToModeSelector(): void {
    void this.router.navigate(APP_ROUTE_COMMANDS.checklist);
  }

  /** Aplica a busca e encerra a revisão ativa. */
  protected onSearchQueryChange(query: string): void {
    this.hasStepperUserNavigated = true;
    this.reviewStepActive.set(false);
    this.reviewPanelActive.set(false);
    this.checklistState.setSearchQuery(query);
  }

  /** Atualiza o passo ativo, anuncia o título da categoria ou da revisão e rola ao topo. */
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
      this.accessibility.announce(this.questionText.groupTitle(group), false);
    }
    this.scrollToContentTop();
  }

  /** Marca os itens pré-preenchidos como revisados. */
  protected onItemsReviewed(itemIds: readonly string[]): void {
    this.checklistState.markItemsReviewed(itemIds);
  }

  /** Grava o lote do Pular em grupo de uma vez e faz um único anúncio. */
  protected onAnswersChange(changes: readonly ItemAnswerChange[]): void {
    this.checklistState.setItemAnswers(changes);
    if (this.accessibility.audioAssistEnabled() || this.accessibility.visualCaptionsEnabled()) {
      const isClear = changes.every((change) => change.patch.primaryScale === undefined);
      this.accessibility.announce(
        this.i18n.translateUi(isClear ? 'groupSkipCleared' : 'groupSkipApplied', {
          count: changes.length,
        }),
      );
    }
  }

  /** Grava a resposta do item e anuncia o valor escolhido quando recursos de áudio ou legenda estão ativos. */
  protected onAnswerChange(
    event: { itemId: string; patch: Partial<ItemResponseValue> },
    fromQuickFill = false,
  ): void {
    this.checklistState.setItemAnswer(event.itemId, event.patch);
    if (this.accessibility.audioAssistEnabled() || this.accessibility.visualCaptionsEnabled()) {
      this.accessibility.announce(this.describeAnswer(event.itemId, event.patch, fromQuickFill));
    }
  }

  /**
   * Texto do anúncio. Com dois papéis, diz o papel de cada escala alterada (ou que falta responder); no Preenchimento
   * Rápido a pergunta não é repetida. O 0 é uma resposta válida.
   */
  private describeAnswer(
    itemId: string,
    patch: Partial<ItemResponseValue>,
    fromQuickFill: boolean,
  ): string {
    const group = this.schema()?.groups.find((candidate) =>
      candidate.items.some((item) => item.id === itemId),
    );
    const item = group?.items.find((candidate) => candidate.id === itemId);
    const label = this.questionText.questionLabel(item ?? itemId);
    const fields = (['primaryScale', 'secondaryScale'] as const).filter((field) => field in patch);

    if (group && item && fields.length > 0 && isDualRoleScaleItem(group, item)) {
      const roles = this.i18n.getRoleLabels(item.rolePairId ?? group.rolePairId);
      const answers = fields
        .map((field) => {
          const role =
            field === 'primaryScale' ? roles.primary : (roles.secondary ?? roles.primary);
          const scaleId = patch[field];
          const value =
            scaleId === undefined
              ? this.translateWithFallback('quickFillPending', 'Falta responder')
              : this.i18n.getScaleLabel(scaleId, this.schema());
          return `${role}: ${value}`;
        })
        .join('. ');
      return fromQuickFill ? answers : `${label}, ${answers}`;
    }

    const scaleId = patch.primaryScale ?? patch.secondaryScale;
    const valueText = scaleId === undefined ? '' : this.i18n.getScaleLabel(scaleId, this.schema());
    return valueText.length > 0 ? `${label}: ${valueText}` : label;
  }

  /** Lê em voz alta o item (rótulo, ajuda e escalas respondidas). */
  protected onReadItemAloud(item: ItemDefinition): void {
    const label = this.questionText.questionLabel(item);
    const tooltip = this.questionText.questionHelp(item);
    const answer = this.answers()[item.id];
    const parts = [label];
    if (tooltip.length > 0) {
      parts.push(tooltip);
    }
    if (answer?.primaryScale !== undefined) {
      parts.push(this.i18n.getScaleLabel(answer.primaryScale, this.schema()));
    }
    if (answer?.secondaryScale !== undefined) {
      parts.push(this.i18n.getScaleLabel(answer.secondaryScale, this.schema()));
    }
    this.accessibility.speak(parts.join('. '), { force: true });
  }

  /** Lê em voz alta o grupo (título, descrição e rótulos dos itens). */
  protected onReadGroupAloud(group: GroupDefinition): void {
    const title = this.questionText.groupTitle(group);
    const description = this.questionText.groupDescription(group);
    const itemLabels = group.items.map((item) => this.questionText.questionLabel(item));
    const parts = [title, description, ...itemLabels].filter(
      (part) => typeof part === 'string' && part.trim().length > 0,
    );
    this.accessibility.speak(parts.join('. '), { force: true });
  }

  /** Lê em voz alta um texto livre. */
  protected onReadTextAloud(text: string): void {
    this.accessibility.speak(text, { force: true });
  }

  /** Confirma e apaga todas as respostas, limpando o autosave e registrando a telemetria. */
  protected onClearAll(): void {
    this.feedbackHost
      .confirm({
        title: this.i18n.translateUi('clearConfirmTitle'),
        message: this.i18n.translateUi('clearConfirmMessage'),
        icon: 'fa-solid fa-triangle-exclamation',
        confirmLabel: this.translateWithFallback('clearConfirmYes', 'Sim, apagar'),
        cancelLabel: this.i18n.translateUi('confirmNo'),
        danger: true,
      })
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe((confirmed) => {
        if (!confirmed) {
          return;
        }
        void this.clearAllAnswers();
      });
  }

  /** Limpa tudo pelo autosave; a tela só é zerada e o sucesso só é anunciado quando a exclusão é confirmada. */
  private async clearAllAnswers(): Promise<void> {
    const clearedCount = this.checklistState.answeredItemsCount();
    if (!(await this.autosave.clearAutosave())) {
      this.feedbackHost.error(
        this.translateWithFallback(
          'clearError',
          'Não foi possível apagar agora. Suas respostas continuam aqui; tente de novo.',
        ),
      );
      return;
    }
    this.userPreferences.clearEditionChoice();
    this.hasStepperUserNavigated = false;
    this.reviewStepActive.set(false);
    this.reviewPanelActive.set(false);
    this.telemetry.trackEvent('checklist_cleared', { answeredCount: clearedCount });
    this.accessibility.announce(
      this.translateWithFallback('accessibilityClearedStatus', 'Todas as respostas foram limpas.'),
    );
  }

  /** Ativa ou desativa o salvamento automático. */
  protected onAutosaveEnabledChange(enabled: boolean): void {
    this.autosave.setEnabled(enabled);
  }

  /** Salva, se houver respostas, e navega para a exportação. */
  protected onFinishChecklist(): void {
    if (this.hasAnswers()) {
      void this.autosave.saveNow();
    }
    void this.router.navigate(APP_ROUTE_COMMANDS.checklistExport);
  }

  /** Traduz a chave de UI, usando o texto de fallback quando a chave não existe. */
  private translateWithFallback(key: string, fallback: string): string {
    const resolved = this.i18n.translateUi(key);
    return resolved === `ui.${key}` ? fallback : resolved;
  }

  /** Formata o horário do último salvamento no idioma atual (hora e minuto). */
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

  /** Rola suavemente ao topo da página, ignorando ambientes sem suporte. */
  private scrollToContentTop(): void {
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      try {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch {
        // Ignora window.scrollTo não implementado em ambientes de teste sem navegador.
      }
    }
  }
}
