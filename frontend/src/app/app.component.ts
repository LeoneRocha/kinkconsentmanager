import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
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
import { UI_BEHAVIOR_CONFIG } from './core/config/ui-behavior.config';
import { SchemaTranslatePipe } from './shared/pipes';

/** Duração do fade-out do loading inicial (só opacity). */
const INITIAL_LOADING_FADE_MS = 200;
/** Chave i18n equivalente à frase fixa do splash do `index.html`. */
const INITIAL_LOADING_TAGLINE_KEY = 'loadingTaglineDefault2';
/** Chave em `sessionStorage` que marca o primeiro carregamento concluído na aba/sessão. */
const INITIAL_LOADING_SEEN_KEY = 'kcm:initial-loading-seen';

@Component({
  selector: 'app-root',
  imports: [
    RouterOutlet,
    SchemaTranslatePipe,
    AppHeaderComponent,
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
  private readonly destroyRef = inject(DestroyRef);
  /** Atraso antes de exibir o loading de navegação, para não piscar em navegações rápidas. */
  private readonly loadingConfig = inject(UI_BEHAVIOR_CONFIG).loading;
  private readonly navigationDelayMs = this.loadingConfig.navigationDelayMs;
  private readonly festive = inject(LoadingModeService).isFestive;
  private readonly isFirstSessionLoad = this.readIsFirstSessionLoad();
  private navigationTimer: ReturnType<typeof setTimeout> | null = null;
  private initialTimer: ReturnType<typeof setTimeout> | null = null;
  private initialFadeTimer: ReturnType<typeof setTimeout> | null = null;
  private firstNavigationDone = false;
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
    this.router.events.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((event) => {
      if (this.isNavigationFinished(event) && !this.isRedirectCancel(event)) {
        this.firstNavigationDone = true;
        this.tryHideInitialLoading();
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
   * Agenda o fim do tempo mínimo a partir da montagem do app.
   * Aplicado apenas no primeiro acesso da sessão/aba (em qualquer rota e modo), exceto com movimento reduzido.
   */
  private scheduleInitialMinDisplay(): void {
    const delayMs =
      !this.isFirstSessionLoad || this.prefersReducedMotion()
        ? 0
        : Math.max(0, this.loadingConfig.initialMinDisplayMs);
    if (delayMs <= 0) {
      this.minDisplayElapsed = true;
      return;
    }
    this.initialTimer = setTimeout(() => {
      this.initialTimer = null;
      this.minDisplayElapsed = true;
      this.tryHideInitialLoading();
    }, delayMs);
  }

  private readIsFirstSessionLoad(): boolean {
    if (typeof sessionStorage === 'undefined') {
      return true;
    }
    try {
      return sessionStorage.getItem(INITIAL_LOADING_SEEN_KEY) === null;
    } catch {
      return true;
    }
  }

  private markInitialLoadingSeen(): void {
    if (typeof sessionStorage === 'undefined') {
      return;
    }
    try {
      sessionStorage.setItem(INITIAL_LOADING_SEEN_KEY, '1');
    } catch {
      // Ignora erro de storage indisponível (modo restrito/sandbox).
    }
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
    this.markInitialLoadingSeen();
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
