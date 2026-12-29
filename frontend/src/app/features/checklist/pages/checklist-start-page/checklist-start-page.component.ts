import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  linkedSignal,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { Router } from '@angular/router';
import { Subscription, take } from 'rxjs';
import { UI_BEHAVIOR_CONFIG } from '../../../../core/config/ui-behavior.config';
import { ChecklistViewMode } from '../../../../core/models';
import { ChecklistVersionType } from '../../../../core/models/enums';
import {
  CHECKLIST_CATALOG_DEFAULT_REQUEST,
  USER_PREFERENCES_REPOSITORY_TOKEN,
} from '../../../../core/repositories';
import {
  buildCatalogRequestForVersion,
  CHECKLIST_FILLABLE_VERSIONS,
  isFillableVersion,
} from '../../../../core/utils/checklist-version.helper';
import { APP_ROUTE_COMMANDS } from '../../../../core/routes';
import {
  ChecklistAutosaveService,
  ChecklistEditionFlowService,
  CONTINUE_IN_MODE_KEYS,
  ChecklistSessionService,
  ChecklistStateService,
  DraftImportWorkerService,
  I18nService,
  TelemetryService,
  UiFeedbackHostService,
  ChecklistCatalogService,
} from '../../../../core/services';
import {
  ChecklistModeSelectorComponent,
  ChecklistModeSelectorLabels,
} from '../../components/checklist-mode-selector';
import {
  CHECKLIST_EDITION_TEXTS,
  ChecklistEditionOption,
  ChecklistEditionPickerComponent,
  editionNoteKey,
} from '../../components/checklist-edition-picker';

/**
 * Rota `/checklist`: tela inicial do formulário onde o usuário escolhe a edição (passo 1) e o modo de preenchimento
 * (passo 2) antes de seguir para `/checklist/fill`. O passo 0 permite restaurar um backup JSON sem conta
 * ou com a conta ainda sem respostas.
 */
/** Rótulo de "migrar e continuar" do botão expresso, por modo. */
const EXPRESS_MIGRATE_KEYS: Record<ChecklistViewMode, string> = {
  classic: 'modePickerExpressMigrateClassic',
  quick_fill: 'modePickerExpressMigrateQuickFill',
  stepper: 'modePickerExpressMigrateStepper',
  full: 'modePickerExpressMigrateFull',
};

@Component({
  selector: 'app-checklist-start-page',
  imports: [MatButtonModule, ChecklistEditionPickerComponent, ChecklistModeSelectorComponent],
  templateUrl: './checklist-start-page.component.html',
  styleUrl: './checklist-start-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [ChecklistEditionFlowService],
})
export class ChecklistStartPageComponent implements OnInit {
  private readonly checklistCatalog = inject(ChecklistCatalogService);
  private readonly catalogRequest = inject(CHECKLIST_CATALOG_DEFAULT_REQUEST);
  protected readonly checklistState = inject(ChecklistStateService);
  private readonly autosave = inject(ChecklistAutosaveService);
  private readonly checklistSession = inject(ChecklistSessionService);
  private readonly draftImportWorker = inject(DraftImportWorkerService);
  private readonly i18n = inject(I18nService);
  private readonly feedbackHost = inject(UiFeedbackHostService);
  private readonly flow = inject(ChecklistEditionFlowService);
  private readonly telemetry = inject(TelemetryService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly fillableVersions = inject(CHECKLIST_FILLABLE_VERSIONS);
  private readonly userPreferences = inject(USER_PREFERENCES_REPOSITORY_TOKEN);

  /** Edições com cartão (`checklistVersions.offered`), na ordem configurada. */
  private readonly offeredEditions = inject(UI_BEHAVIOR_CONFIG).checklistVersions.offered.filter(
    (edition) => isFillableVersion(edition, this.fillableVersions),
  );
  /** Total de perguntas de cada edição, pelo catálogo dela; ausente até carregar. */
  private readonly questionCounts = signal<Partial<Record<ChecklistVersionType, number>>>({});
  /** Escolha da pessoa: `undefined` antes de clicar (vale a edição em uso) e `null` depois de desmarcar. */
  private readonly chosenEdition = signal<ChecklistVersionType | null | undefined>(undefined);
  /** Escolha salva no aparelho, só entre as oferecidas; vale enquanto não há respostas nem clique na tela. */
  private readonly savedEdition = linkedSignal({
    source: this.userPreferences.preferenceScope,
    computation: () => this.readSavedEdition(),
  });
  /**
   * Modo do botão expresso: ao continuar ou migrar, o salvo com o preenchimento; senão, o sugerido para o aparelho.
   */
  protected readonly expressMode = computed<ChecklistViewMode>(() =>
    this.isUpgradeChoice() || this.answeredCount() > 0
      ? this.flow.resumeMode()
      : this.flow.suggestedMode(),
  );

  /** Edições com cartão: as oferecidas e, se tiver conteúdo, a em uso, para nunca escondê-la. */
  private readonly visibleEditions = computed<readonly ChecklistVersionType[]>(() => {
    const current = this.checklistState.versionType();
    const hideCurrent =
      !this.checklistState.hasUserContent() ||
      this.offeredEditions.includes(current) ||
      !isFillableVersion(current, this.fillableVersions);
    return hideCurrent ? this.offeredEditions : [...this.offeredEditions, current];
  });

  /**
   * Edição que o passo 2 vai abrir: a marcada pela pessoa, a do preenchimento em andamento ou, sem respostas, a escolha
   * salva. `null` sem escolha, e o passo 2 fica fechado. Com uma só opção não há o que escolher, e ela já vale.
   */
  protected readonly selectedEdition = computed<ChecklistVersionType | null>(() => {
    const chosen = this.chosenEdition();
    if (chosen !== undefined) {
      return chosen;
    }
    const current = this.checklistState.versionType();
    if (this.checklistState.hasUserContent()) {
      return current;
    }
    const visible = this.visibleEditions();
    return visible.length > 1 ? this.savedEdition() : (visible[0] ?? current);
  });

  /** A edição marcada é a em uso: só então o passo 2 mostra progresso, "Continuar" e "Iniciar novo". */
  private readonly isCurrentSelected = computed<boolean>(
    () => this.selectedEdition() === this.checklistState.versionType(),
  );

  /** Há preenchimento iniciado, local ou on-line. */
  protected readonly hasStartedChecklist = computed<boolean>(() =>
    this.checklistState.hasUserContent(),
  );

  /** Mínima em uso com respostas e Completa marcada: há duas saídas, migrar ou iniciar novo. */
  protected readonly isUpgradeChoice = computed<boolean>(() =>
    this.flow.isUpgradeTo(this.selectedEdition()),
  );

  /** Apresentação da edição marcada no passo 2; `null` com preenchimento iniciado ou sem a contagem. */
  protected readonly editionIntro = computed<string | null>(() => {
    this.i18n.currentLang();
    const edition = this.selectedEdition();
    if (edition === null || this.hasStartedChecklist()) {
      return null;
    }
    const texts = CHECKLIST_EDITION_TEXTS[edition];
    const count = this.questionCounts()[edition];
    return texts && count !== undefined ? this.i18n.translateUi(texts.intro, { count }) : null;
  });

  /** Título do passo 1. */
  protected readonly editionStepTitle = computed<string>(() => {
    this.i18n.currentLang();
    return this.i18n.translateUi('modePickerStep1Title');
  });

  /** Cartões do passo 1, com selo e progresso na edição em uso. */
  protected readonly editionOptions = computed<readonly ChecklistEditionOption[]>(() => {
    this.i18n.currentLang();
    return this.visibleEditions().flatMap((edition) => this.buildEditionOption(edition));
  });

  /** Assinatura da carga do schema em andamento, cancelada ao recarregar. */
  private loadSubscription: Subscription | null = null;

  /** Indica se o schema está sendo carregado. */
  protected readonly isLoading = signal<boolean>(true);
  /** Indica falha na carga do schema. */
  protected readonly loadError = signal<boolean>(false);
  /** Indica se uma importação de rascunho JSON está em andamento. */
  protected readonly isImportingJson = signal<boolean>(false);
  /**
   * Restaurar backup: sempre sem conta; com conta, só depois de ela ser consultada sem falha e sem respostas salvas que
   * deixaram de ser aplicadas, para nunca substituir um checklist que a tela não mostrou. Havendo respostas, a
   * importação pede confirmação (`ChecklistSessionService.importDraft`).
   */
  protected readonly canImportBackup = computed<boolean>(
    () => !this.autosave.isOnlineMode() || this.autosave.isAccountChecked(),
  );

  /** Schema do checklist carregado no estado. */
  protected readonly schema = this.checklistState.schema;
  /** Total de itens respondidos na edição marcada (zero quando não é a em uso). */
  protected readonly answeredCount = computed<number>(() =>
    this.isCurrentSelected() ? this.checklistState.answeredItemsCount() : 0,
  );
  /** Total de itens do checklist. */
  protected readonly totalCount = this.checklistState.totalItemsCount;
  /** Percentual de progresso (0 a 100). */
  protected readonly progressPercentage = this.checklistState.progressPercentage;

  /** Mensagem exibida durante a carga do schema. */
  protected readonly loadingSchemaLabel = computed<string>(() => {
    this.i18n.currentLang();
    return this.i18n.translateUi('loadingSchema');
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

  /** Rótulos traduzidos do seletor de modos de preenchimento, com texto padrão quando a chave não existe. */
  protected readonly modeSelectorLabels = computed<ChecklistModeSelectorLabels>(() => {
    this.i18n.currentLang();
    return {
      pageTitle: this.translateWithFallback('modePickerTitle', 'Seu checklist'),
      stepTitle: this.i18n.translateUi('modePickerStep2Title'),
      stepPendingHint: this.i18n.translateUi('modePickerStep2PendingHint'),
      pageSubtitle: this.translateWithFallback(
        'modePickerSubtitle',
        'Escolha a edição e depois como preencher.',
      ),
      quickStartMessage: this.i18n.translateUi('modePickerExpressHint'),
      quickStartButton: this.i18n.translateUi(
        this.flow.isHandset() ? 'modePickerExpressStartQuickFill' : 'modePickerExpressStartClassic',
      ),
      quickStartContinueButton: this.i18n.translateUi(CONTINUE_IN_MODE_KEYS[this.expressMode()]),
      upgradeChoiceHint: this.i18n.translateUi('modePickerUpgradeChoiceHint'),
      migrateButton: this.i18n.translateUi(EXPRESS_MIGRATE_KEYS[this.expressMode()]),
      modesSectionTitle: this.translateWithFallback(
        'modePickerModesSectionTitle',
        'Modos de preenchimento',
      ),
      howToFillLabel: this.translateWithFallback('modePickerHowToFillLabel', 'Como preencher'),
      startButton: this.translateWithFallback('modePickerStartButton', 'Começar neste modo'),
      continueButton: this.translateWithFallback(
        'modePickerContinueButton',
        'Continuar neste modo',
      ),
      migrateInModeButton: this.i18n.translateUi('modePickerMigrateInModeButton'),
      startNewButton: this.translateWithFallback('modePickerStartNewButton', 'Iniciar novo'),
      existingProgressLabel: this.autosave.isOnlineMode()
        ? this.translateWithFallback(
            'modePickerExistingOnlineProgress',
            'Progresso salvo na sua conta',
          )
        : this.translateWithFallback(
            'modePickerExistingProgress',
            'Progresso salvo neste aparelho',
          ),
      completedMessage: this.translateWithFallback(
        'modePickerCompletedMessage',
        'Você respondeu todas as perguntas. Em Exportar, você pode baixar o resultado ou, se estiver conectado(a) à sua conta, compartilhar um link. Você também pode revisar suas respostas quando quiser.',
      ),
      completedLabel: this.translateWithFallback('modePickerCompletedLabel', 'Checklist concluído'),
      reviewButton: this.translateWithFallback('modePickerCompletedReview', 'Revisar respostas'),
      exportButton: this.translateWithFallback('modePickerCompletedExport', 'Exportar'),
      stepperTitle: this.translateWithFallback('stepperMode', 'Guiado (Passos)'),
      stepperBadge: this.translateWithFallback('modePickerStepperBadge', 'Por etapas'),
      stepperDesc: this.translateWithFallback(
        'modePickerStepperDesc',
        'Avance uma categoria por vez com trilha visual de etapas e validação antes de seguir.',
      ),
      stepperHowToFill: this.translateWithFallback(
        'modePickerStepperHow',
        'Responda todos os itens do passo atual, avance pelas categorias no topo ou rodapé e confira tudo na Revisão Final antes de exportar.',
      ),
      classicTitle: this.translateWithFallback('classicMode', 'Modo Clássico'),
      classicBadge: this.translateWithFallback('modePickerClassicBadge', 'Folha compacta'),
      classicDesc: this.translateWithFallback(
        'modePickerClassicDesc',
        'Visual tradicional em blocos por categoria com círculos coloridos lado a lado.',
      ),
      classicHowToFill: this.translateWithFallback(
        'modePickerClassicHow',
        'Clique diretamente nos círculos coloridos (Dar / Receber ou escala geral) para marcar ou desmarcar rapidamente cada prática.',
      ),
      fullTitle: this.i18n.translateUi('fullMode'),
      fullBadge: this.translateWithFallback('modePickerFullBadge', 'Visão completa'),
      fullDesc: this.translateWithFallback(
        'modePickerFullDesc',
        'Todas as categorias e práticas expandidas em uma única página com navegação rápida.',
      ),
      fullHowToFill: this.translateWithFallback(
        'modePickerFullHow',
        'Role livremente pela lista completa ou pule direto para qualquer categoria usando os atalhos no topo.',
      ),
      quickFillTitle: this.i18n.translateUi('quickFillButton'),
      quickFillBadge: this.translateWithFallback('modePickerQuickFillBadge', 'Bom no celular'),
      quickFillDesc: this.translateWithFallback(
        'modePickerQuickFillDesc',
        'Fluxo focado em um item por vez para preencher o checklist em poucos minutos.',
      ),
      quickFillHowToFill: this.translateWithFallback(
        'modePickerQuickFillHow',
        'Use as teclas 1 a 5 (ou clique nas opções) para escolher a escala e avançar automaticamente; pressione 0 para limpar ou ↑/↓ para navegar.',
      ),
      importTitle: this.translateWithFallback(
        'modePickerImportTitle',
        'Já tem um preenchimento salvo em JSON?',
      ),
      importDesc: this.translateWithFallback(
        'modePickerImportDesc',
        'Importe um arquivo .json exportado anteriormente para restaurar suas respostas e continuar editando ou exportar novamente.',
      ),
      importButton: this.translateWithFallback('modePickerImportButton', 'Importar JSON'),
      carouselLabel: this.translateWithFallback(
        'modePickerCarouselLabel',
        'Galeria de modos de preenchimento',
      ),
      previousModeLabel: this.translateWithFallback('modePickerPreviousMode', 'Modo anterior'),
      nextModeLabel: this.translateWithFallback('modePickerNextMode', 'Próximo modo'),
      goToModeLabel: this.translateWithFallback('modePickerGoToMode', 'Ir para {title}'),
    };
  });

  /** Inicia o autosave, restaura o preenchimento salvo, carrega o schema da edição e conta as perguntas. */
  ngOnInit(): void {
    this.autosave.start(this.destroyRef);
    // Lida já na abertura para descartar a escolha que não é mais oferecida.
    this.savedEdition();
    this.loadQuestionCounts();
    const restored = this.flow.restore();
    if (this.checklistState.schema() !== null) {
      this.isLoading.set(false);
      this.loadError.set(false);
      void restored.then(() => this.loadQuestionCounts());
      return;
    }
    // A edição salva só é conhecida depois da restauração.
    void restored.then(() => {
      this.loadQuestionCounts();
      this.loadSchema();
    });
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

  /** Marca a edição do passo 1 ou, clicando na já marcada, desmarca; a escolha fica salva no aparelho. */
  protected onEditionToggled(edition: ChecklistVersionType): void {
    const next = this.selectedEdition() === edition ? null : edition;
    this.chosenEdition.set(next);
    this.savedEdition.set(next);
    if (next === null) {
      this.userPreferences.clearEditionChoice();
    } else {
      this.userPreferences.saveEditionChoice(next);
    }
  }

  /** Abre o preenchimento no modo pedido, na edição marcada no passo 1. */
  protected onStartModeSelected(mode: ChecklistViewMode): void {
    const edition = this.selectedEdition();
    if (edition === null) {
      return;
    }
    void this.flow.runExclusive(() => this.flow.startFilling(edition, mode, 'mode_selector'));
  }

  /** Registra a telemetria e navega para a exportação. */
  protected onExportResult(): void {
    this.telemetry.trackEvent('checklist_export_opened', { source: 'mode_selector' });
    void this.router.navigate(APP_ROUTE_COMMANDS.checklistExport);
  }

  /** "Iniciar novo" no modo do botão clicado: na Completa quando é a alternativa à migração; senão, na em uso. */
  protected onStartNewChecklist(mode: ChecklistViewMode): void {
    const upgradeTarget = this.isUpgradeChoice() ? this.selectedEdition() : null;
    void this.flow.runExclusive(() =>
      upgradeTarget !== null
        ? this.flow.startNewEdition(upgradeTarget, mode)
        : this.flow.startNew(mode),
    );
  }

  /** Importa um rascunho JSON sob a mesma trava das demais ações da tela. */
  protected onImportJsonFile(file: File): Promise<void> {
    return this.flow.runExclusive(() => this.importJsonFile(file));
  }

  /** Importa um rascunho JSON, restaurando as respostas e navegando ao preenchimento, ou informa o erro encontrado. */
  private async importJsonFile(file: File): Promise<void> {
    const activeSchema = this.schema();
    if (!activeSchema || this.isImportingJson()) {
      return;
    }

    this.isImportingJson.set(true);
    const importTitle = this.translateWithFallback('importJson', 'Importar JSON');
    try {
      const outcome = await this.draftImportWorker.importDraftFile(
        file,
        activeSchema.schemaVersion,
      );
      const validation = outcome.validation;

      if (validation.valid && validation.draft) {
        const imported = await this.checklistSession.importDraft(validation.draft);
        if (imported !== 'imported') {
          return; // cancelada, recusada ou descartada no conflito (o serviço já avisou)
        }
        this.checklistState.confirmStartMode();
        this.telemetry.trackEvent('checklist_json_imported', {
          source: 'mode_selector',
          status: 'success',
          processed_in_worker: String(outcome.processedInWorker),
        });
        this.notifyImported(importTitle);
        void this.router.navigate(APP_ROUTE_COMMANDS.checklistFill);
        return;
      }

      const isIncompatibleVersion = validation.errors.some((error) =>
        error.toLowerCase().includes('incompatible'),
      );
      this.telemetry.trackEvent('checklist_json_imported', {
        source: 'mode_selector',
        status: 'error',
        processed_in_worker: String(outcome.processedInWorker),
      });
      this.feedbackHost.error(
        `${importTitle} — ${
          isIncompatibleVersion
            ? this.translateWithFallback(
                'importErrorIncompatibleVersion',
                'Versão do schema incompatível com este checklist.',
              )
            : this.translateWithFallback(
                'importErrorInvalidJson',
                'Arquivo inválido: não foi possível ler um rascunho JSON válido.',
              )
        }`,
        {
          actionLabel: this.translateWithFallback('notificationOkAction', 'OK'),
          duration: 5000,
        },
      );
    } catch {
      this.feedbackHost.error(
        `${importTitle} — ${this.translateWithFallback(
          'importErrorInvalidJson',
          'Arquivo inválido: não foi possível ler um rascunho JSON válido.',
        )}`,
        {
          actionLabel: this.translateWithFallback('notificationOkAction', 'OK'),
          duration: 5000,
        },
      );
    } finally {
      this.isImportingJson.set(false);
    }
  }

  /**
   * Avisa o resultado da importação. Com o envio à conta ainda em curso (limite de espera vencido ou conflito aberto),
   * o aviso é neutro; se o envio falhou (ou, sem conta, a gravação no aparelho), é o da falha. Só há aviso de sucesso
   * sem nada em curso nem em erro.
   */
  private notifyImported(importTitle: string): void {
    const action = { actionLabel: this.translateWithFallback('notificationOkAction', 'OK') };
    if (this.autosave.isOnlineMode() && this.autosave.isSaving()) {
      this.feedbackHost.info(
        `${importTitle} — ${this.translateWithFallback(
          'importSavingToAccount',
          'Suas respostas voltaram e ainda estão sendo salvas na sua conta.',
        )}`,
        { ...action, duration: 6000 },
      );
      return;
    }
    if (this.autosave.isOnlineMode() && this.autosave.syncError()) {
      this.feedbackHost.error(
        `${importTitle} — ${this.translateWithFallback(
          'autosaveOnlineError',
          'Não foi possível salvar on-line. Tente novamente.',
        )}`,
        { ...action, duration: 6000 },
      );
      return;
    }
    if (
      !this.autosave.isOnlineMode() &&
      !this.autosave.isSaving() &&
      this.autosave.hasUnsavedChanges()
    ) {
      this.feedbackHost.error(
        `${importTitle} — ${this.translateWithFallback(
          'importLocalSaveError',
          'Suas respostas voltaram, mas não foi possível salvá-las neste aparelho.',
        )}`,
        { ...action, duration: 6000 },
      );
      return;
    }
    this.feedbackHost.success(
      `${importTitle} — ${this.translateWithFallback(
        'importSuccess',
        'Rascunho JSON importado e restaurado com sucesso.',
      )}`,
      { ...action, duration: 4000 },
    );
  }

  /** Carrega o catálogo de cada edição visível (sem ativá-la) só para contar as perguntas. */
  private loadQuestionCounts(): void {
    for (const edition of this.visibleEditions()) {
      if (this.questionCounts()[edition] !== undefined) {
        continue;
      }
      this.checklistCatalog
        .load(buildCatalogRequestForVersion(this.catalogRequest, edition))
        .pipe(take(1), takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (schema) => {
            const count = schema.groups.reduce((total, group) => total + group.items.length, 0);
            this.questionCounts.update((counts) => ({ ...counts, [edition]: count }));
          },
          error: () => undefined,
        });
    }
  }

  /** Lê a escolha salva, removendo a que não está entre as oferecidas. */
  private readSavedEdition(): ChecklistVersionType | null {
    const saved = this.userPreferences.getEditionChoice();
    if (saved === null || this.offeredEditions.includes(saved)) {
      return saved;
    }
    this.userPreferences.clearEditionChoice();
    return null;
  }

  /** Monta o cartão da edição; edição sem textos no passo 1 não tem cartão. */
  private buildEditionOption(edition: ChecklistVersionType): readonly ChecklistEditionOption[] {
    const texts = CHECKLIST_EDITION_TEXTS[edition];
    if (texts === undefined) {
      return [];
    }
    const current = this.checklistState.versionType();
    const hasContent = this.checklistState.hasUserContent();
    const noteKey = hasContent ? editionNoteKey(current, edition) : null;
    const count = this.questionCounts()[edition];

    return [
      {
        edition,
        title: this.i18n.translateUi(texts.title),
        icon: texts.icon,
        hint: count === undefined ? null : this.i18n.translateUi(texts.hint, { count }),
        ...this.flow.cardProgress(hasContent && current === edition),
        note: noteKey === null ? null : this.i18n.translateUi(noteKey),
      },
    ];
  }

  /** Traduz a chave de UI, usando o texto de fallback quando a chave não existe. */
  private translateWithFallback(key: string, fallback: string): string {
    const resolved = this.i18n.translateUi(key);
    return resolved === `ui.${key}` ? fallback : resolved;
  }
}
