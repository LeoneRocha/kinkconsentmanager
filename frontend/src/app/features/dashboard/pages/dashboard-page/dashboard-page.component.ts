import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { take } from 'rxjs';
import { ChecklistVersionType } from '../../../../core/models/enums';
import { APP_ROUTE_COMMANDS } from '../../../../core/routes';
import {
  AuthService,
  ChecklistCardProgress,
  ChecklistEditionFlowService,
  ChecklistSessionService,
  ChecklistStateService,
  CONTINUE_IN_MODE_KEYS,
  I18nService,
  UiFeedbackHostService,
} from '../../../../core/services';
import { joinSpeechParts } from '../../../../core/utils/speech-text.util';
import { ReadAloudButtonComponent } from '../../../../shared/components';
import { CloudBenefitsBannerComponent, DEFAULT_CLOUD_BENEFITS } from '../../components';

/** Textos e estado do cartão "Checklist". */
interface DashboardChecklistCard extends ChecklistCardProgress {
  readonly title: string;
  readonly description: string;
  readonly chooseLabel: string;
  readonly quickLabel: string;
  readonly quickDisabled: boolean;
  readonly legend: string;
  readonly loadError: string | null;
}

/** Textos do cartão "Glossário". */
interface DashboardGlossaryCard {
  readonly title: string;
  readonly description: string;
  readonly openLabel: string;
  readonly legend: string;
}

/**
 * Página inicial (Dashboard) com benefícios/status on-line e, em "Ferramentas", os cartões do checklist e do glossário.
 * Login e cadastro ficam em rotas dedicadas (`/signin` e `/sign_up`).
 */
@Component({
  selector: 'app-dashboard-page',
  imports: [CloudBenefitsBannerComponent, ReadAloudButtonComponent, RouterLink],
  templateUrl: './dashboard-page.component.html',
  styleUrl: './dashboard-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [ChecklistEditionFlowService],
})
export class DashboardPageComponent implements OnInit {
  private readonly checklistState = inject(ChecklistStateService);
  private readonly checklistSession = inject(ChecklistSessionService);
  private readonly flow = inject(ChecklistEditionFlowService);
  private readonly authService = inject(AuthService);
  private readonly feedback = inject(UiFeedbackHostService);
  private readonly i18n = inject(I18nService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  /** Usuário autenticado, quando houver. */
  protected readonly currentUser = this.authService.user;
  /** Indica se a autenticação está sendo resolvida. */
  protected readonly isAuthLoading = this.authService.isLoading;

  /** Título da página. */
  protected readonly pageTitle = computed<string>(() => {
    this.i18n.currentLang();
    return this.translateWithFallback('dashboardTitle', 'Explore');
  });

  /** Subtítulo da página. */
  protected readonly pageSubtitle = computed<string>(() => {
    this.i18n.currentLang();
    return this.translateWithFallback(
      'dashboardSubtitle',
      'Escolha uma ferramenta abaixo para utilizar.',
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

  /** Cartão do checklist: escolher a edição ou abrir direto o preenchimento. */
  protected readonly checklistCard = computed<DashboardChecklistCard>(() => {
    this.i18n.currentLang();
    const hasContent = this.checklistState.hasUserContent();
    const schemaMissing = this.checklistState.schema() === null;
    const busy = this.flow.isPreparing();
    // Sem o schema não dá para saber se há respostas salvas; trocar de edição poderia apagá-las.
    const unsafeSwitch =
      !hasContent &&
      schemaMissing &&
      this.checklistState.versionType() !== ChecklistVersionType.Minimal;
    return {
      title: this.i18n.translateUi('dashboardChecklistCardTitle'),
      description: this.i18n.translateUi('dashboardChecklistCardDesc'),
      chooseLabel: this.i18n.translateUi('dashboardChecklistCardChooseCta'),
      quickLabel: this.i18n.translateUi(
        hasContent
          ? CONTINUE_IN_MODE_KEYS[this.flow.resumeMode()]
          : 'dashboardChecklistCardStartQuickCta',
      ),
      quickDisabled: busy || unsafeSwitch,
      legend: this.i18n.translateUi('dashboardChecklistCardLegend'),
      loadError:
        !busy && schemaMissing ? this.i18n.translateUi('dashboardChecklistCardLoadError') : null,
      ...this.flow.cardProgress(hasContent),
    };
  });

  /** Rota do glossário. */
  protected readonly glossaryRoute = APP_ROUTE_COMMANDS.glossary;

  /** Cartão do glossário: só textos e link, sem carregar o catálogo aqui. */
  protected readonly glossaryCard = computed<DashboardGlossaryCard>(() => {
    this.i18n.currentLang();
    return {
      title: this.i18n.translateUi('dashboardGlossaryCardTitle'),
      description: this.i18n.translateUi('dashboardGlossaryCardDesc'),
      openLabel: this.i18n.translateUi('dashboardGlossaryCardOpenCta'),
      legend: this.i18n.translateUi('dashboardGlossaryCardLegend'),
    };
  });

  /** Restaura o autosave e carrega o schema da edição salva, para o progresso do cartão. */
  ngOnInit(): void {
    void this.flow.prepare();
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

  /** Texto de leitura em voz alta da seção de ferramentas. */
  protected speechForToolsSection(): string {
    const checklist = this.checklistCard();
    const glossary = this.glossaryCard();
    return joinSpeechParts(
      this.sectionTitle(),
      checklist.title,
      checklist.description,
      glossary.title,
      glossary.description,
    );
  }

  /** Texto de leitura em voz alta do cartão: textos, progresso, botões e legenda. */
  protected speechForChecklistCard(): string {
    const card = this.checklistCard();
    return joinSpeechParts(
      card.title,
      card.description,
      card.inUseLabel,
      card.progressAria,
      card.chooseLabel,
      card.quickLabel,
      card.legend,
    );
  }

  /** Texto de leitura em voz alta do cartão do glossário. */
  protected speechForGlossaryCard(): string {
    const card = this.glossaryCard();
    return joinSpeechParts(card.title, card.description, card.openLabel, card.legend);
  }

  /** Abre a tela de início do checklist, onde se escolhe a edição e o modo. */
  protected onChooseChecklist(): void {
    void this.router.navigate(APP_ROUTE_COMMANDS.checklist);
  }

  /**
   * Com conteúdo, continua a edição em uso no modo que a pessoa usava; sem ele, começa a Mínima no Preenchimento
   * Rápido.
   */
  protected onQuickFill(): void {
    void this.flow.runExclusive(() => {
      const hasContent = this.checklistState.hasUserContent();
      return this.flow.startFilling(
        hasContent ? this.checklistState.versionType() : ChecklistVersionType.Minimal,
        hasContent ? this.flow.resumeMode() : 'quick_fill',
        'dashboard',
      );
    });
  }

  /** Limpa o erro de autenticação e navega para o login. */
  protected goToSignIn(): void {
    this.authService.clearError();
    void this.router.navigate(APP_ROUTE_COMMANDS.signin);
  }

  /** Encerra a sessão, limpa os caches da sessão e volta à página inicial. */
  protected handleLogout(): void {
    // Sem `takeUntilDestroyed`: sair da tela não pode cancelar a saída nem a limpeza dos caches.
    this.authService
      .logout()
      .pipe(take(1))
      .subscribe({
        next: () => {
          this.checklistSession.clearSessionCaches();
          this.feedback.success(this.i18n.translateUi('authLogoutSuccess'));
          if (!this.destroyRef.destroyed) {
            void this.router.navigate([...APP_ROUTE_COMMANDS.landing], { replaceUrl: true });
          }
        },
      });
  }

  /** Traduz a chave de UI, usando o texto de fallback quando a chave não existe. */
  private translateWithFallback(key: string, fallback: string): string {
    const resolved = this.i18n.translateUi(key);
    return resolved === `ui.${key}` ? fallback : resolved;
  }
}
