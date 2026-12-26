import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { AuthService } from '../../../../core/services';
import { HeaderUtilitiesComponent } from './header-utilities.component';
import { clearBrowserStorage } from '../../../../core/testing/clear-browser-storage';

describe('HeaderUtilitiesComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HeaderUtilitiesComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
      ],
    }).compileComponents();
    clearBrowserStorage();

    TestBed.inject(TranslateService).setTranslation('pt-BR', {
      ui: {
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
  });

  it('should coordinate mutually exclusive popovers and close on Escape or outside click', async () => {
    const authService = TestBed.inject(AuthService);
    const httpTesting = TestBed.inject(HttpTestingController);
    authService.login({ loginOrEmail: 'ana', password: 'Strong@123' }).subscribe();
    httpTesting.expectOne('/api/v1/auth/login').flush({
      isSuccess: true,
      statusCode: 200,
      data: {
        user: {
          id: 9,
          login: 'ana',
          isActive: true,
          createdAt: '2026-11-26T00:00:00Z',
        },
        accessToken: 'token',
        expiresAtUtc: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      },
    });

    const fixture = TestBed.createComponent(HeaderUtilitiesComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    const utilityBtns = Array.from(
      el.querySelectorAll<HTMLButtonElement>('.app-shell__utilities .app-shell__icon-btn'),
    );
    // Ordem: idioma → tema → ajuda → acessibilidade → usuário (quando logado).
    expect(utilityBtns.map((btn) => btn.className)).toEqual(
      expect.arrayContaining([
        expect.stringContaining('app-shell__icon-btn--lang'),
        expect.stringContaining('app-shell__icon-btn--theme'),
        expect.stringContaining('app-shell__icon-btn--info'),
        expect.stringContaining('app-shell__icon-btn--accessibility'),
        expect.stringContaining('app-shell__icon-btn--user'),
      ]),
    );
    expect(utilityBtns[0].classList.contains('app-shell__icon-btn--lang')).toBe(true);
    expect(utilityBtns[1].classList.contains('app-shell__icon-btn--theme')).toBe(true);
    expect(utilityBtns[2].classList.contains('app-shell__icon-btn--info')).toBe(true);
    expect(utilityBtns[3].classList.contains('app-shell__icon-btn--accessibility')).toBe(true);
    expect(utilityBtns[4].classList.contains('app-shell__icon-btn--user')).toBe(true);

    const themeBtn = el.querySelector('.app-shell__icon-btn--theme') as HTMLButtonElement;
    const langBtn = el.querySelector('.app-shell__icon-btn--lang') as HTMLButtonElement;
    const userBtn = el.querySelector('[data-testid="header-user-btn"]') as HTMLButtonElement;

    themeBtn.click();
    fixture.detectChanges();
    expect(el.querySelector('.app-shell__popover--theme-menu')).not.toBeNull();
    expect(el.querySelector('.app-shell__popover--info-menu')).toBeNull();

    langBtn.click();
    fixture.detectChanges();
    expect(el.querySelector('.app-shell__popover--theme-menu')).toBeNull();
    expect(el.querySelector('.app-shell__popover--menu')).not.toBeNull();

    userBtn.click();
    fixture.detectChanges();
    expect(el.querySelector('.app-shell__popover--menu')).toBeNull();
    expect(el.querySelector('.app-shell__popover--user-menu')).not.toBeNull();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(el.querySelector('.app-shell__popover--user-menu')).toBeNull();

    themeBtn.click();
    fixture.detectChanges();
    expect(el.querySelector('.app-shell__popover--theme-menu')).not.toBeNull();

    document.body.click();
    fixture.detectChanges();
    expect(el.querySelector('.app-shell__popover--theme-menu')).toBeNull();
  });
});
