import { TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { AccessibilityService } from '../../../../core/services';
import { HeaderAccessibilityMenuComponent } from './header-accessibility-menu.component';
import { clearBrowserStorage } from '../../../../core/testing/clear-browser-storage';

describe('HeaderAccessibilityMenuComponent', () => {
  beforeEach(async () => {
    document.documentElement.classList.remove(
      'app-high-contrast',
      'app-contrast-light',
      'app-contrast-dark',
      'app-font-large',
      'app-font-xlarge',
      'app-reduced-motion',
    );

    await TestBed.configureTestingModule({
      imports: [HeaderAccessibilityMenuComponent],
      providers: [provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' })],
    }).compileComponents();
    clearBrowserStorage();

    TestBed.inject(TranslateService).setTranslation('pt-BR', {
      ui: {
        accessibilityButtonLabel: 'Acessibilidade e leitura audiovisual',
        accessibilityPanelTitle: 'Acessibilidade & Audiovisual',
        accessibilityAudioAssist: 'Leitura em voz alta automática',
        accessibilityAudioAssistHint: 'Lê itens via navegador.',
        accessibilityVisualCaptions: 'Legendas visuais ao vivo',
        accessibilityVisualCaptionsHint: 'Exibe barra de legenda.',
        accessibilityReadIcons: 'Ativar leitura',
        accessibilityReadIconsHint: 'Exibe os ícones de ouvir nos blocos.',
        accessibilitySpeechRate: 'Velocidade da voz',
        accessibilitySpeechSlow: 'Lenta',
        accessibilitySpeechNormal: 'Normal',
        accessibilitySpeechFast: 'Rápida',
        accessibilityHighContrast: 'Contraste AAA',
        accessibilityHighContrastHint:
          'Padrão mantém o tema Claro (Vermelho). Claro aplica contraste preto e branco. Escuro reforça contraste para daltonismo e deficiência visual.',
        accessibilityContrastOff: 'Padrão',
        accessibilityContrastOffDesc: 'Tema padrão Claro (Vermelho)',
        accessibilityContrastLight: 'Claro P&B',
        accessibilityContrastLightDesc: 'Claro com contraste preto e branco',
        accessibilityContrastDark: 'Escuro',
        accessibilityContrastDarkDesc: 'Contraste escuro para daltonismo e deficiência visual',
        accessibilityFontDecrease: 'Diminuir texto',
        accessibilityFontIncrease: 'Aumentar texto',
        accessibilityFontSize: 'Tamanho do texto',
        accessibilityFontSmall: 'Menor',
        accessibilityFontNormal: 'Padrão',
        accessibilityFontLarge: 'Grande',
        accessibilityFontXLarge: 'Extra',
        accessibilityReducedMotion: 'Reduzir animações',
        accessibilityReducedMotionHint: 'Desativa transições.',
        accessibilityReset: 'Restaurar padrões',
        accessibilityStopReading: 'Parar leitura',
        accessibilityClosePanel: 'Fechar painel',
        accessibilitySpeechUnsupported: 'Síntese indisponível.',
      },
    });
  });

  afterEach(() => {
    clearBrowserStorage();
    document.documentElement.classList.remove(
      'app-high-contrast',
      'app-contrast-light',
      'app-contrast-dark',
      'app-font-large',
      'app-font-xlarge',
      'app-reduced-motion',
    );
  });

  it('should emit toggleRequested, open panel when active, reset assists, and emit closed', async () => {
    const fixture = TestBed.createComponent(HeaderAccessibilityMenuComponent);
    const accessibilityService = TestBed.inject(AccessibilityService);

    let toggled = 0;
    let closedCount = 0;
    fixture.componentInstance.toggleRequested.subscribe(() => toggled++);
    fixture.componentInstance.closed.subscribe(() => closedCount++);

    fixture.detectChanges();
    await fixture.whenStable();

    const btn = fixture.nativeElement.querySelector(
      '.app-shell__icon-btn--accessibility',
    ) as HTMLButtonElement;
    btn.click();
    expect(toggled).toBe(1);
    expect(fixture.nativeElement.querySelector('#accessibility-control-panel')).toBeNull();

    fixture.componentRef.setInput('isOpen', true);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('#accessibility-control-panel')).not.toBeNull();

    accessibilityService.setContrastMode('dark');
    await fixture.whenStable();
    expect(accessibilityService.contrastMode()).toBe('dark');
    expect(accessibilityService.highContrast()).toBe(true);

    const resetBtn = fixture.nativeElement.querySelector(
      '.app-shell__reset-btn',
    ) as HTMLButtonElement;
    resetBtn.click();
    await fixture.whenStable();
    expect(accessibilityService.contrastMode()).toBe('off');
    expect(accessibilityService.highContrast()).toBe(false);

    const closeBtn = fixture.nativeElement.querySelector(
      '.app-shell__panel-close',
    ) as HTMLButtonElement;
    closeBtn.click();
    expect(closedCount).toBe(1);
  });

  // Cenário: botão fechado e depois o painel aberto.
  // Objetivo: o painel é um diálogo nomeado e não modal, e o botão descreve o estado dele.
  it('should expose the panel as a named non modal dialog', async () => {
    // Arrange
    const fixture = TestBed.createComponent(HeaderAccessibilityMenuComponent);
    const host = fixture.nativeElement as HTMLElement;
    const button = (): HTMLButtonElement => host.querySelector('.app-shell__icon-btn')!;
    const attributes = (): (string | null)[] =>
      ['aria-haspopup', 'aria-expanded', 'aria-controls'].map((name) =>
        button().getAttribute(name),
      );
    await fixture.whenStable();
    const closed = attributes();

    // Act
    fixture.componentRef.setInput('isOpen', true);
    await fixture.whenStable();
    const panel = host.querySelector('#accessibility-control-panel')!;

    // Assert
    expect(closed).toEqual(['dialog', 'false', null]);
    expect(attributes()).toEqual(['dialog', 'true', 'accessibility-control-panel']);
    expect(panel.getAttribute('role')).toBe('dialog');
    expect(panel.getAttribute('aria-label')).toBe('Acessibilidade & Audiovisual');
    expect(panel.getAttribute('aria-modal')).toBeNull();
    expect(panel.getAttribute('tabindex')).toBe('-1');
  });
});
