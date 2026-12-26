import { computed, DestroyRef, DOCUMENT, effect, inject, Injectable, signal } from '@angular/core';
import {
  ThemeMode,
  USER_PREFERENCES_REPOSITORY_TOKEN,
} from '../repositories/user-preferences.repository';
import {
  getThemePreset,
  THEME_CSS_VAR_MAP,
  THEME_PRESETS,
  ThemeColorTokens,
  ThemePresetDefinition,
} from '../themes';
import { StorageScopeService } from '../storage/storage-scope.service';

export { PREF_THEME_KEY as THEME_STORAGE_KEY } from '../repositories/user-preferences.repository';
export type { ThemeMode } from '../repositories/user-preferences.repository';
export type { ThemeColorTokens, ThemeId, ThemePresetDefinition } from '../themes';

/**
 * Signal-backed theme manager persisting choices via `UserPreferencesRepository`,
 * synchronizing live OS `prefers-color-scheme` changes when no explicit choice is saved,
 * and exposing token-driven presets structured for future user color customization.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly preferencesRepo = inject(USER_PREFERENCES_REPOSITORY_TOKEN);

  private readonly savedMode = signal<ThemeMode | null>(this.preferencesRepo.getTheme());
  private readonly systemDark = signal<boolean>(this.readSystemDark());
  private readonly tokenOverrides = signal<Partial<ThemeColorTokens>>({});

  readonly presets: readonly ThemePresetDefinition[] = THEME_PRESETS;
  readonly customTokenOverrides = this.tokenOverrides.asReadonly();
  readonly isSystemDefault = computed<boolean>(() => this.savedMode() === null);

  readonly theme = computed<ThemeMode>(() => {
    const saved = this.savedMode();
    if (saved) {
      return saved;
    }
    // Sem escolha salva: segue o SO/navegador — Escuro (Vermelho) ou Claro (branco).
    return this.systemDark() ? 'dark-red' : 'light';
  });

  readonly activePreset = computed<ThemePresetDefinition>(() => getThemePreset(this.theme()));
  readonly isDark = computed<boolean>(() => this.activePreset().colorScheme === 'dark');
  readonly isSober = computed<boolean>(() => this.theme() === 'sober');

  constructor() {
    this.applyThemeToDom(this.activePreset(), this.tokenOverrides());
    effect(() => {
      this.applyThemeToDom(this.activePreset(), this.tokenOverrides());
    });
    this.watchSystemTheme();
    inject(StorageScopeService).onPreferenceScopeChange(() => this.reloadSavedTheme());
  }

  /**
   * Explicitly switches the application theme and persists it in the browser repository.
   */
  setTheme(mode: ThemeMode): void {
    this.preferencesRepo.saveTheme(mode);
    this.savedMode.set(mode);
    this.applyThemeToDom(getThemePreset(mode), this.tokenOverrides());
  }

  /**
   * Toggles between the branded light and dark-red defaults and returns the newly activated mode.
   */
  toggleTheme(): ThemeMode {
    const nextMode: ThemeMode = this.isDark() ? 'light' : 'dark-red';
    this.setTheme(nextMode);
    return nextMode;
  }

  /**
   * Clears any saved theme override so the application follows the live OS preference again.
   */
  clearSavedTheme(): void {
    this.preferencesRepo.clearTheme();
    this.savedMode.set(null);
    this.applyThemeToDom(this.activePreset(), this.tokenOverrides());
  }

  /**
   * Applies custom CSS token overrides on top of the active preset (foundation for future user color customization).
   */
  setCustomColorTokens(tokens: Partial<ThemeColorTokens>): void {
    this.tokenOverrides.set({ ...tokens });
    this.applyThemeToDom(this.activePreset(), this.tokenOverrides());
  }

  /**
   * Removes any runtime custom CSS token overrides, restoring pure preset tokens.
   */
  clearCustomColorTokens(): void {
    this.tokenOverrides.set({});
    this.applyThemeToDom(this.activePreset(), {});
  }

  /** Relê o tema do escopo ativo e o aplica, sem gravar. */
  private reloadSavedTheme(): void {
    this.savedMode.set(this.preferencesRepo.getTheme());
    this.applyThemeToDom(this.activePreset(), this.tokenOverrides());
  }

  private getMatchMedia(): ((query: string) => MediaQueryList) | null {
    if (typeof globalThis.matchMedia === 'function') {
      return globalThis.matchMedia.bind(globalThis);
    }
    const docView = this.document?.defaultView;
    if (docView && typeof docView.matchMedia === 'function') {
      return docView.matchMedia.bind(docView);
    }
    return null;
  }

  private readSystemDark(): boolean {
    const matchMediaFn = this.getMatchMedia();
    if (!matchMediaFn) {
      return false;
    }
    try {
      return matchMediaFn('(prefers-color-scheme: dark)')?.matches ?? false;
    } catch {
      return false;
    }
  }

  private watchSystemTheme(): void {
    const matchMediaFn = this.getMatchMedia();
    if (!matchMediaFn) {
      return;
    }

    let media: MediaQueryList | undefined;
    try {
      media = matchMediaFn('(prefers-color-scheme: dark)');
    } catch {
      return;
    }

    if (!media) {
      return;
    }

    const onChange = (event?: MediaQueryListEvent): void => {
      const nextMatches = event ? event.matches : media!.matches;
      this.systemDark.set(nextMatches);
    };

    if (typeof media.addEventListener !== 'function') {
      return;
    }

    media.addEventListener('change', onChange);
    this.destroyRef.onDestroy(() => {
      media?.removeEventListener?.('change', onChange);
    });
  }

  /**
   * Reaplica o preset ativo no DOM (usado ao sair do contraste AAA de acessibilidade).
   */
  reapplyActiveTheme(): void {
    this.applyThemeToDom(this.activePreset(), this.tokenOverrides());
  }

  private applyThemeToDom(
    preset: ThemePresetDefinition,
    overrides: Partial<ThemeColorTokens>,
  ): void {
    const root = this.document?.documentElement;
    if (!root) {
      return;
    }

    root.classList.toggle('app-dark', preset.colorScheme === 'dark');
    root.classList.toggle('app-theme-sober', preset.id === 'sober');
    root.dataset['theme'] = preset.id;

    // Com contraste AAA ativo, o AccessibilityService é dono dos tokens de cor.
    if (root.classList.contains('app-high-contrast')) {
      return;
    }

    root.style.colorScheme = preset.colorScheme;

    const tokenEntries = Object.entries(THEME_CSS_VAR_MAP) as Array<
      [keyof ThemeColorTokens, string]
    >;
    for (const [tokenKey, cssVar] of tokenEntries) {
      const overrideValue = overrides[tokenKey]?.trim();
      root.style.setProperty(cssVar, overrideValue || preset.tokens[tokenKey]);
    }
  }
}
