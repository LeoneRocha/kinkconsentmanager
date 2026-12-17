import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { environment } from '../../../environments/environment';
import { AppFooterComponent } from './app-footer.component';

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

describe('AppFooterComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppFooterComponent],
      providers: [
        provideRouter([]),
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
      ],
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', {
      ui: {
        title: 'Kink Consent Manager',
        subtitle: 'Checklist de Limites e Consentimento',
        privacyNotice: 'Navegação segura e privacidade.',
        footerLinksAriaLabel: 'Links de ajuda e privacidade',
        footerAboutLink: 'Sobre nós',
        footerHelpLink: 'Ajuda',
        footerFeedbackLink: 'Feedback',
        footerPrivacyLink: 'Privacidade',
        footerTermsLink: 'Termos',
        footerCopyright: 'Todos os direitos reservados.',
        footerVersionLabel: 'Versão',
        footerBuildLabel: 'build',
        navPanel: 'Painel',
        navChecklist: 'Checklist',
        navDownload: 'Download',
        navSignIn: 'Entrar',
        navSignUp: 'Criar conta',
        footerColProduct: 'Produto',
        footerColAccount: 'Conta',
        footerColSupport: 'Suporte',
        footerColLegal: 'Legal',
      },
    });
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('should render column footer with help/privacy/terms links, copyright, and version', async () => {
    const fixture = TestBed.createComponent(AppFooterComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const footer = (fixture.nativeElement as HTMLElement).querySelector(
      'footer.app-shell__footer[role="contentinfo"]',
    );
    expect(footer).not.toBeNull();
    expect(footer?.textContent).toContain('Navegação segura e privacidade.');
    expect(footer?.textContent).toContain('Produto');
    expect(footer?.textContent).toContain('Conta');
    expect(footer?.textContent).toContain('Suporte');
    expect(footer?.textContent).toContain('Legal');
    expect(
      footer
        ?.querySelector<HTMLAnchorElement>('[data-testid="footer-about-link"]')
        ?.getAttribute('href'),
    ).toBe('/about');
    expect(
      footer
        ?.querySelector<HTMLAnchorElement>('[data-testid="footer-help-link"]')
        ?.getAttribute('href'),
    ).toBe('/help');
    expect(footer?.textContent).toContain('Sobre nós');
    expect(
      footer
        ?.querySelector<HTMLAnchorElement>('[data-testid="footer-privacy-link"]')
        ?.getAttribute('href'),
    ).toBe('/privacy');
    expect(
      footer
        ?.querySelector<HTMLAnchorElement>('[data-testid="footer-terms-link"]')
        ?.getAttribute('href'),
    ).toBe('/terms');
    expect(footer?.textContent).toContain('Ajuda');
    expect(footer?.textContent).toContain('Privacidade');
    expect(footer?.textContent).toContain('Termos');
    expect(footer?.textContent).toContain('Entrar');
    expect(footer?.textContent).toContain('Criar conta');
    expect(
      footer
        ?.querySelector<HTMLAnchorElement>('[data-testid="footer-nav-signup"]')
        ?.getAttribute('href'),
    ).toBe('/sign_up');
    expect(footer?.querySelector('[data-testid="footer-feedback-link"]')).toBeNull();
    expect(footer?.textContent).toContain(String(new Date().getFullYear()));
    expect(footer?.textContent).toContain(environment.appName);
    expect(footer?.textContent).toContain('Todos os direitos reservados.');
    expect(footer?.textContent).toContain(
      `Versão ${environment.version} (build ${environment.buildDate})`,
    );
  });

  // Cenário: marca do rodapé com ícone estático e diabinho para o hover.
  // Objetivo: o diabinho existe, fica oculto aos leitores de tela e o alt do ícone é preservado.
  it('should render a decorative devil next to the footer brand icon', async () => {
    const fixture = TestBed.createComponent(AppFooterComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const link = (fixture.nativeElement as HTMLElement).querySelector(
      '.app-shell__footer-brand-link',
    );
    const devilWrapper = link?.querySelector('.app-shell__footer-brand-devil');
    expect(devilWrapper?.getAttribute('aria-hidden')).toBe('true');
    expect(devilWrapper?.querySelector('app-devil-figure')).not.toBeNull();
    expect(devilWrapper?.querySelector('app-devil-figure')?.classList).toContain(
      'app-devil-figure--trident',
    );
    expect(link?.querySelector('img.app-shell__footer-brand-icon')?.getAttribute('alt')).toBe(
      'Kink Consent Manager',
    );
  });

  it('should show feedback footer link only when supportFeedback.enabled is true', async () => {
    const original = {
      ...environment.supportFeedback,
      suggestion: { ...environment.supportFeedback.suggestion },
      bugReport: { ...environment.supportFeedback.bugReport },
    };
    (environment as { supportFeedback: typeof original }).supportFeedback = {
      ...original,
      enabled: true,
    };

    const fixture = TestBed.createComponent(AppFooterComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const link = (fixture.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>(
      '[data-testid="footer-feedback-link"]',
    );
    expect(link).not.toBeNull();
    expect(link?.getAttribute('href')).toBe('/support/feedback');
    expect(link?.textContent).toContain('Feedback');

    (environment as { supportFeedback: typeof original }).supportFeedback = original;
  });

  it('should allow custom inputs for appName, appVersion, buildDate, and currentYear', async () => {
    const fixture = TestBed.createComponent(AppFooterComponent);
    fixture.componentRef.setInput('appName', 'CustomApp');
    fixture.componentRef.setInput('appVersion', '2.0.1');
    fixture.componentRef.setInput('buildDate', '2026.11.20');
    fixture.componentRef.setInput('currentYear', 2030);
    fixture.detectChanges();
    await fixture.whenStable();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('2030 CustomApp');
    expect(text).toContain('Versão 2.0.1 (build 2026.11.20)');
  });

  // Cenário: dia com campanha cadastrada no i18n (brandCampaign*). Objetivo: o title do ícone da marca mostra o texto da campanha.
  it('should show the campaign text in the brand icon title on a campaign day', async () => {
    jest.useFakeTimers({ now: new Date(2031, 10, 20), doNotFake: [...FAKE_TIMERS_EXCEPT_DATE] });
    TestBed.inject(TranslateService).setTranslation(
      'pt-BR',
      { ui: { brandCampaign1120: 'Consciência Negra', brandCampaign1120_2: 'Memória Trans' } },
      true,
    );
    const fixture = TestBed.createComponent(AppFooterComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const img = (fixture.nativeElement as HTMLElement).querySelector<HTMLImageElement>(
      'img.app-shell__footer-brand-icon',
    );
    expect(img?.getAttribute('title')).toBe('Consciência Negra\nMemória Trans');
    expect(img?.getAttribute('alt')).toBe('Kink Consent Manager');
  });

  // Cenário: dia sem campanha. Objetivo: o title do ícone continua sendo o título da aplicação.
  it('should keep the default brand icon title when there is no campaign', async () => {
    jest.useFakeTimers({ now: new Date(2031, 3, 2), doNotFake: [...FAKE_TIMERS_EXCEPT_DATE] });
    TestBed.inject(TranslateService).setTranslation(
      'pt-BR',
      { ui: { brandCampaign1120: 'Consciência Negra' } },
      true,
    );
    const fixture = TestBed.createComponent(AppFooterComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const img = (fixture.nativeElement as HTMLElement).querySelector<HTMLImageElement>(
      'img.app-shell__footer-brand-icon',
    );
    expect(img?.getAttribute('title')).toBe('Kink Consent Manager');
  });
});
