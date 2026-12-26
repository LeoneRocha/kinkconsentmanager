import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { ACCESSIBILITY_STORAGE_KEY, AccessibilityService } from './accessibility.service';

class MockSpeechSynthesisUtterance {
  text: string;
  lang = '';
  rate = 1;
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;

  constructor(text: string) {
    this.text = text;
  }
}

describe('AccessibilityService', () => {
  const scope = globalThis as unknown as {
    speechSynthesis?: unknown;
    SpeechSynthesisUtterance?: unknown;
  };
  const originalSpeechSynthesis = scope.speechSynthesis;
  const originalUtterance = scope.SpeechSynthesisUtterance;

  const clearDomClasses = (): void => {
    document.documentElement.classList.remove(
      'app-high-contrast',
      'app-contrast-light',
      'app-contrast-dark',
      'app-font-small',
      'app-font-large',
      'app-font-xlarge',
      'app-reduced-motion',
      'app-read-aloud-icons',
    );
    document.documentElement.style.fontSize = '';
  };

  beforeEach(() => {
    localStorage.clear();
    clearDomClasses();

    TestBed.configureTestingModule({
      providers: [provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' })],
    });
  });

  afterEach(() => {
    localStorage.clear();
    clearDomClasses();
    if (originalSpeechSynthesis === undefined) {
      delete scope.speechSynthesis;
    } else {
      scope.speechSynthesis = originalSpeechSynthesis;
    }
    if (originalUtterance === undefined) {
      delete scope.SpeechSynthesisUtterance;
    } else {
      scope.SpeechSynthesisUtterance = originalUtterance;
    }
    jest.restoreAllMocks();
  });

  // Cenário: Contraste AAA claro/escuro, escala de fonte dinâmica e redução de movimento.
  it('should apply DOM classes and persist visual accessibility preferences', () => {
    const service = TestBed.inject(AccessibilityService);

    expect(service.hasActiveAssists()).toBe(false);

    service.setContrastMode('light');
    service.setFontScale('xlarge');
    service.toggleReducedMotion();

    expect(service.hasActiveAssists()).toBe(true);
    expect(service.contrastMode()).toBe('light');
    expect(service.highContrast()).toBe(true);
    expect(document.documentElement.classList.contains('app-high-contrast')).toBe(true);
    expect(document.documentElement.classList.contains('app-contrast-light')).toBe(true);
    expect(document.documentElement.classList.contains('app-font-xlarge')).toBe(true);
    expect(document.documentElement.classList.contains('app-reduced-motion')).toBe(true);
    expect(document.documentElement.style.fontSize).toBe('125%');

    const saved = JSON.parse(
      localStorage.getItem(`${ACCESSIBILITY_STORAGE_KEY}_anonymous`) ?? '{}',
    ) as Record<string, unknown>;
    expect(saved['contrastMode']).toBe('light');
    expect(saved['fontScale']).toBe('xlarge');
    expect(saved['fontScalePercent']).toBe(125);
    expect(saved['reducedMotion']).toBe(true);

    service.setContrastMode('dark');
    expect(document.documentElement.classList.contains('app-contrast-dark')).toBe(true);
    expect(document.documentElement.classList.contains('app-contrast-light')).toBe(false);
    expect(document.documentElement.style.getPropertyValue('--kcm-accent-primary')).toBe('#ffff00');
    expect(document.documentElement.style.getPropertyValue('--kcm-text-primary')).toBe('#ffffff');
    expect(document.documentElement.style.getPropertyValue('--kcm-border-strong')).toBe('#ffffff');

    service.setContrastMode('light');
    expect(document.documentElement.style.getPropertyValue('--kcm-accent-primary')).toBe('#000000');
    expect(document.documentElement.style.getPropertyValue('--kcm-text-primary')).toBe('#000000');
    expect(document.documentElement.style.getPropertyValue('--kcm-border-strong')).toBe('#000000');

    service.resetPreferences();
    expect(service.hasActiveAssists()).toBe(false);
    expect(service.contrastMode()).toBe('off');
    expect(document.documentElement.classList.contains('app-high-contrast')).toBe(false);
    expect(document.documentElement.classList.contains('app-font-xlarge')).toBe(false);
    expect(document.documentElement.classList.contains('app-reduced-motion')).toBe(false);
  });

  // Cenário: +/- dinâmico de fonte além dos presets.
  it('should increase and decrease font scale dynamically around presets', () => {
    const service = TestBed.inject(AccessibilityService);

    expect(service.fontScalePercent()).toBe(100);
    service.decreaseFontScale();
    expect(service.fontScalePercent()).toBe(93.75);
    expect(service.canDecreaseFont()).toBe(true);

    service.increaseFontScale();
    service.increaseFontScale();
    expect(service.fontScalePercent()).toBe(106.25);

    service.setFontScale('large');
    expect(service.fontScalePercent()).toBe(112.5);

    service.setFontScale('small');
    expect(service.fontScalePercent()).toBe(87.5);
    expect(document.documentElement.classList.contains('app-font-small')).toBe(true);

    service.toggleReadAloudIcons();
    expect(service.readAloudIconsEnabled()).toBe(true);
    expect(document.documentElement.classList.contains('app-read-aloud-icons')).toBe(true);
  });

  // Cenário: Restauração de preferências salvas anteriormente no localStorage.
  it('should restore persisted accessibility preferences on initialization', () => {
    localStorage.setItem(
      ACCESSIBILITY_STORAGE_KEY,
      JSON.stringify({
        audioAssistEnabled: true,
        visualCaptionsEnabled: true,
        speechRate: 1.2,
        contrastMode: 'dark',
        fontScale: 'large',
        fontScalePercent: 112.5,
        reducedMotion: false,
      }),
    );

    const service = TestBed.inject(AccessibilityService);

    expect(service.audioAssistEnabled()).toBe(true);
    expect(service.visualCaptionsEnabled()).toBe(true);
    expect(service.speechRate()).toBe(1.2);
    expect(service.contrastMode()).toBe('dark');
    expect(document.documentElement.classList.contains('app-high-contrast')).toBe(true);
    expect(document.documentElement.classList.contains('app-contrast-dark')).toBe(true);
    expect(document.documentElement.classList.contains('app-font-large')).toBe(true);
  });

  // Cenário: Legado highContrast:true migra para contraste claro.
  it('should migrate legacy highContrast boolean to contrastMode light', () => {
    localStorage.setItem(
      ACCESSIBILITY_STORAGE_KEY,
      JSON.stringify({
        audioAssistEnabled: false,
        visualCaptionsEnabled: false,
        speechRate: 1,
        highContrast: true,
        fontScale: 'normal',
        reducedMotion: false,
      }),
    );

    const service = TestBed.inject(AccessibilityService);
    expect(service.contrastMode()).toBe('light');
    expect(service.fontScalePercent()).toBe(100);
  });

  // Cenário: Leitura em voz alta (Web Speech API) com legendas visuais ao vivo.
  it('should speak text via Web Speech API and update live caption state', () => {
    const cancelMock = jest.fn();
    const state: { utterance: MockSpeechSynthesisUtterance | null } = { utterance: null };
    const speakMock = jest.fn((utterance: MockSpeechSynthesisUtterance) => {
      state.utterance = utterance;
    });

    scope.speechSynthesis = { cancel: cancelMock, speak: speakMock };
    scope.SpeechSynthesisUtterance = MockSpeechSynthesisUtterance;

    const service = TestBed.inject(AccessibilityService);
    service.setSpeechRate(0.85);
    service.toggleVisualCaptions();

    service.speak('Sistema de Safeword', { force: true });

    expect(service.liveAnnouncement()).toBe('Sistema de Safeword');
    expect(service.showCaptionBar()).toBe(true);
    expect(service.isSpeaking()).toBe(true);
    expect(cancelMock).toHaveBeenCalledTimes(1);
    expect(speakMock).toHaveBeenCalledTimes(1);
    expect(state.utterance?.lang).toBe('pt-BR');
    expect(state.utterance?.rate).toBe(0.85);

    state.utterance?.onend?.();
    expect(service.isSpeaking()).toBe(false);

    service.announce('Nova resposta registrada', false);
    expect(service.liveAnnouncement()).toBe('Nova resposta registrada');

    service.dismissCaption();
    expect(service.liveAnnouncement()).toBe('');
    expect(service.showCaptionBar()).toBe(false);
  });

  // Cenário: Ambiente sem suporte à Web Speech API.
  it('should gracefully handle environments without Web Speech API support', () => {
    delete scope.speechSynthesis;
    delete scope.SpeechSynthesisUtterance;

    const service = TestBed.inject(AccessibilityService);
    expect(service.isSpeechSupported()).toBe(false);

    service.toggleAudioAssist();
    service.announce('Item selecionado');

    expect(service.liveAnnouncement()).toBe('Item selecionado');
    expect(service.isSpeaking()).toBe(false);
    expect(() => service.stopSpeaking()).not.toThrow();
  });

  // Cenário: Extração de texto acessível por prioridade.
  it('should extract accessible label by priority across attributes and nested media', () => {
    const service = TestBed.inject(AccessibilityService);

    const btn = document.createElement('button');
    btn.setAttribute('aria-label', 'Botão Prioritário');
    btn.setAttribute('title', 'Título Secundário');
    btn.textContent = 'Texto Visível';
    expect(service.extractAccessibleText(btn)).toBe('Botão Prioritário');

    const img = document.createElement('img');
    img.setAttribute('alt', 'Logotipo KCM');
    img.setAttribute('title', 'Título Imagem');
    expect(service.extractAccessibleText(img)).toBe('Logotipo KCM');

    const icon = document.createElement('i');
    icon.setAttribute('title', 'Ícone de Informação');
    expect(service.extractAccessibleText(icon)).toBe('Ícone de Informação');

    const linkWithImg = document.createElement('a');
    linkWithImg.innerHTML = '<img src="favicon.svg" alt="Painel Inicial" />';
    expect(service.extractAccessibleText(linkWithImg)).toBe('Painel Inicial');

    const labelSpan = document.createElement('span');
    labelSpan.textContent = '   Texto   Normalizado   ';
    expect(service.extractAccessibleText(labelSpan)).toBe('Texto Normalizado');
    expect(service.extractAccessibleText(null)).toBe('');
  });

  // Cenário: Foco e hover com leitura automática.
  it('should announce focused and hovered elements when audio assist is enabled', () => {
    jest.useFakeTimers();
    const service = TestBed.inject(AccessibilityService);
    const targetBtn = document.createElement('button');
    targetBtn.setAttribute('title', 'Abrir Checklist');
    document.body.appendChild(targetBtn);

    service.announceElement(targetBtn);
    expect(service.liveAnnouncement()).toBe('');

    service.toggleVisualCaptions();
    service.announceElement(targetBtn);
    expect(service.liveAnnouncement()).toBe('Abrir Checklist');
    expect(service.showCaptionBar()).toBe(true);

    const liveContainer = document.createElement('div');
    liveContainer.setAttribute('aria-live', 'polite');
    const nested = document.createElement('span');
    nested.setAttribute('title', 'Ignorar');
    liveContainer.appendChild(nested);
    service.announceElement(nested);
    expect(service.liveAnnouncement()).toBe('Abrir Checklist');

    service.toggleAudioAssist();
    const heading = document.createElement('h2');
    heading.textContent = 'Checklist';
    document.body.appendChild(heading);
    service.announceHoveredElement(heading);
    jest.advanceTimersByTime(250);
    expect(service.liveAnnouncement()).toBe('Checklist');

    const audioRow = document.createElement('div');
    audioRow.setAttribute('data-accessibility-hover-read', '');
    audioRow.setAttribute('aria-label', 'Leitura em voz alta automática');
    document.body.appendChild(audioRow);
    service.announceHoveredElement(audioRow);
    jest.advanceTimersByTime(250);
    expect(service.liveAnnouncement()).toBe('Leitura em voz alta automática');

    heading.remove();
    audioRow.remove();
    targetBtn.remove();
    jest.useRealTimers();
  });

  // Cenário: hover NÃO lê com só “Ativar leitura”; só com leitura automática.
  it('should not announce on hover when only read-aloud icons are enabled', () => {
    jest.useFakeTimers();
    const speakSpy = jest.fn();
    const scope = globalThis as unknown as {
      speechSynthesis: { cancel: jest.Mock; speak: jest.Mock };
      SpeechSynthesisUtterance: typeof MockSpeechSynthesisUtterance;
    };
    scope.speechSynthesis = { cancel: jest.fn(), speak: speakSpy };
    scope.SpeechSynthesisUtterance = MockSpeechSynthesisUtterance;

    const service = TestBed.inject(AccessibilityService);
    service.toggleReadAloudIcons();
    expect(service.readAloudIconsEnabled()).toBe(true);
    expect(service.audioAssistEnabled()).toBe(false);

    const heading = document.createElement('h2');
    heading.textContent = 'Não deve ler no hover';
    document.body.appendChild(heading);

    service.announceHoveredElement(heading);
    jest.advanceTimersByTime(250);

    expect(speakSpy).not.toHaveBeenCalled();
    expect(service.liveAnnouncement()).toBe('');

    heading.remove();
    jest.useRealTimers();
  });
});
