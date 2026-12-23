import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { firstValueFrom, take } from 'rxjs';
import { UI_BEHAVIOR_CONFIG } from '../../../../core/config/ui-behavior.config';
import { ChecklistVersionType } from '../../../../core/models/enums';
import { CHECKLIST_CATALOG_DEFAULT_REQUEST } from '../../../../core/repositories';
import {
  buildCatalogRequestForVersion,
  CHECKLIST_FILLABLE_VERSIONS,
  editionNameKey,
  isFillableVersion,
} from '../../../../core/utils/checklist-version.helper';
import { joinSpeechParts } from '../../../../core/utils/speech-text.util';
import { APP_ROUTE_COMMANDS } from '../../../../core/routes';
import {
  AuthService,
  ChecklistAutosaveService,
  ChecklistSessionService,
  ChecklistStateService,
  I18nService,
  TelemetryService,
  UiFeedbackHostService,
  ChecklistCatalogService,
} from '../../../../core/services';
import { ReadAloudButtonComponent } from '../../../../shared/components';
import {
  ChecklistEditionAction,
  ChecklistEditionCardAction,
  ChecklistEditionCardComponent,
  ChecklistEditionCardModel,
  CloudBenefitsBannerComponent,
  DEFAULT_CLOUD_BENEFITS,
} from '../../components';

/** Chaves de nome e textos próprios de cada edição que o painel sabe mostrar. */
const EDITION_TEXTS: Partial<
  Record<
    ChecklistVersionType,
    {
      readonly title: string;
      readonly hint: string;
      readonly icon: string;
    }
  >
> = {
  [ChecklistVersionType.Minimal]: {
    title: 'dashboardChecklistEditionMinimalTitle',
    hint: 'dashboardChecklistEditionMinimalHint',
    icon: 'fa-solid fa-clipboard-check',
  },
  [ChecklistVersionType.Complete]: {
    title: 'dashboardChecklistEditionCompleteTitle',
    hint: 'dashboardChecklistEditionCompleteHint',
    icon: 'fa-solid fa-book-open',
  },
};

/** Ícone de cada ação do cartão. */
const ACTION_ICONS: Readonly<Record<ChecklistEditionAction, string>> = {
  start: 'fa-solid fa-play',
  continue: 'fa-solid fa-arrow-right',
  startNew: 'fa-solid fa-file-circle-plus',
  upgrade: 'fa-solid fa-arrow-right',
};

/**
 * Página inicial (Dashboard) com benefícios/status on-line e um cartão por edição do checklist.
 * Login e cadastro ficam em rotas dedicadas (`/signin` e `/sign_up`).
 */
@Component({
  selector: 'app-dashboard-page',
  imports: [ChecklistEditionCardComponent, CloudBenefitsBannerComponent, ReadAloudButtonComponent],
  templateUrl: './dashboard-page.component.html',
  styleUrl: './dashboard-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardPageComponent implements OnInit {
  private readonly checklistState = inject(ChecklistStateService);
  private readonly autosave = inject(ChecklistAutosaveService);
  private readonly checklistSession = inject(ChecklistSessionService);
  private readonly checklistCatalog = inject(ChecklistCatalogService);
  private readonly catalogRequest = inject(CHECKLIST_CATALOG_DEFAULT_REQUEST);
  private readonly authService = inject(AuthService);
  private readonly feedback = inject(UiFeedbackHostService);
  private readonly i18n = inject(I18nService);
  private readonly telemetry = inject(TelemetryService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly fillableVersions = inject(CHECKLIST_FILLABLE_VERSIONS);

  /** Edições com cartão (`checklistVersions.offered`), na ordem configurada. */
  private readonly offeredEditions = inject(UI_BEHAVIOR_CONFIG).checklistVersions.offered.filter(
    (edition) => isFillableVersion(edition, this.fillableVersions),
  );
  /** Total de perguntas de cada edição, pelo catálogo dela; ausente até carregar. */
  private readonly questionCounts = signal<Partial<Record<ChecklistVersionType, number>>>({});
  /** Restauração do salvamento e carga do schema em andamento: ações que mudam dados esperam. */
  private readonly isPreparing = signal<boolean>(true);
  /**
   * Ação de um cartão em andamento, para não repetir cliques. Não desabilita os botões: o foco precisa voltar ao que
   * abriu o diálogo.
   */
  private isActing = false;

  /** Total de itens respondidos no checklist atual. */
  protected readonly answeredCount = this.checklistState.answeredItemsCount;
  /** Total de itens do checklist. */
  protected readonly totalCount = this.checklistState.totalItemsCount;
  /** Percentual de progresso (0 a 100). */
  protected readonly progressPercentage = this.checklistState.progressPercentage;

  /** Usuário autenticado, quando houver. */
  protected readonly currentUser = this.authService.user;
  /** Indica se a autenticação está sendo resolvida. */
  protected readonly isAuthLoading = this.authService.isLoading;

  /** Título da página. */
  protected readonly pageTitle = computed<string>(() => {
    this.i18n.currentLang();
    return this.translateWithFallback('dashboardTitle', 'Painel Inicial');
  });

  /** Subtítulo da página. */
  protected readonly pageSubtitle = computed<string>(() => {
    this.i18n.currentLang();
    return this.translateWithFallback(
      'dashboardSubtitle',
      'Escolha a edição do checklist e comece quando quiser.',
    );
  });

  /** Título da seção de checklists. */
  protected readonly sectionTitle = computed<string>(() => {
    this.i18n.currentLang();
    return this.translateWithFallback('dashboardSectionTitle', 'Checklists');
  });

  /** Título da seção de salvamento on-line. */
  protected readonly cloudSectionTitle = computed<string>(() => {
    this.i18n.currentLang();
    return this.translateWithFallback('authCloudBadge', 'Salvar On-line');
  });

  /** Um cartão por edição oferecida, com os botões conforme o preenchimento em uso. */
  protected readonly editionCards = computed<readonly ChecklistEditionCardModel[]>(() => {
    this.i18n.currentLang();
    return this.offeredEditions.flatMap((edition) => this.buildCard(edition));
  });

  /** Restaura o autosave, carrega o schema da edição salva e conta as perguntas de cada edição. */
  ngOnInit(): void {
    this.loadQuestionCounts();
    void this.prepare();
  }

  /** Texto de leitura em voz alta do cabeçalho. */
  protected speechForHero(): string {
    return joinSpeechParts(this.pageTitle(), this.pageSubtitle());
  }

  /** Texto de leitura em voz alta da seção de salvamento on-line e seus benefícios. */
  protected speechForCloudSection(): string {
    this.i18n.currentLang();
    const benefitLabels = DEFAULT_CLOUD_BENEFITS.map((benefit) =>
      this.translateWithFallback(benefit.labelKey, benefit.labelKey),
    );
    return joinSpeechParts(
      this.cloudSectionTitle(),
      this.translateWithFallback('authCloudTitle', 'Faça login para desbloquear o salvar on-line'),
      this.translateWithFallback(
        'authCloudSubtitle',
        'Crie uma conta gratuita para sincronizar seu checklist com segurança.',
      ),
      this.translateWithFallback('authBenefitsToggleLabel', 'Vantagens do cadastro on-line'),
      ...benefitLabels,
    );
  }

  /** Texto de leitura em voz alta da seção de checklists. */
  protected speechForChecklistsSection(): string {
    return joinSpeechParts(
      this.sectionTitle(),
      ...this.editionCards().flatMap((card) => [card.title, card.hint]),
    );
  }

  /** Executa a ação pedida por um cartão. */
  protected async onCardAction(
    edition: ChecklistVersionType,
    action: ChecklistEditionAction,
  ): Promise<void> {
    if (this.isActing) {
      return;
    }
    this.isActing = true;
    try {
      switch (action) {
        case 'continue':
          this.telemetry.trackEvent('dashboard_feature_opened', { feature: 'checklist' });
          await this.openChecklist();
          break;
        case 'start':
          await this.startEdition(edition);
          break;
        case 'startNew':
          await this.startNewEdition(edition);
          break;
        case 'upgrade':
          await this.upgradeEdition(edition);
          break;
      }
    } finally {
      this.isActing = false;
    }
  }

  /** Espera o salvamento voltar antes de carregar o schema, para usar a edição salva. */
  private async prepare(): Promise<void> {
    try {
      await this.autosave.restoreFromAutosave();
      if (this.checklistState.schema() === null) {
        this.checklistState.initializeSchema(
          await firstValueFrom(
            this.checklistCatalog.load(
              buildCatalogRequestForVersion(this.catalogRequest, this.checklistState.versionType()),
            ),
          ),
        );
      }
    } catch {
      // Sem schema: os cartões seguem sem progresso.
    } finally {
      this.isPreparing.set(false);
    }
  }

  /** Carrega o catálogo de cada edição oferecida (sem ativá-la) só para contar as perguntas. */
  private loadQuestionCounts(): void {
    for (const edition of this.offeredEditions) {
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

  /** Monta o cartão da edição; edição sem textos no painel não tem cartão. */
  private buildCard(edition: ChecklistVersionType): readonly ChecklistEditionCardModel[] {
    const texts = EDITION_TEXTS[edition];
    if (texts === undefined) {
      return [];
    }
    const answered = this.answeredCount();
    const total = this.totalCount();
    const inUse =
      this.checklistState.hasUserContent() && this.checklistState.versionType() === edition;
    const showProgress = inUse && total > 0;
    const count = this.questionCounts()[edition];
    const title = this.i18n.translateUi(texts.title);

    return [
      {
        edition,
        title,
        icon: texts.icon,
        hint: count === undefined ? null : this.i18n.translateUi(texts.hint, { count }),
        inUseLabel: inUse ? this.i18n.translateUi('dashboardChecklistEditionInUse') : null,
        progressText: showProgress
          ? `${answered} / ${total} (${this.progressPercentage()}%)`
          : null,
        progressAria: showProgress
          ? this.i18n.translateUi('dashboardChecklistEditionProgressAria', { answered, total })
          : null,
        note: this.buildNote(edition),
        actions: this.buildActions(edition, title),
      },
    ];
  }

  /** Aviso do cartão: falha de carga, subida disponível ou necessidade de recomeçar para usar a Mínima. */
  private buildNote(edition: ChecklistVersionType): string | null {
    if (!this.isPreparing() && this.checklistState.schema() === null) {
      return this.i18n.translateUi('dashboardChecklistEditionLoadError');
    }
    if (!this.checklistState.hasUserContent()) {
      return null;
    }
    const current = this.checklistState.versionType();
    if (current === ChecklistVersionType.Minimal && edition === ChecklistVersionType.Complete) {
      return this.i18n.translateUi('dashboardChecklistEditionUpgradeHint');
    }
    if (current === ChecklistVersionType.Complete && edition === ChecklistVersionType.Minimal) {
      return this.i18n.translateUi('dashboardChecklistEditionMinimalRestartHint');
    }
    return null;
  }

  /** Botões do cartão, o principal primeiro: começar, continuar, migrar ou iniciar novo. */
  private buildActions(
    edition: ChecklistVersionType,
    title: string,
  ): readonly ChecklistEditionCardAction[] {
    const current = this.checklistState.versionType();
    const busy = this.isPreparing();
    const schemaMissing = this.checklistState.schema() === null;
    const action = (
      kind: ChecklistEditionAction,
      label: string,
      emphasis: ChecklistEditionCardAction['emphasis'],
      disabled: boolean = busy,
    ): ChecklistEditionCardAction => ({
      kind,
      label,
      ariaLabel: this.i18n.translateUi('dashboardChecklistEditionActionAria', {
        action: label,
        title,
      }),
      icon: ACTION_ICONS[kind],
      emphasis,
      disabled,
    });

    if (!this.checklistState.hasUserContent()) {
      // Sem o schema não dá para saber se há respostas salvas; trocar de edição poderia apagá-las.
      const unsafeSwitch = current !== edition && schemaMissing;
      return [
        action(
          'start',
          this.i18n.translateUi('dashboardChecklistEditionStart'),
          'highlight',
          busy || unsafeSwitch,
        ),
      ];
    }

    if (current === edition) {
      return [
        action('continue', this.i18n.translateUi('dashboardChecklistEditionContinue'), 'filled'),
        action('startNew', this.i18n.translateUi('dashboardChecklistCtaStartNew'), 'plain'),
      ];
    }
    const startNewIn = action(
      'startNew',
      this.i18n.translateUi('dashboardChecklistEditionStartNewIn', {
        edition: this.editionName(edition),
      }),
      'plain',
    );
    if (current === ChecklistVersionType.Minimal && edition === ChecklistVersionType.Complete) {
      return [
        action(
          'upgrade',
          this.i18n.translateUi('dashboardChecklistEditionUpgradeCta'),
          'highlight',
          busy || schemaMissing,
        ),
        startNewIn,
      ];
    }
    return [startNewIn];
  }

  /** Nome traduzido da edição ("Mínima", "Completa"). */
  private editionName(edition: ChecklistVersionType): string {
    return this.i18n.translateUi(editionNameKey(edition));
  }

  /** Abre a tela de escolha de modo do checklist. */
  private async openChecklist(): Promise<void> {
    await this.router.navigate(APP_ROUTE_COMMANDS.checklist);
  }

  /** Sem conteúdo do usuário: só define a edição (quando muda) e abre o checklist. */
  private async startEdition(edition: ChecklistVersionType): Promise<void> {
    if (this.checklistState.versionType() !== edition) {
      const result = await this.checklistSession.startNewWithConfirmation(edition);
      if (result !== 'started') {
        if (result !== 'cancelled') {
          this.showStartNewError(result);
        }
        return;
      }
    }
    this.trackEditionStarted(edition);
    await this.openChecklist();
  }

  /** Inicia um novo preenchimento na edição do cartão (a sessão pede a confirmação). */
  private async startNewEdition(edition: ChecklistVersionType): Promise<void> {
    const result = await this.checklistSession.startNewWithConfirmation(edition);
    if (result === 'cancelled') {
      return;
    }
    if (result !== 'started') {
      this.showStartNewError(result);
      return;
    }

    const successMessage = this.i18n.translateUi('dashboardChecklistStartNewSuccess', {
      edition: this.editionName(edition),
    });
    this.feedback.success(successMessage, {
      actionLabel: this.translateWithFallback('notificationOkAction', 'OK'),
      duration: 4000,
    });
    this.trackEditionStarted(edition);
    await this.openChecklist();
  }

  /** Sobe para a edição do cartão (a sessão confirma, salva e avisa) e, se subir, abre o checklist. */
  private async upgradeEdition(edition: ChecklistVersionType): Promise<void> {
    const from = this.checklistState.versionType();
    if ((await this.checklistSession.upgradeVersion(edition)) !== 'upgraded') {
      return;
    }
    this.telemetry.trackEvent('dashboard_checklist_edition_upgraded', { from, to: edition });
    await this.openChecklist();
  }

  /** Registra o início numa edição, só com o número dela. */
  private trackEditionStarted(edition: ChecklistVersionType): void {
    this.telemetry.trackEvent('dashboard_checklist_edition_started', { edition });
  }

  /** Avisa que não foi possível iniciar um novo preenchimento, com texto próprio quando falta sincronizar. */
  private showStartNewError(result: 'failed' | 'unsynced'): void {
    const key =
      result === 'unsynced' ? 'checklistStartNewSyncError' : 'dashboardChecklistStartNewError';
    this.feedback.error(this.i18n.translateUi(key), {
      actionLabel: this.translateWithFallback('notificationOkAction', 'OK'),
      duration: 5000,
    });
  }

  /** Limpa o erro de autenticação e navega para o login. */
  protected goToSignIn(): void {
    this.authService.clearError();
    void this.router.navigate(APP_ROUTE_COMMANDS.signin);
  }

  /** Encerra a sessão, limpa os caches da sessão e volta à página inicial. */
  protected handleLogout(): void {
    this.authService
      .logout()
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.checklistSession.clearSessionCaches();
          this.feedback.success(this.i18n.translateUi('authLogoutSuccess'));
          void this.router.navigate([...APP_ROUTE_COMMANDS.landing], { replaceUrl: true });
        },
      });
  }

  /** Traduz a chave de UI, usando o texto de fallback quando a chave não existe. */
  private translateWithFallback(key: string, fallback: string): string {
    const resolved = this.i18n.translateUi(key);
    return resolved === `ui.${key}` ? fallback : resolved;
  }
}
