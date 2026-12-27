import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import {
  AccessibilityService,
  AuthService,
  I18nService,
  LoadingEasterEggService,
  ThemeService,
  UserProfileStateService,
} from '../../core/services';
import { UI_BEHAVIOR_CONFIG } from '../../core/config/ui-behavior.config';
import { AppHeaderComponent } from './app-header.component';
import { clearBrowserStorage } from '../../core/testing/clear-browser-storage';

@Component({
  template: '',
})
class DummyRouteComponent {}

const FAKE_TIMERS_EXCEPT_DATE = [
  'hrtime',
  'nextTick',
  'performance',
  'queueMicrotask',
  'requestAnimationFrame',
  'cancelAnimationFrame',
  'requestIdleCallback',
  'cancelIdleCallback',
  'setImmediate',
  'clearImmediate',
  'setInterval',
  'clearInterval',
  'setTimeout',
  'clearTimeout',
] as const;

describe('AppHeaderComponent', () => {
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
    clearRootClasses();

    await TestBed.configureTestingModule({
      imports: [AppHeaderComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([
          { path: 'dashboard', component: DummyRouteComponent },
          { path: 'checklist', component: DummyRouteComponent },
          { path: 'help', component: DummyRouteComponent },
          { path: 'signin', component: DummyRouteComponent },
          { path: 'sign_up', component: DummyRouteComponent },
        ]),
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
        navPanel: 'Painel',
        navChecklist: 'Checklist',
        navDownload: 'Download',
        navGlossary: 'Glossário',
        navHelp: 'Ajuda',
        navSignIn: 'Entrar',
        navSignUp: 'Criar conta',
        navPrimaryAriaLabel: 'Navegação principal',
        navMobileToggle: 'Abrir ou fechar menu',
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
        accessibilityStopReading: 'Parar leitura',
        accessibilityClosePanel: 'Fechar painel',
        accessibilitySpeechUnsupported: 'Síntese indisponível.',
        authUserMenuLabel: 'Conta do usuário',
        authLogoutButton: 'Sair da conta',
        authLogoutSuccess: 'Sessão encerrada com sucesso.',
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
    jest.useRealTimers();
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('should render brand link pointing to / and utility controls', async () => {
    const fixture = TestBed.createComponent(AppHeaderComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    const brandLink = el.querySelector<HTMLAnchorElement>('a.app-shell__brand');
    expect(brandLink?.getAttribute('href')).toBe('/');
    expect(brandLink?.getAttribute('title')).toContain('Kink Consent Manager');
    expect(brandLink?.getAttribute('aria-label')).toBe('Kink Consent Manager — Início');
    const brandMark = el.querySelector('app-brand-mark.app-shell__brand-icon');
    expect(brandMark?.getAttribute('title')).toBe('Kink Consent Manager');
    expect(brandMark?.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(el.querySelector('.app-shell__brand-title')?.textContent?.trim()).toBe(
      'Kink Consent Manager',
    );
    expect(el.querySelector('.app-shell__brand-title')?.getAttribute('title')).toBe(
      'Kink Consent Manager — Início',
    );
    expect(el.querySelector('.app-shell__lang-pill')?.textContent?.trim()).toBe('BR');
    expect(el.querySelector('[data-testid="header-nav-home"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="header-nav-dashboard"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="header-nav-checklist"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="header-nav-download"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="header-nav-help"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="header-nav-signin"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="header-nav-signup"]')).toBeNull();
    expect(el.querySelector('[data-testid="header-mobile-nav-toggle"]')).not.toBeNull();
  });

  // Cenário: marca do header com ícone estático e diabinho com tridente para o hover.
  // Objetivo: o diabinho existe e fica oculto aos leitores de tela; a marca é decorativa e o nome fica no link.
  it('should render a decorative devil next to the brand icon', async () => {
    const fixture = TestBed.createComponent(AppHeaderComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const badge = (fixture.nativeElement as HTMLElement).querySelector('.app-shell__brand-badge');
    const devilWrapper = badge?.querySelector('.app-shell__brand-devil');
    expect(devilWrapper?.getAttribute('aria-hidden')).toBe('true');
    expect(devilWrapper?.querySelector('app-devil-figure')).not.toBeNull();
    expect(devilWrapper?.querySelector('app-devil-figure')?.classList).toContain(
      'app-devil-figure--trident',
    );
    expect(badge?.querySelector('app-brand-mark.app-shell__brand-icon')).not.toBeNull();
    expect(badge?.querySelector('img')).toBeNull();
  });

  // Cenário: Clique direto no título `.app-shell__brand-title` estando em outra rota e com menu aberto.
  // Objetivo: Garantir que o clique navegue para `/` e feche popovers abertos do cabeçalho.
  it('should navigate to / and close open popovers when clicking app-shell__brand-title', async () => {
    const fixture = TestBed.createComponent(AppHeaderComponent);
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/checklist');
    fixture.detectChanges();
    await fixture.whenStable();

    const langBtn = fixture.nativeElement.querySelector(
      '.app-shell__icon-btn--lang',
    ) as HTMLButtonElement;
    langBtn.click();
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('.app-shell__popover--menu')).not.toBeNull();

    const brandTitle = fixture.nativeElement.querySelector(
      '.app-shell__brand-title',
    ) as HTMLSpanElement;
    brandTitle.click();
    await fixture.whenStable();

    expect(router.url).toBe('/');
    expect(fixture.nativeElement.querySelector('.app-shell__popover--menu')).toBeNull();
  });

  // Cenário: Verificação dos atributos title em todos os botões utilitários e ícones do cabeçalho.
  // Objetivo: Garantir que controles visuais e ícones exponham metadados descritivos para leitores audiovisuais.
  it('should expose title attributes on header utility buttons and icons', async () => {
    const fixture = TestBed.createComponent(AppHeaderComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    const buttons = Array.from(
      el.querySelectorAll<HTMLButtonElement>('.app-shell__utilities button'),
    );
    expect(buttons).toHaveLength(4);
    for (const btn of buttons) {
      expect(btn.getAttribute('title')?.trim().length).toBeGreaterThan(0);
    }

    const icons = Array.from(el.querySelectorAll<HTMLElement>('i'));
    expect(icons.length).toBeGreaterThan(0);
    for (const icon of icons) {
      expect(icon.getAttribute('title')?.trim().length).toBeGreaterThan(0);
    }
  });

  // Cenário: Abertura do menu de temas na barra superior com as 4 opções fixas.
  // Objetivo: Renderizar Claro B&W, Claro Vermelho, Escuro B&W e Escuro Vermelho; alternar e anunciar.
  it('should open theme menu with 4 fixed presets, apply sober/dark-red themes, and announce selection', async () => {
    const fixture = TestBed.createComponent(AppHeaderComponent);
    const themeService = TestBed.inject(ThemeService);
    const accessibilityService = TestBed.inject(AccessibilityService);
    fixture.detectChanges();
    await fixture.whenStable();

    const themeBtn = fixture.nativeElement.querySelector(
      '.app-shell__icon-btn--theme',
    ) as HTMLButtonElement;
    themeBtn.click();
    await fixture.whenStable();

    const menu = fixture.nativeElement.querySelector('.app-shell__popover--theme-menu');
    expect(menu).not.toBeNull();
    const options = Array.from(
      fixture.nativeElement.querySelectorAll('.app-shell__theme-item'),
    ) as HTMLButtonElement[];
    expect(options.map((item) => item.getAttribute('data-theme-option'))).toEqual([
      'sober',
      'light',
      'dark-mono',
      'dark-red',
    ]);
    for (const option of options) {
      expect(option.getAttribute('title')?.trim().length).toBeGreaterThan(0);
    }

    options[0].click();
    await fixture.whenStable();
    expect(themeService.theme()).toBe('sober');
    expect(themeService.isSober()).toBe(true);
    expect(document.documentElement.classList.contains('app-theme-sober')).toBe(true);
    expect(document.documentElement.getAttribute('data-theme')).toBe('sober');
    expect(accessibilityService.liveAnnouncement()).toBe('Tema claro preto e branco ativado.');
    expect(fixture.nativeElement.querySelector('.app-shell__popover--theme-menu')).toBeNull();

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

  it('should open language menu, switch language, and close on escape or outside click', async () => {
    const fixture = TestBed.createComponent(AppHeaderComponent);
    const i18nService = TestBed.inject(I18nService);
    fixture.detectChanges();
    await fixture.whenStable();

    const langBtn = fixture.nativeElement.querySelector(
      '.app-shell__icon-btn--lang',
    ) as HTMLButtonElement;
    langBtn.click();
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('.app-shell__popover--menu')).not.toBeNull();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.app-shell__popover--menu')).toBeNull();

    langBtn.click();
    await fixture.whenStable();
    const items = Array.from(
      fixture.nativeElement.querySelectorAll('.app-shell__menu-item'),
    ) as HTMLButtonElement[];
    items[1].click();
    await fixture.whenStable();

    expect(i18nService.currentLang()).toBe('en-US');
    expect(fixture.nativeElement.querySelector('.app-shell__popover--menu')).toBeNull();
  });

  it('should open accessibility panel and reset preferences', async () => {
    const fixture = TestBed.createComponent(AppHeaderComponent);
    const accessibilityService = TestBed.inject(AccessibilityService);
    fixture.detectChanges();
    await fixture.whenStable();

    const accessibilityBtn = fixture.nativeElement.querySelector(
      '.app-shell__icon-btn--accessibility',
    ) as HTMLButtonElement;
    accessibilityBtn.click();
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('#accessibility-control-panel')).not.toBeNull();

    accessibilityService.toggleHighContrast();
    await fixture.whenStable();
    expect(accessibilityService.highContrast()).toBe(true);

    const resetBtn = fixture.nativeElement.querySelector(
      '.app-shell__reset-btn',
    ) as HTMLButtonElement;
    expect(resetBtn.disabled).toBe(false);
    resetBtn.click();
    await fixture.whenStable();

    expect(accessibilityService.highContrast()).toBe(false);
  });

  // Cenário: Usuário autenticado visualizando a barra superior nos quatro temas.
  // Objetivo: Exibir o botão de usuário com ícone temático e permitir abrir o menu da conta e encerrar a sessão.
  it('should render themed user icon when authenticated, open account menu, and sign out', async () => {
    const themeService = TestBed.inject(ThemeService);
    const authService = TestBed.inject(AuthService);
    const profileState = TestBed.inject(UserProfileStateService);
    const httpTesting = TestBed.inject(HttpTestingController);

    authService.login({ loginOrEmail: 'ana.silva', password: 'Strong@123' }).subscribe();
    httpTesting.expectOne('/api/v1/auth/login').flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        user: {
          id: 42,
          login: 'ana.silva',
          isActive: true,
          createdAt: '2026-11-26T00:00:00Z',
        },
        accessToken: 'jwt-access-token',
        expiresAtUtc: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      },
    });

    const fixture = TestBed.createComponent(AppHeaderComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const profileReq = httpTesting.expectOne((r) => r.url.includes('/api/v1/profile'));
    profileReq.flush(null, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    const userBtn = el.querySelector<HTMLButtonElement>('[data-testid="header-user-btn"]');
    expect(userBtn).not.toBeNull();
    expect(userBtn?.classList.contains('app-shell__icon-btn--user')).toBe(true);
    expect(userBtn?.getAttribute('title')).toContain('ana.silva');
    expect(userBtn?.getAttribute('title')).not.toContain('@ana.silva');

    const userIcon = userBtn?.querySelector<HTMLElement>('i.fa-user.app-shell__user-icon');
    expect(userIcon).not.toBeNull();
    expect(userIcon?.getAttribute('title')).toContain('ana.silva');

    for (const mode of ['sober', 'light', 'dark-mono', 'dark-red'] as const) {
      themeService.setTheme(mode);
      fixture.detectChanges();
      await fixture.whenStable();
      expect(document.documentElement.getAttribute('data-theme')).toBe(mode);
      expect(el.querySelector('[data-testid="header-user-btn"]')).not.toBeNull();
    }

    profileState.setDisplayName('Ana Silva');
    userBtn?.click();
    fixture.detectChanges();
    await fixture.whenStable();

    const menu = el.querySelector('.app-shell__popover--user-menu');
    expect(menu).not.toBeNull();
    expect(menu?.textContent).toContain('Ana Silva');
    expect(menu?.textContent).not.toContain('@ana.silva');
    expect(menu?.textContent).not.toContain('ana@exemplo.com');

    const logoutBtn = el.querySelector<HTMLButtonElement>('[data-testid="header-user-logout"]');
    expect(logoutBtn).not.toBeNull();
    logoutBtn?.click();

    const req = httpTesting.expectOne('/api/v1/auth/logout');
    expect(req.request.method).toBe('POST');
    req.flush({ isSuccess: true, data: true });

    fixture.detectChanges();
    await fixture.whenStable();

    expect(authService.user()).toBeNull();
    expect(el.querySelector('[data-testid="header-user-btn"]')).toBeNull();
    httpTesting.verify();
  });

  // Cenário: Duplo clique no badge e no título da marca do cabeçalho.
  // Objetivo: Acionar o easter egg do loading animado em ambos os alvos.
  it.each(['.app-shell__brand', '.app-shell__brand-badge', '.app-shell__brand-title'])(
    'should trigger the loading easter egg on dblclick of %s',
    async (selector) => {
      const fixture = TestBed.createComponent(AppHeaderComponent);
      const easterEgg = TestBed.inject(LoadingEasterEggService);
      const triggerSpy = jest.spyOn(easterEgg, 'trigger').mockImplementation(() => undefined);
      fixture.detectChanges();
      await fixture.whenStable();

      const target = fixture.nativeElement.querySelector(selector) as HTMLElement;
      target.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));

      expect(triggerSpy).toHaveBeenCalledTimes(1);
    },
  );

  // Cenário: Clique simples de mouse (detail 1) no título da marca.
  // Objetivo: Navegar para a home só depois da janela de duplo clique configurada no ui-behavior.json.
  it('should navigate home only after the double-click window on a single mouse click', async () => {
    const fixture = TestBed.createComponent(AppHeaderComponent);
    const router = TestBed.inject(Router);
    const windowMs = TestBed.inject(UI_BEHAVIOR_CONFIG).loading.brandDoubleClickWindowMs;
    fixture.detectChanges();
    await fixture.whenStable();
    const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);
    jest.useFakeTimers();

    const brandTitle = fixture.nativeElement.querySelector(
      '.app-shell__brand-title',
    ) as HTMLElement;
    brandTitle.dispatchEvent(
      new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }),
    );
    jest.advanceTimersByTime(windowMs - 1);
    const navigatedBeforeWindow = navigateSpy.mock.calls.length;
    jest.advanceTimersByTime(1);
    jest.useRealTimers();

    expect(navigatedBeforeWindow).toBe(0);
    expect(navigateSpy).toHaveBeenCalledTimes(1);
  });

  // Cenário: Duplo clique de mouse real (click detail 1, click detail 2 e dblclick) no título e no badge.
  // Objetivo: Abrir apenas o easter egg, sem navegar para a home.
  it.each(['.app-shell__brand', '.app-shell__brand-badge', '.app-shell__brand-title'])(
    'should open only the easter egg without navigating on a mouse double click of %s',
    async (selector) => {
      const fixture = TestBed.createComponent(AppHeaderComponent);
      const router = TestBed.inject(Router);
      const easterEgg = TestBed.inject(LoadingEasterEggService);
      const windowMs = TestBed.inject(UI_BEHAVIOR_CONFIG).loading.brandDoubleClickWindowMs;
      const triggerSpy = jest.spyOn(easterEgg, 'trigger').mockImplementation(() => undefined);
      fixture.detectChanges();
      await fixture.whenStable();
      const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);
      jest.useFakeTimers();

      const target = fixture.nativeElement.querySelector(selector) as HTMLElement;
      target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
      target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 2 }));
      target.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, detail: 2 }));
      jest.advanceTimersByTime(windowMs * 2);
      jest.useRealTimers();

      expect(triggerSpy).toHaveBeenCalledTimes(1);
      expect(navigateSpy).not.toHaveBeenCalled();
    },
  );

  // Cenário: dia com campanha cadastrada no i18n (brandCampaign*). Objetivo: o title do ícone da marca mostra o texto da campanha.
  it('should show the campaign text in the brand icon title on a campaign day', async () => {
    jest.useFakeTimers({ now: new Date(2031, 10, 20), doNotFake: [...FAKE_TIMERS_EXCEPT_DATE] });
    TestBed.inject(TranslateService).setTranslation(
      'pt-BR',
      { ui: { brandCampaign1120: 'Consciência Negra', brandCampaign1120_2: 'Memória Trans' } },
      true,
    );
    const fixture = TestBed.createComponent(AppHeaderComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const mark = (fixture.nativeElement as HTMLElement).querySelector(
      'app-brand-mark.app-shell__brand-icon',
    );
    expect(mark?.getAttribute('title')).toBe('Consciência Negra\nMemória Trans');
    expect(mark?.getAttribute('data-brand-version')).toBe('black-consciousness');
  });

  // Cenário: dia sem campanha. Objetivo: o title do ícone continua sendo o título da aplicação.
  it('should keep the default brand icon title when there is no campaign', async () => {
    jest.useFakeTimers({ now: new Date(2031, 3, 2), doNotFake: [...FAKE_TIMERS_EXCEPT_DATE] });
    // Arrange
    TestBed.inject(TranslateService).setTranslation(
      'pt-BR',
      { ui: { brandCampaign1120: 'Consciência Negra' } },
      true,
    );
    const fixture = TestBed.createComponent(AppHeaderComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    // Act
    const mark = (fixture.nativeElement as HTMLElement).querySelector(
      'app-brand-mark.app-shell__brand-icon',
    );

    // Assert
    expect(mark?.getAttribute('title')).toBe('Kink Consent Manager');
    expect(mark?.getAttribute('data-brand-version')).toBe('default');
  });

  // Cenário: 25/12 (temporada de Natal). Objetivo: a marca mostra a versão christmas e o hover segue com o tridente.
  it('should render the christmas brand version and keep the trident devil on hover', async () => {
    jest.useFakeTimers({ now: new Date(2031, 11, 25), doNotFake: [...FAKE_TIMERS_EXCEPT_DATE] });
    // Arrange
    const fixture = TestBed.createComponent(AppHeaderComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    // Act
    const badge = (fixture.nativeElement as HTMLElement).querySelector('.app-shell__brand-badge');

    // Assert
    expect(
      badge
        ?.querySelector('app-brand-mark.app-shell__brand-icon')
        ?.getAttribute('data-brand-version'),
    ).toBe('christmas');
    const devil = badge?.querySelector('.app-shell__brand-devil');
    expect(devil?.getAttribute('aria-hidden')).toBe('true');
    expect(devil?.querySelector('app-devil-figure.app-devil-figure--trident')).not.toBeNull();
  });

  // Cenário: menu de navegação do celular fechado e depois aberto.
  // Objetivo: botão e painel descrevem o diálogo, para os atalhos do preenchimento não agirem por trás dele.
  it('should describe the mobile navigation as a dialog', async () => {
    // Arrange
    const fixture = TestBed.createComponent(AppHeaderComponent);
    await fixture.whenStable();
    const host = fixture.nativeElement as HTMLElement;
    const toggle = host.querySelector<HTMLButtonElement>(
      '[data-testid="header-mobile-nav-toggle"]',
    )!;
    const closedControls = toggle.getAttribute('aria-controls');

    // Act
    toggle.click();
    await fixture.whenStable();

    // Assert
    expect(toggle.getAttribute('aria-haspopup')).toBe('dialog');
    expect(closedControls).toBeNull();
    expect(toggle.getAttribute('aria-controls')).toBe('app-shell-mobile-nav');
    expect(host.querySelector('#app-shell-mobile-nav')?.getAttribute('role')).toBe('dialog');
  });
});
