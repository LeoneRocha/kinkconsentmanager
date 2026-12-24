import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  NavigationCancel,
  NavigationCancellationCode,
  NavigationEnd,
  NavigationError,
  NavigationSkipped,
  NavigationStart,
  Router,
  RouterOutlet,
} from '@angular/router';
import {
  AccessibilityService,
  ChecklistStateService,
  LoadingEasterEggService,
  LoadingModeService,
  PwaInstallService,
  TermsAcceptanceRedirectService,
} from './core/services';
import {
  AppAccessibilityOverlayComponent,
  AppFooterComponent,
  AppHeaderComponent,
} from './layouts';
import {
  AppImportLoadingOverlayComponent,
  AppLoadingComponent,
  AppToastContainerComponent,
  MascotEasterEggComponent,
} from './shared/components';
import { ChecklistViewMode } from './core/models';
import { APP_ROUTE_URLS } from './core/routes';
import { APP_CLOCK_NOW, UI_BEHAVIOR_CONFIG } from './core/config/ui-behavior.config';
import { findRouteSeo, isIndexable, pathFromUrl } from './core/seo/seo-routes.config';
import { SchemaTranslatePipe } from './shared/pipes';
import { AppStatusBannerComponent } from './shared/components/app-status-banner';
import { BackToTopComponent } from './shared/components/back-to-top';

/** Modos cujo "Próximo" fica no canto de baixo da tela, onde o "Voltar ao topo" o cobriria no celular. */
const BOTTOM_NAVIGATION_MODES: ReadonlySet<ChecklistViewMode> = new Set(['quick_fill', 'stepper']);

/** Duração do fade-out do loading inicial (só opacity). */
const INITIAL_LOADING_FADE_MS = 200;
/** Chave i18n equivalente à frase fixa do splash do `index.html`. */
const INITIAL_LOADING_TAGLINE_KEY = 'loadingTaglineDefault2';

@Component({
  selector: 'app-root',
  imports: [
    BackToTopComponent,
    RouterOutlet,
    SchemaTranslatePipe,
    AppHeaderComponent,
    AppStatusBannerComponent,
    AppFooterComponent,
    AppAccessibilityOverlayComponent,
    AppToastContainerComponent,
    AppImportLoadingOverlayComponent,
    AppLoadingComponent,
    MascotEasterEggComponent,
  ],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(focusin)': 'onFocusIn($event)',
    '(mouseover)': 'onMouseOver($event)',
    '(document:keydown.escape)': 'onEscape()',
  },
})
export class App {
  private readonly accessibility = inject(AccessibilityService);
  /** Eager listen for Chrome/Edge install prompt while the shell is alive. */
  private readonly pwaInstall = inject(PwaInstallService);
  /** Ativa o redirecionamento ao aceite dos Termos quando a sessão chega tarde. */
  private readonly termsRedirect = inject(TermsAcceptanceRedirectService);
  private readonly router = inject(Router);
  private readonly checklistState = inject(ChecklistStateService);
  /** Caminho da página atual. */
  private readonly currentPath = signal<string>('');
  /** No preenchimento com navegação própria, o "Voltar ao topo" some no celular. */
  protected readonly hideBackToTopOnHandset = computed<boolean>(
    () =>
      this.currentPath() === APP_ROUTE_URLS.checklistFill &&
      BOTTOM_NAVIGATION_MODES.has(this.checklistState.viewMode()),
  );
  private readonly destroyRef = inject(DestroyRef);
  /** Atraso antes de exibir o loading de navegação, para não piscar em navegações rápidas. */
  private readonly loadingConfig = inject(UI_BEHAVIOR_CONFIG).loading;
  private readonly navigationDelayMs = this.loadingConfig.navigationDelayMs;
  private readonly clockNow = inject(APP_CLOCK_NOW);
  private readonly festive = inject(LoadingModeService).isFestive;
  private navigationTimer: ReturnType<typeof setTimeout> | null = null;
  private initialTimer: ReturnType<typeof setTimeout> | null = null;
  private initialFadeTimer: ReturnType<typeof setTimeout> | null = null;
  private firstNavigationDone = false;
  /** Caminho da última navegação concluída, para focar o conteúdo só quando a página muda. */
  private lastPath: string | null = null;
  private readonly mainContent = viewChild<ElementRef<HTMLElement>>('mainContent');
  /** Preferência de movimento reduzido das configurações de acessibilidade. */
  protected readonly reducedMotion = this.accessibility.reducedMotion;
  private minDisplayElapsed = false;

  protected readonly easterEgg = inject(LoadingEasterEggService);
  /** Verdadeiro quando uma navegação (ex.: rota lazy) dura mais que o atraso mínimo. */
  protected readonly navigationLoading = signal(false);
  /** Loading inicial (entrada/reload): presente no DOM desde a criação até o fim do fade-out. */
  protected readonly initialLoadingVisible = signal(true);
  /** Verdadeiro durante o fade-out do loading inicial. */
  protected readonly initialLoadingLeaving = signal(false);
  /** Sóbrio: spinner neutro e sem frase (casa com o splash sóbrio). Festivo: diabinho com a frase do splash. */
  protected readonly initialVariant: 'spinner' | 'devil' = this.festive ? 'devil' : 'spinner';
  protected readonly initialTaglineKey: string | null = this.festive
    ? INITIAL_LOADING_TAGLINE_KEY
    : null;

  constructor() {
    this.firstNavigationDone = this.router.navigated;
    this.scheduleInitialMinDisplay();
    if (this.firstNavigationDone && this.isIndexableRoute(this.router.url)) {
      this.skipInitialMinDisplay();
    }
    this.router.events.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((event) => {
      if (this.isNavigationFinished(event) && !this.isRedirectCancel(event)) {
        if (
          event instanceof NavigationEnd &&
          !this.firstNavigationDone &&
          this.isIndexableRoute(event.urlAfterRedirects)
        ) {
          this.skipInitialMinDisplay();
        }
        this.firstNavigationDone = true;
        this.tryHideInitialLoading();
      }
      if (event instanceof NavigationEnd) {
        this.focusNewPage(event.urlAfterRedirects);
      }
      if (event instanceof NavigationStart) {
        this.startNavigationLoading();
      } else if (
        event instanceof NavigationEnd ||
        event instanceof NavigationCancel ||
        event instanceof NavigationError ||
        event instanceof NavigationSkipped
      ) {
        this.stopNavigationLoading();
      }
    });
    this.destroyRef.onDestroy(() => {
      this.clearNavigationTimer();
      this.clearTimer(this.initialTimer);
      this.clearTimer(this.initialFadeTimer);
    });
    this.tryHideInitialLoading();
  }

  /** Leva o foco ao conteúdo principal, sem rolar: o leitor de tela anuncia a nova página. */
  protected focusMainContent(): void {
    this.mainContent()?.nativeElement.focus({ preventScroll: true });
  }

  /** Foca o conteúdo quando o caminho muda; a primeira carga e as âncoras mantêm o foco onde está. */
  private focusNewPage(url: string): void {
    const path = pathFromUrl(url);
    this.currentPath.set(path);
    const changed = this.lastPath !== null && this.lastPath !== path;
    this.lastPath = path;
    if (changed && !url.includes('#')) {
      this.focusMainContent();
    }
  }

  /** Cancelamento por redirect de guard (`UrlTree`): a navegação seguinte é que conclui a primeira. */
  private isRedirectCancel(event: unknown): boolean {
    return event instanceof NavigationCancel && event.code === NavigationCancellationCode.Redirect;
  }

  private isNavigationFinished(event: unknown): boolean {
    return (
      event instanceof NavigationEnd ||
      event instanceof NavigationCancel ||
      event instanceof NavigationError ||
      event instanceof NavigationSkipped
    );
  }

  private prefersReducedMotion(): boolean {
    return (
      this.accessibility.reducedMotion() ||
      (typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    );
  }

  /**
   * Agenda o fim do tempo mínimo, contado desde o início da página.
   * No modo sóbrio não há tempo mínimo: o overlay some assim que a primeira navegação termina.
   */
  private scheduleInitialMinDisplay(): void {
    const remainingMs =
      !this.festive || this.prefersReducedMotion()
        ? 0
        : Math.max(0, this.loadingConfig.initialMinDisplayMs - this.clockNow());
    if (remainingMs <= 0) {
      this.minDisplayElapsed = true;
      return;
    }
    this.initialTimer = setTimeout(() => {
      this.initialTimer = null;
      this.minDisplayElapsed = true;
      this.tryHideInitialLoading();
    }, remainingMs);
  }

  /**
   * Páginas públicas indexáveis não aguardam o tempo mínimo do loading inicial (LCP e SEO): o overlay some
   * assim que a primeira navegação termina.
   */
  private isIndexableRoute(url: string): boolean {
    const seo = findRouteSeo(this.router.routerState.snapshot.root);
    return seo ? seo.indexable : isIndexable(pathFromUrl(url));
  }

  private skipInitialMinDisplay(): void {
    this.clearTimer(this.initialTimer);
    this.initialTimer = null;
    this.minDisplayElapsed = true;
  }

  /** Oculta o loading inicial quando a primeira navegação terminou e o tempo mínimo passou. */
  private tryHideInitialLoading(): void {
    if (
      !this.firstNavigationDone ||
      !this.minDisplayElapsed ||
      !this.initialLoadingVisible() ||
      this.initialLoadingLeaving()
    ) {
      return;
    }
    if (this.prefersReducedMotion()) {
      this.initialLoadingVisible.set(false);
      return;
    }
    this.initialLoadingLeaving.set(true);
    this.initialFadeTimer = setTimeout(() => {
      this.initialFadeTimer = null;
      this.initialLoadingVisible.set(false);
    }, INITIAL_LOADING_FADE_MS);
  }

  private clearTimer(timer: ReturnType<typeof setTimeout> | null): void {
    if (timer !== null) {
      clearTimeout(timer);
    }
  }

  protected onEscape(): void {
    if (this.easterEgg.visible()) {
      this.easterEgg.dismiss();
    }
  }

  private startNavigationLoading(): void {
    this.clearNavigationTimer();
    // Sóbrio com `soberNavigationLoading: false`: troca de página sem spinner.
    if (!this.festive && !this.loadingConfig.soberNavigationLoading) {
      return;
    }
    this.navigationTimer = setTimeout(
      () => this.navigationLoading.set(true),
      this.navigationDelayMs,
    );
  }

  private stopNavigationLoading(): void {
    this.clearNavigationTimer();
    this.navigationLoading.set(false);
  }

  private clearNavigationTimer(): void {
    if (this.navigationTimer !== null) {
      clearTimeout(this.navigationTimer);
      this.navigationTimer = null;
    }
  }

  protected onFocusIn(event: FocusEvent): void {
    if (event.target instanceof Element) {
      this.accessibility.announceElement(event.target);
    }
  }

  protected onMouseOver(event: MouseEvent): void {
    // Hover TTS only when “Leitura em voz alta automática” is enabled.
    if (!this.accessibility.audioAssistEnabled() || !(event.target instanceof Element)) {
      return;
    }
    this.accessibility.announceHoveredElement(event.target);
  }
}
