import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  Event as RouterEvent,
  NavigationCancel,
  NavigationCancellationCode,
  NavigationEnd,
  NavigationStart,
  provideRouter,
  Router,
} from '@angular/router';
import { Subject } from 'rxjs';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { App } from './app.component';
import {
  APP_CLOCK_NOW,
  LoadingMode,
  UI_BEHAVIOR_CONFIG,
  UiBehaviorConfig,
} from './core/config/ui-behavior.config';
import uiBehaviorJson from './core/config/ui-behavior.json';
import { routes } from './app.routes';
import { ChecklistViewMode } from './core/models';
import {
  AccessibilityService,
  ChecklistStateService,
  I18nService,
  LoadingEasterEggService,
  NetworkStatusService,
  ThemeService,
} from './core/services';
import { environment } from '../environments/environment';
import { clearBrowserStorage } from './core/testing/clear-browser-storage';

@Component({
  template: '',
})
class DummyShellRouteComponent {}

// Atraso curto e distinto do padrão para provar que o componente lê o token.
const TEST_NAVIGATION_DELAY_MS = 40;
const TEST_INITIAL_MIN_DISPLAY_MS = 1600;
const INITIAL_LOADING_SELECTOR = '[data-testid="initial-loading"]';
const INITIAL_FADE_MS = 200;
const buildTestConfig = (mode: LoadingMode): UiBehaviorConfig => ({
  ...uiBehaviorJson,
  loading: {
    ...uiBehaviorJson.loading,
    mode,
    soberNavigationLoading,
    navigationDelayMs: TEST_NAVIGATION_DELAY_MS,
    initialMinDisplayMs: TEST_INITIAL_MIN_DISPLAY_MS,
  },
});
// Os testes de tempo mínimo e frase valem para o modo festivo; os do sóbrio trocam este valor.
let loadingMode: LoadingMode = 'festive';
// Spinner de navegação no modo sóbrio (padrão do JSON: desligado).
let soberNavigationLoading = false;
// Relógio injetado (ms desde o início da página); por padrão já passou do tempo mínimo.
let clockMs = 2000;

describe('App', () => {
  const clearRootClasses = (): void => {
    document.documentElement.classList.remove(
      'app-dark',
      'app-theme-sober',
      'app-high-contrast',
      'app-font-large',
      'app-font-xlarge',
      'app-reduced-motion',
    );
    document.documentElement.removeAttribute('data-theme');
  };

  beforeEach(async () => {
    clockMs = 2000;
    loadingMode = 'festive';
    soberNavigationLoading = false;
    clearRootClasses();

    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter(routes),
        {
          provide: UI_BEHAVIOR_CONFIG,
          useFactory: (): UiBehaviorConfig => buildTestConfig(loadingMode),
        },
        { provide: APP_CLOCK_NOW, useValue: () => clockMs },
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
      ],
    }).compileComponents();
    clearBrowserStorage();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', {
      ui: {
        title: 'Kink Consent Manager',
        navDashboard: 'Dashboard',
        navHome: 'Início',
        navChecklist: 'Checklist',
        navExport: 'Exportar',
        privacyNotice: 'Privacidade local: seus dados permanecem exclusivamente no seu navegador.',
        footerCopyright: 'Todos os direitos reservados.',
        footerVersionLabel: 'Versão',
        footerBuildLabel: 'build',
        notificationsRegionLabel: 'Notificações',
        notificationCloseLabel: 'Fechar notificação',
        skipToContent: 'Ir direto para o conteúdo principal',
        themeToggleToDark: 'Ativar tema escuro',
        themeToggleToLight: 'Ativar tema claro',
        themeDarkActive: 'Tema escuro ativado.',
        themeLightActive: 'Tema claro ativado.',
        themeMenuLabel: 'Alterar tema',
        themeSoberLabel: 'Claro (Preto & Branco)',
        themeSoberDesc: 'Branco e preto, sem cores de destaque',
        themeSoberActive: 'Tema claro preto e branco ativado.',
        themeLightLabel: 'Claro (Vermelho)',
        themeLightDesc: 'Visual claro com destaques em vermelho',
        themeDarkRedLabel: 'Escuro (Vermelho)',
        themeDarkRedDesc: 'Visual escuro com destaques em vermelho',
        themeDarkRedActive: 'Tema escuro vermelho ativado.',
        themeDarkMonoLabel: 'Escuro (Preto & Branco)',
        themeDarkMonoDesc: 'Visual escuro só com preto, branco e cinza',
        themeDarkMonoActive: 'Tema escuro monocromático ativado.',
        languageMenuLabel: 'Alterar idioma',
        langPtBr: 'Português (Brasil)',
        langEnUs: 'English (US)',
        languageChanged: 'Idioma alterado para Português (Brasil).',
        accessibilityButtonLabel: 'Acessibilidade e leitura audiovisual',
        accessibilityPanelTitle: 'Acessibilidade & Audiovisual',
        accessibilityAudioAssist: 'Leitura em voz alta automática',
        accessibilityAudioAssistHint: 'Lê itens via navegador.',
        accessibilityVisualCaptions: 'Legendas visuais ao vivo',
        accessibilityVisualCaptionsHint: 'Exibe barra de legenda.',
        accessibilitySpeechRate: 'Velocidade da voz',
        accessibilitySpeechSlow: 'Lenta',
        accessibilitySpeechNormal: 'Normal',
        accessibilitySpeechFast: 'Rápida',
        accessibilityHighContrast: 'Alto contraste (WCAG AAA)',
        accessibilityHighContrastHint: 'Reforça bordas.',
        accessibilityFontSize: 'Tamanho do texto',
        accessibilityFontNormal: 'Padrão',
        accessibilityFontLarge: 'Grande',
        accessibilityFontXLarge: 'Extra',
        accessibilityReducedMotion: 'Reduzir animações',
        accessibilityReducedMotionHint: 'Desativa transições.',
        accessibilityReset: 'Restaurar padrões',
        accessibilityCaptionTitle: 'Legenda Audiovisual',
        accessibilityCaptionDismiss: 'Fechar legenda',
        accessibilityClosePanel: 'Fechar painel',
        accessibilitySpeechUnsupported: 'Síntese indisponível.',
        infoMenuLabel: 'Ajuda, privacidade e termos',
        footerHelpLink: 'Ajuda',
        footerPrivacyLink: 'Privacidade',
        footerTermsLink: 'Termos',
      },
    });
  });

  afterEach(() => {
    clearBrowserStorage();
    clearRootClasses();
    jest.restoreAllMocks();
  });

  it('should create the app shell', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should keep a clean topbar with brand link and utility controls without topbar nav clutter', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    const brandLink = el.querySelector<HTMLAnchorElement>('a.app-shell__brand');
    expect(brandLink?.getAttribute('href')).toBe('/');
    expect(el.querySelector('[data-testid="header-info-btn"]')).not.toBeNull();
    expect(el.querySelector('.app-shell__utilities')).not.toBeNull();
  });

  it('should include main landmark, router-outlet, live status region, and privacy notice with copyright and version', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('router-outlet')).not.toBeNull();
    expect(el.querySelector('main#main-content')).not.toBeNull();
    expect(el.querySelector('app-toast-container')).not.toBeNull();
    expect(el.querySelector('[role="status"]')).not.toBeNull();
    expect(el.textContent).toContain('Privacidade local');
    const footer = el.querySelector('footer.app-shell__footer');
    expect(footer?.textContent).toContain(String(new Date().getFullYear()));
    expect(footer?.textContent).toContain(environment.appName);
    expect(footer?.textContent).toContain('Todos os direitos reservados.');
    expect(footer?.textContent).toContain(
      `Versão ${environment.version} (build ${environment.buildDate})`,
    );
  });

  it('should configure lazy routes for dashboard and checklist with fallback redirect', () => {
    expect(routes.map((route) => route.path)).toEqual([
      '',
      'dashboard',
      'signin',
      'sign_up',
      'auth/forgot-password',
      'auth/reset-password',
      'auth/activate',
      'checklist',
      'profile',
      'download',
      'about',
      'help',
      'glossary',
      'glossario',
      'glosario',
      'contact',
      'contato',
      'support/feedback',
      'privacy',
      'privacidade',
      'terms/accept',
      'terms',
      'termos',
      'forbidden',
      'error',
      'not-found',
      '**',
    ]);
    expect(typeof routes[0]?.loadChildren).toBe('function');
    expect(routes[0]?.pathMatch).toBe('full');
    expect(routes[routes.length - 1]?.redirectTo).toBeUndefined();
    expect(typeof routes[routes.length - 1]?.loadChildren).toBe('function');
  });

  // Cenário: Seleção do tema sóbrio e escuro via menu de temas da barra superior.
  // Objetivo: Atualizar classes CSS na raiz do documento e anunciar o tema escolhido para leitores de tela.
  it('should switch themes via topbar theme menu and announce change', async () => {
    const fixture = TestBed.createComponent(App);
    const themeService = TestBed.inject(ThemeService);
    const accessibilityService = TestBed.inject(AccessibilityService);
    fixture.detectChanges();
    await fixture.whenStable();

    const themeBtn = fixture.nativeElement.querySelector(
      '.app-shell__icon-btn--theme',
    ) as HTMLButtonElement;
    expect(themeBtn.getAttribute('aria-expanded')).toBe('false');

    themeBtn.click();
    await fixture.whenStable();
    expect(themeBtn.getAttribute('aria-expanded')).toBe('true');

    const soberOption = fixture.nativeElement.querySelector(
      'button[data-theme-option="sober"]',
    ) as HTMLButtonElement;
    soberOption.click();
    await fixture.whenStable();

    expect(themeService.theme()).toBe('sober');
    expect(document.documentElement.classList.contains('app-theme-sober')).toBe(true);
    expect(accessibilityService.liveAnnouncement()).toBe('Tema claro preto e branco ativado.');

    themeBtn.click();
    await fixture.whenStable();
    const darkOption = fixture.nativeElement.querySelector(
      'button[data-theme-option="dark-red"]',
    ) as HTMLButtonElement;
    darkOption.click();
    await fixture.whenStable();

    expect(themeService.isDark()).toBe(true);
    expect(document.documentElement.classList.contains('app-dark')).toBe(true);
    expect(accessibilityService.liveAnnouncement()).toBe('Tema escuro vermelho ativado.');
  });

  // Cenário: Abertura do menu de globo e seleção de idioma na barra superior.
  // Objetivo: Alterar o idioma ativo no I18nService e sincronizar o atributo `<html lang>`.
  it('should switch application language via topbar globe menu and sync document lang', async () => {
    const fixture = TestBed.createComponent(App);
    const i18nService = TestBed.inject(I18nService);
    fixture.detectChanges();
    await fixture.whenStable();

    const langBtn = fixture.nativeElement.querySelector(
      '.app-shell__icon-btn--lang',
    ) as HTMLButtonElement;
    langBtn.click();
    await fixture.whenStable();

    const menuItems = Array.from(
      fixture.nativeElement.querySelectorAll('.app-shell__menu-item'),
    ) as HTMLButtonElement[];
    expect(menuItems).toHaveLength(3);

    menuItems[1].click();
    await fixture.whenStable();

    expect(i18nService.currentLang()).toBe('en-US');
    expect(document.documentElement.lang).toBe('en-US');
  });

  // Cenário: Abertura do painel audiovisual e ativação de legendas visuais ao vivo + alto contraste.
  // Objetivo: Renderizar a barra de legenda flutuante e aplicar a classe `app-high-contrast`.
  it('should open accessibility panel, toggle high contrast and visual captions, and render caption bar', async () => {
    const fixture = TestBed.createComponent(App);
    const accessibilityService = TestBed.inject(AccessibilityService);
    fixture.detectChanges();
    await fixture.whenStable();

    const accessibilityBtn = fixture.nativeElement.querySelector(
      '.app-shell__icon-btn--accessibility',
    ) as HTMLButtonElement;
    accessibilityBtn.click();
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('#accessibility-control-panel')).not.toBeNull();

    accessibilityService.toggleVisualCaptions();
    accessibilityService.toggleHighContrast();
    accessibilityService.announce('Item de teste anunciado');
    await fixture.whenStable();

    expect(document.documentElement.classList.contains('app-high-contrast')).toBe(true);
    const captionBar = fixture.nativeElement.querySelector('.app-shell__caption-bar');
    expect(captionBar).not.toBeNull();
    expect(captionBar.textContent).toContain('Item de teste anunciado');
  });

  // Cenário: Navegação por foco com leitura audiovisual ativada no shell principal.
  // Objetivo: Capturar `focusin` no componente raiz e encaminhar ao `AccessibilityService.announceElement`.
  it('should announce focused controls via AccessibilityService when captions are active', async () => {
    const fixture = TestBed.createComponent(App);
    const accessibilityService = TestBed.inject(AccessibilityService);
    accessibilityService.toggleVisualCaptions();
    fixture.detectChanges();
    await fixture.whenStable();

    const themeBtn = fixture.nativeElement.querySelector(
      '.app-shell__icon-btn--theme',
    ) as HTMLButtonElement;
    themeBtn.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    await fixture.whenStable();

    expect(accessibilityService.liveAnnouncement()).toBe('Alterar tema');
  });

  // Cenário: Clique no título `.app-shell__brand-title` no shell principal após navegação para `/checklist`.
  // Objetivo: Garantir que o roteador retorne imediatamente à rota `/`.
  it('should navigate back to / when clicking app-shell__brand-title from another route', async () => {
    const router = TestBed.inject(Router);
    router.resetConfig([
      { path: '', pathMatch: 'full', component: DummyShellRouteComponent },
      { path: 'checklist', component: DummyShellRouteComponent },
    ]);

    const fixture = TestBed.createComponent(App);
    await router.navigateByUrl('/checklist');
    fixture.detectChanges();
    await fixture.whenStable();

    const brandTitle = fixture.nativeElement.querySelector(
      '.app-shell__brand-title',
    ) as HTMLSpanElement;
    brandTitle.click();
    await fixture.whenStable();

    expect(router.url).toBe('/');
  });

  // Cenário: navegação lenta (ex.: chunk lazy ainda baixando).
  // Objetivo: exibir o loading global só depois do atraso e removê-lo ao fim da navegação.
  it('should show the navigation loading only after the delay on slow navigations', async () => {
    jest.useFakeTimers();
    const events = new Subject<RouterEvent>();
    const router = TestBed.inject(Router);
    jest.spyOn(router, 'events', 'get').mockReturnValue(events.asObservable());
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    // A primeira navegação (entrada) encerra o loading inicial; o fallback vale a partir da seguinte.
    events.next(new NavigationEnd(1, '/', '/'));
    jest.advanceTimersByTime(INITIAL_FADE_MS);

    events.next(new NavigationStart(2, '/checklist'));
    jest.advanceTimersByTime(TEST_NAVIGATION_DELAY_MS - 1);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="navigation-loading"]')).toBeNull();

    jest.advanceTimersByTime(1);
    fixture.detectChanges();
    expect(
      fixture.nativeElement.querySelector('[data-testid="navigation-loading"]'),
    ).not.toBeNull();
    expect(fixture.nativeElement.querySelector('router-outlet')).not.toBeNull();

    events.next(new NavigationEnd(2, '/checklist', '/checklist'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="navigation-loading"]')).toBeNull();
    jest.useRealTimers();
  });

  // Cenário: navegação rápida que termina antes do atraso.
  // Objetivo: nunca exibir o loading (sem piscar).
  it('should not show the navigation loading on fast navigations', () => {
    jest.useFakeTimers();
    const events = new Subject<RouterEvent>();
    const router = TestBed.inject(Router);
    jest.spyOn(router, 'events', 'get').mockReturnValue(events.asObservable());
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    events.next(new NavigationStart(1, '/checklist'));
    jest.advanceTimersByTime(50);
    events.next(new NavigationEnd(1, '/checklist', '/checklist'));
    jest.advanceTimersByTime(TEST_NAVIGATION_DELAY_MS * 2);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="navigation-loading"]')).toBeNull();
    jest.useRealTimers();
  });

  // Cenário: easter egg ativo no shell.
  // Objetivo: exibir o overlay com o loading e fechá-lo com Esc.
  it('should show the easter egg overlay when visible and close it on Escape', async () => {
    jest.useFakeTimers();
    const fixture = TestBed.createComponent(App);
    const easterEgg = TestBed.inject(LoadingEasterEggService);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="loading-easter-egg"]')).toBeNull();

    easterEgg.trigger();
    fixture.detectChanges();
    const overlay = fixture.nativeElement.querySelector('[data-testid="loading-easter-egg"]');
    expect(overlay).not.toBeNull();
    expect(overlay.querySelector('app-loading')).not.toBeNull();
    expect(overlay.querySelector('app-devil-figure')).not.toBeNull();
    expect(overlay.querySelector('.app-loading__tagline')).not.toBeNull();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();

    expect(easterEgg.visible()).toBe(false);
    expect(fixture.nativeElement.querySelector('[data-testid="loading-easter-egg"]')).toBeNull();
    jest.useRealTimers();
  });

  // Cenário: primeira carga, troca de página, só query e âncora.
  // Objetivo: focar o conteúdo principal apenas quando o caminho muda depois da primeira navegação.
  it('should focus the main content only when the page changes', () => {
    // Arrange
    const events = new Subject<RouterEvent>();
    jest.spyOn(TestBed.inject(Router), 'events', 'get').mockReturnValue(events.asObservable());
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const main = (fixture.nativeElement as HTMLElement).querySelector('main')!;
    const focus = jest.spyOn(main, 'focus');

    // Act
    events.next(new NavigationEnd(1, '/dashboard', '/dashboard'));
    events.next(new NavigationEnd(2, '/about', '/about'));
    events.next(new NavigationEnd(3, '/about?x=1', '/about?x=1'));
    events.next(new NavigationEnd(4, '/help#topic', '/help#topic'));

    // Assert
    expect(focus).toHaveBeenCalledTimes(1);
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
  });

  // Cenário: modo festivo, rota não indexável, navegação inicial rápida (300 ms) e relógio no início da página.
  // Objetivo: manter o loading inicial até o tempo mínimo de 1600 ms e só então removê-lo (após o fade).
  it('should keep the initial loading until the minimum display time elapses on non-indexable routes', () => {
    jest.useFakeTimers();
    clockMs = 0;
    const events = new Subject<RouterEvent>();
    jest.spyOn(TestBed.inject(Router), 'events', 'get').mockReturnValue(events.asObservable());
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector(INITIAL_LOADING_SELECTOR)).not.toBeNull();
    expect(el.querySelector('main')?.getAttribute('aria-busy')).toBe('true');

    jest.advanceTimersByTime(300);
    events.next(new NavigationEnd(1, '/dashboard', '/dashboard'));
    jest.advanceTimersByTime(TEST_INITIAL_MIN_DISPLAY_MS - 300 - 1);
    fixture.detectChanges();
    expect(el.querySelector(INITIAL_LOADING_SELECTOR)).not.toBeNull();
    expect(el.querySelector('.app-shell__initial-loading--leaving')).toBeNull();

    jest.advanceTimersByTime(1);
    fixture.detectChanges();
    expect(el.querySelector('.app-shell__initial-loading--leaving')).not.toBeNull();

    jest.advanceTimersByTime(INITIAL_FADE_MS);
    fixture.detectChanges();
    expect(el.querySelector(INITIAL_LOADING_SELECTOR)).toBeNull();
    expect(el.querySelector('main')?.hasAttribute('aria-busy')).toBe(false);
    jest.useRealTimers();
  });

  // Cenário: reload em conexão lenta, com o relógio já em 2000 ms na criação.
  // Objetivo: não acrescentar espera; o overlay some logo após a primeira navegação.
  it('should hide the initial loading right after the first navigation when the minimum already elapsed', () => {
    jest.useFakeTimers();
    clockMs = 2000;
    const events = new Subject<RouterEvent>();
    jest.spyOn(TestBed.inject(Router), 'events', 'get').mockReturnValue(events.asObservable());
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector(INITIAL_LOADING_SELECTOR)).not.toBeNull();

    events.next(new NavigationEnd(1, '/dashboard', '/dashboard'));
    jest.advanceTimersByTime(INITIAL_FADE_MS);
    fixture.detectChanges();

    expect(el.querySelector(INITIAL_LOADING_SELECTOR)).toBeNull();
    jest.useRealTimers();
  });

  // Cenário: modo festivo entrando na home pública (rota indexável) com o relógio no início da página.
  // Objetivo: não aplicar o tempo mínimo; o overlay some logo após a primeira navegação.
  it('should skip the minimum display time on the first indexable route', () => {
    jest.useFakeTimers();
    clockMs = 0;
    const events = new Subject<RouterEvent>();
    jest.spyOn(TestBed.inject(Router), 'events', 'get').mockReturnValue(events.asObservable());
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector(INITIAL_LOADING_SELECTOR)).not.toBeNull();

    events.next(new NavigationEnd(1, '/about', '/about'));
    jest.advanceTimersByTime(INITIAL_FADE_MS);
    fixture.detectChanges();

    expect(el.querySelector(INITIAL_LOADING_SELECTOR)).toBeNull();
    jest.useRealTimers();
  });

  // Cenário: movimento reduzido ligado nas preferências de acessibilidade.
  // Objetivo: não esperar o mínimo nem fazer fade; some na primeira navegação concluída.
  it('should hide the initial loading on the first navigation without waiting when motion is reduced', () => {
    jest.useFakeTimers();
    clockMs = 0;
    TestBed.inject(AccessibilityService).toggleReducedMotion();
    const events = new Subject<RouterEvent>();
    jest.spyOn(TestBed.inject(Router), 'events', 'get').mockReturnValue(events.asObservable());
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector(INITIAL_LOADING_SELECTOR)).not.toBeNull();

    events.next(new NavigationEnd(1, '/', '/'));
    fixture.detectChanges();

    expect(el.querySelector(INITIAL_LOADING_SELECTOR)).toBeNull();
    jest.useRealTimers();
  });

  // Cenário: a primeira navegação é cancelada por redirect de guard (UrlTree) e outra a sucede.
  // Objetivo: manter o loading inicial até a navegação seguinte terminar.
  it('should keep the initial loading when the first navigation is cancelled by a guard redirect', () => {
    jest.useFakeTimers();
    clockMs = 0;
    TestBed.inject(AccessibilityService).toggleReducedMotion();
    const events = new Subject<RouterEvent>();
    jest.spyOn(TestBed.inject(Router), 'events', 'get').mockReturnValue(events.asObservable());
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    events.next(new NavigationStart(1, '/profile'));
    events.next(
      new NavigationCancel(1, '/profile', 'redirect', NavigationCancellationCode.Redirect),
    );
    fixture.detectChanges();
    expect(el.querySelector(INITIAL_LOADING_SELECTOR)).not.toBeNull();

    events.next(new NavigationEnd(2, '/login', '/login'));
    fixture.detectChanges();

    expect(el.querySelector(INITIAL_LOADING_SELECTOR)).toBeNull();
    jest.useRealTimers();
  });

  // Cenário: navegação inicial lenta, além do atraso do fallback de navegação.
  // Objetivo: o loading de navegação não aparece junto com o overlay inicial.
  it('should not show the navigation fallback while the initial loading is visible', () => {
    jest.useFakeTimers();
    const events = new Subject<RouterEvent>();
    jest.spyOn(TestBed.inject(Router), 'events', 'get').mockReturnValue(events.asObservable());
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    events.next(new NavigationStart(1, '/'));
    jest.advanceTimersByTime(TEST_NAVIGATION_DELAY_MS * 3);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector(INITIAL_LOADING_SELECTOR)).not.toBeNull();
    expect(el.querySelector('[data-testid="navigation-loading"]')).toBeNull();
    jest.useRealTimers();
  });

  // Cenário: overlay inicial renderizado.
  // Objetivo: usar a chave de continuidade com o splash (loadingTaglineDefault2), sem sorteio.
  it('should render the initial loading with the splash continuity tagline key', async () => {
    TestBed.inject(TranslateService).setTranslation('pt-BR', {
      ui: { loadingTaglineDefault2: 'Ajoelhe-se, servidor. Temos visitas chegando…' },
    });
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();

    const tagline = (fixture.nativeElement as HTMLElement).querySelector(
      `${INITIAL_LOADING_SELECTOR} .app-loading__tagline`,
    );
    expect(tagline?.textContent).toContain('Ajoelhe-se, servidor');
  });

  // Cenário: modo sóbrio, entrada com o relógio no início da página e uma rota não indexável.
  // Objetivo: não aplicar o tempo mínimo; o overlay (spinner, sem frase) some logo após a primeira navegação.
  it('should not apply the minimum display time in sober mode', () => {
    jest.useFakeTimers();
    loadingMode = 'sober';
    clockMs = 0;
    const events = new Subject<RouterEvent>();
    jest.spyOn(TestBed.inject(Router), 'events', 'get').mockReturnValue(events.asObservable());
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector(`${INITIAL_LOADING_SELECTOR} app-spinner-figure`)).not.toBeNull();
    expect(el.querySelector(`${INITIAL_LOADING_SELECTOR} app-devil-figure`)).toBeNull();
    expect(el.querySelector(`${INITIAL_LOADING_SELECTOR} .app-loading__tagline`)).toBeNull();
    expect(el.querySelector('.app-shell__initial-loading--themed')).not.toBeNull();

    events.next(new NavigationEnd(1, '/dashboard', '/dashboard'));
    jest.advanceTimersByTime(INITIAL_FADE_MS);
    fixture.detectChanges();

    expect(el.querySelector(INITIAL_LOADING_SELECTOR)).toBeNull();
    jest.useRealTimers();
  });

  // Cenário: modo sóbrio com soberNavigationLoading desligado (padrão) e navegação lenta.
  // Objetivo: trocar de página sem spinner de navegação.
  it('should not show the navigation spinner in sober mode when soberNavigationLoading is off', () => {
    // Arrange
    jest.useFakeTimers();
    loadingMode = 'sober';
    soberNavigationLoading = false;
    const events = new Subject<RouterEvent>();
    jest.spyOn(TestBed.inject(Router), 'events', 'get').mockReturnValue(events.asObservable());
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    events.next(new NavigationEnd(1, '/dashboard', '/dashboard'));
    jest.advanceTimersByTime(INITIAL_FADE_MS);
    fixture.detectChanges();

    // Act
    events.next(new NavigationStart(2, '/checklist'));
    jest.advanceTimersByTime(TEST_NAVIGATION_DELAY_MS * 10);
    fixture.detectChanges();

    // Assert
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('[data-testid="navigation-loading"]'),
    ).toBeNull();
    jest.useRealTimers();
  });

  // Cenário: modo sóbrio com soberNavigationLoading ligado e navegação lenta.
  // Objetivo: manter o atraso de 150 ms (aqui o valor de teste) e usar o spinner neutro.
  it('should show the neutral spinner as navigation fallback in sober mode when enabled', () => {
    jest.useFakeTimers();
    loadingMode = 'sober';
    soberNavigationLoading = true;
    const events = new Subject<RouterEvent>();
    jest.spyOn(TestBed.inject(Router), 'events', 'get').mockReturnValue(events.asObservable());
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    events.next(new NavigationEnd(1, '/dashboard', '/dashboard'));
    jest.advanceTimersByTime(INITIAL_FADE_MS);
    fixture.detectChanges();

    events.next(new NavigationStart(2, '/checklist'));
    jest.advanceTimersByTime(TEST_NAVIGATION_DELAY_MS);
    fixture.detectChanges();

    const fallback = (fixture.nativeElement as HTMLElement).querySelector(
      '[data-testid="navigation-loading"]',
    );
    expect(fallback?.querySelector('app-spinner-figure')).not.toBeNull();
    jest.useRealTimers();
  });

  // Cenário: modo festivo com navegação lenta entre rotas.
  // Objetivo: o loading de navegação usar sempre o spinner sóbrio, sem o diabinho.
  it('should show the neutral spinner as navigation fallback in festive mode', () => {
    jest.useFakeTimers();
    loadingMode = 'festive';
    const events = new Subject<RouterEvent>();
    jest.spyOn(TestBed.inject(Router), 'events', 'get').mockReturnValue(events.asObservable());
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    events.next(new NavigationEnd(1, '/dashboard', '/dashboard'));
    jest.advanceTimersByTime(INITIAL_FADE_MS);
    fixture.detectChanges();

    events.next(new NavigationStart(2, '/checklist'));
    jest.advanceTimersByTime(TEST_NAVIGATION_DELAY_MS);
    fixture.detectChanges();

    const fallback = (fixture.nativeElement as HTMLElement).querySelector(
      '[data-testid="navigation-loading"]',
    );
    expect(fallback?.querySelector('app-spinner-figure')).not.toBeNull();
    expect(fallback?.querySelector('app-devil-figure')).toBeNull();
    jest.useRealTimers();
  });

  // Cenário: modo sóbrio com o easter egg disparado.
  // Objetivo: o easter egg continuar sempre ativo, com o diabinho e a frase.
  it('should keep the easter egg with the devil and tagline in sober mode', () => {
    jest.useFakeTimers();
    loadingMode = 'sober';
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    TestBed.inject(LoadingEasterEggService).trigger();
    fixture.detectChanges();

    const overlay = (fixture.nativeElement as HTMLElement).querySelector(
      '[data-testid="loading-easter-egg"]',
    );
    expect(overlay?.querySelector('app-devil-figure')).not.toBeNull();
    expect(overlay?.querySelector('.app-loading__tagline')).not.toBeNull();
    jest.useRealTimers();
  });

  // Cenário: shell com o aviso de conexão restaurada ativo.
  // Objetivo: renderizar o banner de status logo após o header e antes do conteúdo principal.
  it('should render the status banner between the header and the main content', () => {
    const fixture = TestBed.createComponent(App);
    const network = TestBed.inject(NetworkStatusService);
    window.dispatchEvent(new Event('offline'));
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    const banner = root.querySelector('app-status-banner');
    expect(banner).not.toBeNull();
    expect(banner?.querySelector('[data-testid="status-banner"]')).not.toBeNull();
    expect(banner?.previousElementSibling?.tagName.toLowerCase()).toBe('app-header');
    const stickyTop = banner?.parentElement;
    expect(stickyTop?.classList.contains('app-shell__sticky-top')).toBe(true);
    expect(stickyTop?.nextElementSibling?.id).toBe('main-content');
    expect(network.offline()).toBe(true);
    window.dispatchEvent(new Event('online'));
  });

  // Cenário: preenchimento em cada modo e outra página.
  // Objetivo: o "Voltar ao topo" some no celular em todos os modos de preenchimento e só neles.
  it.each<[string, ChecklistViewMode, boolean]>([
    ['/checklist/fill', 'quick_fill', true],
    ['/checklist/fill', 'stepper', true],
    ['/checklist/fill', 'classic', true],
    ['/checklist/fill', 'full', true],
    ['/dashboard', 'quick_fill', false],
  ])('should hide back to top on handset for %s in %s mode: %s', (url, mode, hidden) => {
    // Arrange
    const events = new Subject<RouterEvent>();
    jest.spyOn(TestBed.inject(Router), 'events', 'get').mockReturnValue(events);
    const fixture = TestBed.createComponent(App);
    TestBed.inject(ChecklistStateService).setViewMode(mode);

    // Act
    events.next(new NavigationEnd(1, url, url));
    fixture.detectChanges();

    // Assert
    const button = (fixture.nativeElement as HTMLElement).querySelector('.back-to-top');
    expect(button?.classList.contains('back-to-top--hidden-on-handset')).toBe(hidden);
  });
});
