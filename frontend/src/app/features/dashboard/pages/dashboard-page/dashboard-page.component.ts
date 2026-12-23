import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { take } from 'rxjs';
import { CHECKLIST_CATALOG_DEFAULT_REQUEST } from '../../../../core/repositories';
import { buildCatalogRequestForVersion } from '../../../../core/utils/checklist-version.helper';
import { APP_ROUTE_COMMANDS } from '../../../../core/routes';
import {
  AccessibilityService,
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
import { CloudBenefitsBannerComponent, DEFAULT_CLOUD_BENEFITS } from '../../components';

/** Cartão de ferramenta exibido no painel inicial. */
export interface DashboardFeatureCard {
  readonly id: string;
  readonly route: readonly string[];
  readonly icon: string;
  readonly statusLabel: string;
  readonly title: string;
  readonly description: string;
  readonly ctaLabel: string;
  readonly badgeText?: string;
  readonly startNewLabel?: string;
}

/**
 * Página inicial (Dashboard) com benefícios/status on-line e ferramentas disponíveis.
 * Login e cadastro ficam em rotas dedicadas (`/signin` e `/sign_up`).
 */
@Component({
  selector: 'app-dashboard-page',
  imports: [CloudBenefitsBannerComponent, ReadAloudButtonComponent],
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
  private readonly accessibility = inject(AccessibilityService);
  private readonly i18n = inject(I18nService);
  private readonly telemetry = inject(TelemetryService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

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
      'Escolha uma ferramenta abaixo para começar.',
    );
  });

  /** Título da seção de ferramentas. */
  protected readonly sectionTitle = computed<string>(() => {
    this.i18n.currentLang();
    return this.translateWithFallback('dashboardSectionTitle', 'Ferramentas');
  });

  /** Título da seção de salvamento on-line. */
  protected readonly cloudSectionTitle = computed<string>(() => {
    this.i18n.currentLang();
    return this.translateWithFallback('authCloudBadge', 'Salvar On-line');
  });

  /** Cartões de ferramentas; o do checklist mostra o progresso e a opção de iniciar novo quando já há respostas. */
  protected readonly featureCards = computed<readonly DashboardFeatureCard[]>(() => {
    this.i18n.currentLang();
    const answered = this.answeredCount();
    const total = this.totalCount();
    const pct = this.progressPercentage();
    const hasProgress = answered > 0 && total > 0;

    return [
      {
        id: 'checklist',
        route: APP_ROUTE_COMMANDS.checklist,
        icon: 'fa-solid fa-clipboard-check',
        statusLabel: this.translateWithFallback('dashboardStatusAvailable', 'Disponível'),
        title: this.translateWithFallback(
          'dashboardChecklistTitle',
          'Checklist de Limites e Consentimento',
        ),
        description: this.translateWithFallback(
          'dashboardChecklistDesc',
          'Marque suas práticas, limites e preferências no seu ritmo, salve com segurança e compartilhe ou baixe quando quiser.',
        ),
        ctaLabel: hasProgress
          ? this.translateWithFallback('dashboardChecklistCtaContinue', 'Continuar Checklist')
          : this.translateWithFallback('dashboardChecklistCtaStart', 'Abrir Checklist'),
        ...(hasProgress
          ? {
              badgeText: `${answered} / ${total} (${pct}%)`,
              startNewLabel: this.translateWithFallback(
                'dashboardChecklistCtaStartNew',
                'Iniciar novo',
              ),
            }
          : {}),
      },
    ];
  });

  /** Restaura o autosave e carrega o schema do checklist, se ainda não estiver no estado. */
  ngOnInit(): void {
    void this.autosave.restoreFromAutosave();
    if (this.checklistState.schema() === null) {
      this.checklistCatalog
        .load(buildCatalogRequestForVersion(this.catalogRequest, this.checklistState.versionType()))
        .pipe(take(1), takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (loadedSchema) => {
            this.checklistState.initializeSchema(loadedSchema);
          },
          error: () => undefined,
        });
    }
  }

  /** Texto de leitura em voz alta do cabeçalho. */
  protected speechForHero(): string {
    return this.joinSpeech(this.pageTitle(), this.pageSubtitle());
  }

  /** Texto de leitura em voz alta da seção de salvamento on-line e seus benefícios. */
  protected speechForCloudSection(): string {
    this.i18n.currentLang();
    const benefitLabels = DEFAULT_CLOUD_BENEFITS.map((benefit) =>
      this.translateWithFallback(benefit.labelKey, benefit.labelKey),
    );
    return this.joinSpeech(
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

  /** Texto de leitura em voz alta da seção de ferramentas. */
  protected speechForToolsSection(): string {
    const cards = this.featureCards();
    return this.joinSpeech(
      this.sectionTitle(),
      ...cards.flatMap((card) => [card.title, card.description]),
    );
  }

  /** Texto de leitura em voz alta de um cartão de ferramenta. */
  protected speechForFeatureCard(card: DashboardFeatureCard): string {
    return this.joinSpeech(card.title, card.description, card.startNewLabel, card.ctaLabel);
  }

  /** Registra a telemetria e navega para a ferramenta do cartão. */
  protected openFeature(card: DashboardFeatureCard): void {
    this.telemetry.trackEvent('dashboard_feature_opened', { feature: card.id });
    void this.router.navigate(card.route);
  }

  /** Pede confirmação e, se aceita, inicia um novo preenchimento. */
  protected onStartNewChecklist(event: Event): void {
    event.preventDefault();
    event.stopPropagation();

    this.feedback
      .confirm({
        title: this.translateWithFallback(
          'dashboardChecklistStartNewConfirmTitle',
          'Iniciar um novo preenchimento?',
        ),
        message: this.translateWithFallback(
          'dashboardChecklistStartNewConfirmMessage',
          'O preenchimento atual será substituído. Exporte ou salve um JSON localmente antes de continuar se quiser guardar uma cópia.',
        ),
        icon: 'fa-solid fa-file-circle-plus',
        confirmLabel: this.translateWithFallback(
          'dashboardChecklistStartNewConfirmYes',
          'Sim, iniciar novo',
        ),
        cancelLabel: this.translateWithFallback('confirmNo', 'Cancelar'),
        danger: true,
      })
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe((confirmed) => {
        if (!confirmed) {
          return;
        }
        void this.executeStartNewChecklist();
      });
  }

  /** Reinicia a sessão do checklist, informa o resultado e navega para a seleção de modos. */
  private async executeStartNewChecklist(): Promise<void> {
    const started = await this.checklistSession.startNew();
    if (!started) {
      this.feedback.error(
        this.translateWithFallback(
          'dashboardChecklistStartNewError',
          'Não foi possível iniciar um novo preenchimento. Tente novamente.',
        ),
        {
          actionLabel: this.translateWithFallback('notificationOkAction', 'OK'),
          duration: 5000,
        },
      );
      return;
    }

    const successMessage = this.translateWithFallback(
      'dashboardChecklistStartNewSuccess',
      'Novo preenchimento iniciado. Escolha um modo para começar.',
    );
    this.accessibility.announce(successMessage);
    this.feedback.success(successMessage, {
      actionLabel: this.translateWithFallback('notificationOkAction', 'OK'),
      duration: 4000,
    });
    this.telemetry.trackEvent('dashboard_feature_opened', {
      feature: 'checklist',
      source: 'start_new',
    });
    void this.router.navigate(APP_ROUTE_COMMANDS.checklist);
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

  /** Junta os trechos não vazios em uma única frase para leitura em voz alta. */
  private joinSpeech(...parts: Array<string | null | undefined>): string {
    return parts
      .map((part) => part?.replace(/\s+/g, ' ').trim() ?? '')
      .filter((part) => part.length > 0)
      .join('. ');
  }
}
