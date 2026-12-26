import { computed, DOCUMENT, inject, Injectable, Injector } from '@angular/core';
import { SupportedLanguage } from '../models';
import {
  AccessibilityPreferences,
  ContrastMode,
  FONT_SCALE_PERCENT_MAX,
  FONT_SCALE_PERCENT_MIN,
  FONT_SCALE_PERCENT_STEP,
  FONT_SCALE_PRESET_PERCENT,
  FontScale,
  SpeechRate,
  USER_PREFERENCES_REPOSITORY_TOKEN,
} from '../repositories/user-preferences.repository';
import { StorageScopeService } from '../storage/storage-scope.service';
import { THEME_CSS_VAR_MAP, ThemeColorTokens } from '../themes';
import { BaseStateService } from './base-state.service';
import { I18nService } from './i18n.service';
import { ThemeService } from './theme.service';

export { PREF_ACCESSIBILITY_KEY as ACCESSIBILITY_STORAGE_KEY } from '../repositories/user-preferences.repository';
export type { AccessibilityPreferences, ContrastMode, FontScale, SpeechRate };

export interface AccessibilityState extends AccessibilityPreferences {
  readonly isSpeaking: boolean;
  readonly liveAnnouncement: string;
}

export interface SpeakOptions {
  readonly lang?: SupportedLanguage;
  readonly force?: boolean;
}

const DEFAULT_PREFERENCES: AccessibilityPreferences = {
  audioAssistEnabled: false,
  visualCaptionsEnabled: false,
  readAloudIconsEnabled: false,
  speechRate: 1,
  contrastMode: 'off',
  fontScale: 'normal',
  fontScalePercent: FONT_SCALE_PRESET_PERCENT.normal,
  reducedMotion: false,
};

const INITIAL_STATE: AccessibilityState = {
  ...DEFAULT_PREFERENCES,
  isSpeaking: false,
  liveAnnouncement: '',
};

const HOVER_READABLE_SELECTOR = [
  'button',
  'a[href]',
  'input',
  'select',
  'textarea',
  'label',
  'summary',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'p',
  'li',
  '[role="button"]',
  '[role="link"]',
  '[role="menuitem"]',
  '[role="option"]',
  '[role="tab"]',
  '[role="switch"]',
  '[role="checkbox"]',
  '[role="radio"]',
  '[data-accessibility-hover-read]',
  '.classic-block__header',
  '.checklist-header',
  'mat-slide-toggle',
  'mat-checkbox',
  'mat-radio-button',
  'mat-button-toggle',
].join(',');

/** Contraste AAA claro: preto e branco puro (sem acento cromático). */
const CONTRAST_LIGHT_TOKENS: ThemeColorTokens = {
  surfaceBg: '#ffffff',
  surfaceCard: '#ffffff',
  surfaceElevated: '#ffffff',
  surfaceSubtle: '#ffffff',
  borderColor: '#000000',
  borderStrong: '#000000',
  textPrimary: '#000000',
  textSecondary: '#000000',
  textMuted: '#000000',
  accentPrimary: '#000000',
  accentPrimaryHover: '#000000',
  accentSoft: '#e5e5e5',
  accentText: '#000000',
  accentGradient: 'linear-gradient(135deg, #000000 0%, #000000 100%)',
  topbarBg: '#ffffff',
  shadowSm: 'none',
  shadowMd: '0 0 0 3px #000000',
  shadowLg: '0 0 0 3px #000000',
  kbdBg: '#e5e5e5',
  ambientTop: 'transparent',
  ambientBottom: 'transparent',
  surfaceGradient: 'none',
};

/** Contraste AAA escuro: preto/branco + amarelo (seguro para daltonismo / baixa visão). */
const CONTRAST_DARK_TOKENS: ThemeColorTokens = {
  surfaceBg: '#000000',
  surfaceCard: '#000000',
  surfaceElevated: '#000000',
  surfaceSubtle: '#000000',
  borderColor: '#ffffff',
  borderStrong: '#ffffff',
  textPrimary: '#ffffff',
  textSecondary: '#ffffff',
  textMuted: '#ffffff',
  accentPrimary: '#ffff00',
  accentPrimaryHover: '#ffff66',
  accentSoft: '#1a1a00',
  accentText: '#ffff00',
  accentGradient: 'linear-gradient(135deg, #ffff00 0%, #ffff00 100%)',
  topbarBg: '#000000',
  shadowSm: 'none',
  shadowMd: '0 0 0 3px #ffffff',
  shadowLg: '0 0 0 3px #ffffff',
  kbdBg: '#1a1a1a',
  ambientTop: 'transparent',
  ambientBottom: 'transparent',
  surfaceGradient: 'none',
};

/**
 * Signal-backed accessibility service providing Zero-Knowledge client-side TTS, live visual captions,
 * explicit light/dark AAA contrast, dynamic font scaling, and reduced motion preferences.
 */
@Injectable({ providedIn: 'root' })
export class AccessibilityService extends BaseStateService<AccessibilityState> {
  private readonly document = inject(DOCUMENT);
  private readonly preferencesRepo = inject(USER_PREFERENCES_REPOSITORY_TOKEN);
  private readonly i18n = inject(I18nService);
  private readonly injector = inject(Injector);
  private lastAnnouncedTarget: Element | null = null;
  private lastAnnouncedText = '';
  private hoverTimer: ReturnType<typeof setTimeout> | null = null;

  readonly audioAssistEnabled = this.select('audioAssistEnabled');
  readonly visualCaptionsEnabled = this.select('visualCaptionsEnabled');
  readonly readAloudIconsEnabled = this.select('readAloudIconsEnabled');
  readonly speechRate = this.select('speechRate');
  readonly contrastMode = this.select('contrastMode');
  readonly fontScale = this.select('fontScale');
  readonly fontScalePercent = this.select('fontScalePercent');
  readonly reducedMotion = this.select('reducedMotion');
  readonly isSpeaking = this.select('isSpeaking');
  readonly liveAnnouncement = this.select('liveAnnouncement');

  /** Compatível com UI/testes legados: qualquer contraste AAA ativo. */
  readonly highContrast = computed<boolean>(() => this.contrastMode() !== 'off');

  readonly canDecreaseFont = computed<boolean>(
    () => this.fontScalePercent() > FONT_SCALE_PERCENT_MIN,
  );
  readonly canIncreaseFont = computed<boolean>(
    () => this.fontScalePercent() < FONT_SCALE_PERCENT_MAX,
  );

  readonly hasActiveAssists = computed<boolean>(
    () =>
      this.audioAssistEnabled() ||
      this.visualCaptionsEnabled() ||
      this.readAloudIconsEnabled() ||
      this.contrastMode() !== 'off' ||
      this.fontScalePercent() !== FONT_SCALE_PRESET_PERCENT.normal ||
      this.reducedMotion() ||
      this.speechRate() !== 1,
  );

  readonly showCaptionBar = computed<boolean>(
    () =>
      (this.visualCaptionsEnabled() || this.isSpeaking()) &&
      this.liveAnnouncement().trim().length > 0,
  );

  constructor() {
    super(INITIAL_STATE);
    this.reloadSavedPreferences();
    inject(StorageScopeService).onPreferenceScopeChange(() => this.reloadSavedPreferences());
  }

  /**
   * Checks whether client-side Web Speech Synthesis is available in the current runtime.
   */
  isSpeechSupported(): boolean {
    const scope = globalThis as {
      speechSynthesis?: SpeechSynthesis | null;
      SpeechSynthesisUtterance?: typeof SpeechSynthesisUtterance;
    };
    return (
      typeof scope.speechSynthesis === 'object' &&
      scope.speechSynthesis !== null &&
      typeof scope.speechSynthesis.speak === 'function' &&
      typeof scope.SpeechSynthesisUtterance === 'function'
    );
  }

  /**
   * Updates screen-reader and visual caption live announcement and speaks aloud when active or forced.
   */
  speak(text: string, options?: SpeakOptions): void {
    const cleaned = text.trim();
    if (cleaned.length === 0) {
      return;
    }

    this.setState({ liveAnnouncement: cleaned });

    const shouldSpeak = Boolean(options?.force) || this.audioAssistEnabled();
    if (!shouldSpeak || !this.isSpeechSupported()) {
      return;
    }

    try {
      const scope = globalThis as unknown as {
        speechSynthesis: SpeechSynthesis;
        SpeechSynthesisUtterance: typeof SpeechSynthesisUtterance;
      };
      if (typeof scope.speechSynthesis.cancel === 'function') {
        scope.speechSynthesis.cancel();
      }

      const utterance = new scope.SpeechSynthesisUtterance(cleaned);
      utterance.lang = options?.lang ?? this.i18n.currentLang();
      utterance.rate = this.speechRate();
      utterance.onend = () => {
        this.setState({ isSpeaking: false });
      };
      utterance.onerror = () => {
        this.setState({ isSpeaking: false });
      };

      this.setState({ isSpeaking: true });
      scope.speechSynthesis.speak(utterance);
    } catch {
      this.setState({ isSpeaking: false });
    }
  }

  /**
   * Stops any active Web Speech synthesis playback immediately.
   */
  stopSpeaking(): void {
    this.setState({ isSpeaking: false });
    if (!this.isSpeechSupported()) {
      return;
    }

    try {
      const synth = (globalThis as { speechSynthesis?: SpeechSynthesis }).speechSynthesis;
      if (synth && typeof synth.cancel === 'function') {
        synth.cancel();
      }
    } catch {
      // Ignore browser errors during cancellation cleanup.
    }
  }

  /**
   * Announces a status message for screen readers and optional audio/visual caption channels.
   */
  announce(message: string, speakIfAudioAssist = true): void {
    const cleaned = message.trim();
    if (cleaned.length === 0) {
      return;
    }

    if (speakIfAudioAssist && this.audioAssistEnabled()) {
      this.speak(cleaned, { force: false });
      return;
    }

    this.setState({ liveAnnouncement: cleaned });
  }

  /**
   * Resolves the best descriptive text from an element (`aria-label`, `alt`, `title`,
   * nested `img[alt]`, `aria-labelledby`, or normalized text content).
   */
  extractAccessibleText(element: Element | null): string {
    if (!element) {
      return '';
    }

    const ariaLabel = element.getAttribute('aria-label')?.trim() ?? '';
    if (ariaLabel.length > 0) {
      return ariaLabel;
    }

    const alt = element.getAttribute('alt')?.trim() ?? '';
    if (alt.length > 0) {
      return alt;
    }

    const title = element.getAttribute('title')?.trim() ?? '';
    if (title.length > 0) {
      return title;
    }

    const nestedImgAlt = element.querySelector('img[alt]')?.getAttribute('alt')?.trim() ?? '';
    if (nestedImgAlt.length > 0) {
      return nestedImgAlt;
    }

    const labelledBy = element.getAttribute('aria-labelledby')?.trim() ?? '';
    if (labelledBy.length > 0 && this.document) {
      const referencedText = labelledBy
        .split(/\s+/)
        .map(
          (id) => this.document.getElementById(id)?.textContent?.replace(/\s+/g, ' ').trim() ?? '',
        )
        .filter((part) => part.length > 0)
        .join(' ');
      if (referencedText.length > 0) {
        return referencedText;
      }
    }

    return element.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  }

  /**
   * Finds the nearest readable control/heading/text node for focus or hover announcements.
   */
  resolveReadableTarget(element: Element | null): Element | null {
    if (!element || !(element instanceof Element)) {
      return null;
    }
    if (element.closest('[aria-live], .cdk-overlay-backdrop, .mat-mdc-tooltip')) {
      return null;
    }
    return element.closest(HOVER_READABLE_SELECTOR);
  }

  /**
   * Announces the focused element's accessible label when audio assist or visual captions are active.
   */
  announceElement(element: Element | null): void {
    if (!element || (!this.audioAssistEnabled() && !this.visualCaptionsEnabled())) {
      return;
    }

    const target = this.resolveReadableTarget(element) ?? element;
    if (target.closest('[aria-live]')) {
      return;
    }

    const label = this.extractAccessibleText(target);
    if (label.length === 0) {
      return;
    }

    if (target === this.lastAnnouncedTarget && label === this.lastAnnouncedText) {
      return;
    }

    this.lastAnnouncedTarget = target;
    this.lastAnnouncedText = label;
    this.announce(label, true);
  }

  /**
   * Reads titles, answers and controls on mouse hover only when
   * “Leitura em voz alta automática” (`audioAssistEnabled`) is on.
   * “Ativar leitura” (icons) never enables hover speech by itself.
   */
  announceHoveredElement(element: Element | null): void {
    if (!this.audioAssistEnabled() || !element) {
      this.clearHoverTimer();
      return;
    }

    const target = this.resolveReadableTarget(element);
    if (!target) {
      return;
    }

    this.clearHoverTimer();
    this.hoverTimer = setTimeout(() => {
      this.hoverTimer = null;
      // Re-check: user may have turned automatic reading off during the delay.
      if (!this.audioAssistEnabled()) {
        return;
      }
      this.announceElement(target);
    }, 220);
  }

  /**
   * Stops audio playback and clears the active live caption text.
   */
  dismissCaption(): void {
    this.stopSpeaking();
    this.clearAnnounceCache();
    this.setState({ liveAnnouncement: '' });
  }

  toggleAudioAssist(): void {
    const next = !this.audioAssistEnabled();
    this.updatePreferences({ audioAssistEnabled: next });
    if (!next) {
      this.clearHoverTimer();
      this.stopSpeaking();
      this.clearAnnounceCache();
    }
  }

  toggleVisualCaptions(): void {
    this.updatePreferences({ visualCaptionsEnabled: !this.visualCaptionsEnabled() });
  }

  /**
   * Liga/desliga a exibição dos ícones de leitura individual no layout.
   */
  toggleReadAloudIcons(): void {
    this.updatePreferences({ readAloudIconsEnabled: !this.readAloudIconsEnabled() });
  }

  /**
   * Selects explicit AAA contrast: off, light, or dark (mutually exclusive).
   */
  setContrastMode(contrastMode: ContrastMode): void {
    this.updatePreferences({ contrastMode });
  }

  /**
   * Legacy toggle: liga contraste claro ou desliga. Preferir `setContrastMode`.
   */
  toggleHighContrast(): void {
    this.setContrastMode(this.contrastMode() === 'off' ? 'light' : 'off');
  }

  setFontScale(fontScale: FontScale): void {
    this.updatePreferences({
      fontScale,
      fontScalePercent: FONT_SCALE_PRESET_PERCENT[fontScale],
    });
  }

  /**
   * Aumenta a fonte em passos dinâmicos (mantém presets destacados quando coincidem).
   */
  increaseFontScale(): void {
    this.applyFontPercent(this.fontScalePercent() + FONT_SCALE_PERCENT_STEP);
  }

  /**
   * Diminui a fonte em passos dinâmicos.
   */
  decreaseFontScale(): void {
    this.applyFontPercent(this.fontScalePercent() - FONT_SCALE_PERCENT_STEP);
  }

  setSpeechRate(speechRate: SpeechRate): void {
    this.updatePreferences({ speechRate });
  }

  toggleReducedMotion(): void {
    this.updatePreferences({ reducedMotion: !this.reducedMotion() });
  }

  /**
   * Restores all accessibility settings to defaults, stops speech, and clears DOM classes.
   */
  resetPreferences(): void {
    this.stopSpeaking();
    this.clearAnnounceCache();
    this.setState({
      ...DEFAULT_PREFERENCES,
      liveAnnouncement: '',
    });
    this.preferencesRepo.saveAccessibility(DEFAULT_PREFERENCES);
    this.applyDomClasses(this.state());
  }

  /** Aplica as preferências do escopo ativo (ou as padrão), sem gravar, falar nem anunciar. */
  private reloadSavedPreferences(): void {
    this.setState(this.preferencesRepo.getAccessibility() ?? DEFAULT_PREFERENCES);
    this.applyDomClasses(this.state());
  }

  private applyFontPercent(nextPercent: number): void {
    const clamped = Math.min(FONT_SCALE_PERCENT_MAX, Math.max(FONT_SCALE_PERCENT_MIN, nextPercent));
    const rounded = Math.round(clamped / FONT_SCALE_PERCENT_STEP) * FONT_SCALE_PERCENT_STEP;
    const matchedPreset = (
      Object.entries(FONT_SCALE_PRESET_PERCENT) as Array<[FontScale, number]>
    ).find(([, percent]) => percent === rounded)?.[0];

    this.updatePreferences({
      fontScalePercent: rounded,
      fontScale: matchedPreset ?? this.fontScale(),
    });
  }

  private clearHoverTimer(): void {
    if (this.hoverTimer !== null) {
      clearTimeout(this.hoverTimer);
      this.hoverTimer = null;
    }
  }

  private clearAnnounceCache(): void {
    this.lastAnnouncedTarget = null;
    this.lastAnnouncedText = '';
    this.clearHoverTimer();
  }

  private updatePreferences(partial: Partial<AccessibilityPreferences>): void {
    this.setState(partial);
    const current = this.state();
    const prefs: AccessibilityPreferences = {
      audioAssistEnabled: current.audioAssistEnabled,
      visualCaptionsEnabled: current.visualCaptionsEnabled,
      readAloudIconsEnabled: current.readAloudIconsEnabled,
      speechRate: current.speechRate,
      contrastMode: current.contrastMode,
      fontScale: current.fontScale,
      fontScalePercent: current.fontScalePercent,
      reducedMotion: current.reducedMotion,
    };
    this.preferencesRepo.saveAccessibility(prefs);
    this.applyDomClasses(current);
  }

  private applyDomClasses(state: AccessibilityState): void {
    const root = this.document?.documentElement;
    if (!root) {
      return;
    }

    const contrastWasOff = !root.classList.contains('app-high-contrast');
    root.classList.toggle('app-high-contrast', state.contrastMode !== 'off');
    root.classList.toggle('app-contrast-light', state.contrastMode === 'light');
    root.classList.toggle('app-contrast-dark', state.contrastMode === 'dark');
    root.classList.toggle('app-read-aloud-icons', state.readAloudIconsEnabled);
    root.classList.toggle(
      'app-font-small',
      state.fontScalePercent === FONT_SCALE_PRESET_PERCENT.small,
    );
    root.classList.toggle(
      'app-font-large',
      state.fontScalePercent === FONT_SCALE_PRESET_PERCENT.large,
    );
    root.classList.toggle(
      'app-font-xlarge',
      state.fontScalePercent === FONT_SCALE_PRESET_PERCENT.xlarge,
    );
    root.classList.toggle('app-reduced-motion', state.reducedMotion);
    root.style.setProperty('--kcm-font-scale-percent', `${state.fontScalePercent}`);
    root.style.fontSize = `${state.fontScalePercent}%`;

    if (state.contrastMode === 'light') {
      this.applyContrastTokens(CONTRAST_LIGHT_TOKENS, 'light');
    } else if (state.contrastMode === 'dark') {
      this.applyContrastTokens(CONTRAST_DARK_TOKENS, 'dark');
    } else if (!contrastWasOff || state.contrastMode === 'off') {
      // Restaura tokens do tema de marca ao sair do contraste AAA.
      this.injector.get(ThemeService).reapplyActiveTheme();
      root.style.fontSize = `${state.fontScalePercent}%`;
      root.style.setProperty('--kcm-font-scale-percent', `${state.fontScalePercent}`);
    }
  }

  private applyContrastTokens(tokens: ThemeColorTokens, scheme: 'light' | 'dark'): void {
    const root = this.document?.documentElement;
    if (!root) {
      return;
    }

    root.style.colorScheme = scheme;
    const tokenEntries = Object.entries(THEME_CSS_VAR_MAP) as Array<
      [keyof ThemeColorTokens, string]
    >;
    for (const [tokenKey, cssVar] of tokenEntries) {
      root.style.setProperty(cssVar, tokens[tokenKey]);
    }
  }
}
