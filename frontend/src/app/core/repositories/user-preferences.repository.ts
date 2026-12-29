import { inject, Injectable, InjectionToken, Signal } from '@angular/core';
import { ExternalAuthUxMode, SupportedLanguage } from '../models';
import { ChecklistVersionType, isChecklistVersionType } from '../models/enums';
import { StorageOptions } from '../services/storage.service';
import { ScopedStorageMaintenanceService } from '../storage/scoped-storage-maintenance.service';
import { resolveScopedStorageKey } from '../storage/storage-key-scope.helper';
import {
  PREF_ACCESSIBILITY_KEY,
  PREF_CHECKLIST_CHROME_KEY,
  PREF_EXTERNAL_UX_MODE_KEY,
  PREF_LANGUAGE_KEY,
  PREF_THEME_KEY,
} from '../storage/storage-keys.constants';
import { StorageScopeService } from '../storage/storage-scope.service';
import { migrateLegacyThemeId, ThemeId } from '../themes';
import { CHECKLIST_FILLABLE_VERSIONS, isFillableVersion } from '../utils/checklist-version.helper';
import { BROWSER_STORAGE_REPOSITORY_TOKEN } from './browser-storage.repository';

export {
  PREF_ACCESSIBILITY_KEY,
  PREF_CHECKLIST_CHROME_KEY,
  PREF_EXTERNAL_UX_MODE_KEY,
  PREF_LANGUAGE_KEY,
  PREF_THEME_KEY,
};
/** Edição marcada no passo 1 de `/checklist` (só o número; `0` é a Mínima). */
export const PREF_EDITION_CHOICE_KEY = 'kcm_checklist_edition_choice_v1';
/** Último estilo do resumo escolhido em `/checklist/export`. */
export const PREF_EXPORT_LAYOUT_KEY = 'kcm_export_layout_v1';

/** Layouts disponíveis para pré-visualização e exportação. */
export type ExportPreviewLayout = 'modern' | 'classic';

export type ThemeMode = ThemeId;
export type FontScale = 'small' | 'normal' | 'large' | 'xlarge';
export type ContrastMode = 'off' | 'light' | 'dark';
export type SpeechRate = 0.85 | 1 | 1.2;

/** Percentual da fonte na raiz (100 = padrão). Intervalo e passo usados pelo +/- dinâmico. */
export const FONT_SCALE_PERCENT_MIN = 75;
export const FONT_SCALE_PERCENT_MAX = 200;
export const FONT_SCALE_PERCENT_STEP = 6.25;
export const FONT_SCALE_PRESET_PERCENT: Readonly<Record<FontScale, number>> = {
  small: 87.5,
  normal: 100,
  large: 112.5,
  xlarge: 125,
};

export interface AccessibilityPreferences {
  readonly audioAssistEnabled: boolean;
  readonly visualCaptionsEnabled: boolean;
  /** Exibe botões de leitura individual (speakers) no layout. */
  readonly readAloudIconsEnabled: boolean;
  readonly speechRate: SpeechRate;
  /** Dois modos AAA explícitos (claro/escuro); `off` desliga o reforço. */
  readonly contrastMode: ContrastMode;
  readonly fontScale: FontScale;
  /** Escala percentual dinâmica (além dos presets). */
  readonly fontScalePercent: number;
  readonly reducedMotion: boolean;
}

export interface ChecklistChromePreferences {
  readonly viewSectionExpanded: boolean;
  readonly progressExpanded: boolean;
  readonly legendExpanded: boolean;
}

export const DEFAULT_CHECKLIST_CHROME_PREFERENCES: ChecklistChromePreferences = {
  viewSectionExpanded: false,
  progressExpanded: false,
  legendExpanded: true,
};

export interface UserPreferencesSnapshot {
  readonly theme: ThemeMode | null;
  readonly language: SupportedLanguage | null;
  readonly accessibility: AccessibilityPreferences | null;
}

function resolveThemeMode(value: unknown): ThemeMode | null {
  return migrateLegacyThemeId(value);
}

function isSupportedLanguage(value: unknown): value is SupportedLanguage {
  return value === 'pt-BR' || value === 'en-US' || value === 'es-ES';
}

function isFontScale(value: unknown): value is FontScale {
  return value === 'small' || value === 'normal' || value === 'large' || value === 'xlarge';
}

function isContrastMode(value: unknown): value is ContrastMode {
  return value === 'off' || value === 'light' || value === 'dark';
}

function sanitizeFontScalePercent(value: unknown, fallbackFontScale: FontScale): number {
  const preset = FONT_SCALE_PRESET_PERCENT[fallbackFontScale];
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return preset;
  }
  const clamped = Math.min(FONT_SCALE_PERCENT_MAX, Math.max(FONT_SCALE_PERCENT_MIN, value));
  // Alinha ao passo de 6.25% para estabilidade do +/-.
  return Math.round(clamped / FONT_SCALE_PERCENT_STEP) * FONT_SCALE_PERCENT_STEP;
}

function sanitizeContrastMode(record: Record<string, unknown>): ContrastMode {
  if (isContrastMode(record['contrastMode'])) {
    return record['contrastMode'];
  }
  // Legado: highContrast boolean → contraste claro AAA.
  return record['highContrast'] === true ? 'light' : 'off';
}

const SPEECH_RATE_EPSILON = 1e-9;
const ALLOWED_SPEECH_RATES: readonly SpeechRate[] = [0.85, 1, 1.2];

function isSpeechRate(value: unknown): value is SpeechRate {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return false;
  }
  return ALLOWED_SPEECH_RATES.some((rate) => Math.abs(rate - value) < SPEECH_RATE_EPSILON);
}

function sanitizeAccessibility(raw: unknown): AccessibilityPreferences | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }

  const record = raw as Record<string, unknown>;
  const fontScale = isFontScale(record['fontScale']) ? record['fontScale'] : 'normal';
  return {
    audioAssistEnabled: record['audioAssistEnabled'] === true,
    visualCaptionsEnabled: record['visualCaptionsEnabled'] === true,
    readAloudIconsEnabled: record['readAloudIconsEnabled'] === true,
    speechRate: isSpeechRate(record['speechRate']) ? record['speechRate'] : 1,
    contrastMode: sanitizeContrastMode(record),
    fontScale,
    fontScalePercent: sanitizeFontScalePercent(record['fontScalePercent'], fontScale),
    reducedMotion: record['reducedMotion'] === true,
  };
}

function sanitizeChecklistChrome(raw: unknown): ChecklistChromePreferences | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }

  const record = raw as Record<string, unknown>;
  return {
    viewSectionExpanded:
      typeof record['viewSectionExpanded'] === 'boolean'
        ? record['viewSectionExpanded']
        : DEFAULT_CHECKLIST_CHROME_PREFERENCES.viewSectionExpanded,
    progressExpanded:
      typeof record['progressExpanded'] === 'boolean'
        ? record['progressExpanded']
        : DEFAULT_CHECKLIST_CHROME_PREFERENCES.progressExpanded,
    legendExpanded:
      typeof record['legendExpanded'] === 'boolean'
        ? record['legendExpanded']
        : DEFAULT_CHECKLIST_CHROME_PREFERENCES.legendExpanded,
  };
}

/**
 * Repository contract managing browser-persisted user preferences (theme, language, accessibility, and custom keys).
 * Named preferences live under the active identity scope (`_user_<id>` or `_anonymous`); the generic
 * `getPreference`/`savePreference`/`removePreference` use the key exactly as given, without a scope.
 */
export interface IUserPreferencesRepository {
  /** Identity whose preferences are read and written; `null` for the anonymous visitor. */
  readonly preferenceScope: Signal<number | null>;
  getTheme(): ThemeMode | null;
  saveTheme(theme: ThemeMode): boolean;
  clearTheme(): void;
  getLanguage(): SupportedLanguage | null;
  saveLanguage(language: SupportedLanguage): boolean;
  clearLanguage(): void;
  getAccessibility(): AccessibilityPreferences | null;
  saveAccessibility(preferences: AccessibilityPreferences): boolean;
  clearAccessibility(): void;
  getChecklistChrome(): ChecklistChromePreferences | null;
  saveChecklistChrome(preferences: ChecklistChromePreferences): boolean;
  clearChecklistChrome(): void;
  getEditionChoice(): ChecklistVersionType | null;
  saveEditionChoice(edition: ChecklistVersionType): boolean;
  clearEditionChoice(): void;
  getExportLayout(): ExportPreviewLayout | null;
  saveExportLayout(layout: ExportPreviewLayout): boolean;
  clearExportLayout(): void;
  getExternalUxMode(): ExternalAuthUxMode | null;
  saveExternalUxMode(mode: ExternalAuthUxMode): boolean;
  clearExternalUxMode(): void;
  getPreference<T>(key: string): T | null;
  savePreference<T>(key: string, value: T, options?: StorageOptions): boolean;
  removePreference(key: string): void;
  getSnapshot(): UserPreferencesSnapshot;
  clearAll(): void;
}

/**
 * Browser localStorage-backed repository validating and persisting user UI & accessibility preferences.
 */
@Injectable({ providedIn: 'root' })
export class UserPreferencesRepository implements IUserPreferencesRepository {
  private readonly storageRepo = inject(BROWSER_STORAGE_REPOSITORY_TOKEN);
  private readonly fillableVersions = inject(CHECKLIST_FILLABLE_VERSIONS);
  private readonly maintenance = inject(ScopedStorageMaintenanceService);

  readonly preferenceScope = inject(StorageScopeService).preferenceUserId;

  getTheme(): ThemeMode | null {
    const raw = this.storageRepo.get<unknown>(this.scopedKey(PREF_THEME_KEY), 'local');
    const theme = resolveThemeMode(raw);
    // Escuro (Azul) legado (`dark`) → persiste o substituto `dark-red`.
    if (theme && raw === 'dark') {
      this.saveTheme(theme);
    }
    return theme;
  }

  saveTheme(theme: ThemeMode): boolean {
    return this.storageRepo.set(this.scopedKey(PREF_THEME_KEY), theme, undefined, 'local');
  }

  clearTheme(): void {
    this.storageRepo.remove(this.scopedKey(PREF_THEME_KEY), 'local');
  }

  getLanguage(): SupportedLanguage | null {
    const raw = this.storageRepo.get<unknown>(this.scopedKey(PREF_LANGUAGE_KEY), 'local');
    return isSupportedLanguage(raw) ? raw : null;
  }

  saveLanguage(language: SupportedLanguage): boolean {
    return this.storageRepo.set(this.scopedKey(PREF_LANGUAGE_KEY), language, undefined, 'local');
  }

  clearLanguage(): void {
    this.storageRepo.remove(this.scopedKey(PREF_LANGUAGE_KEY), 'local');
  }

  getAccessibility(): AccessibilityPreferences | null {
    const raw = this.storageRepo.get<unknown>(this.scopedKey(PREF_ACCESSIBILITY_KEY), 'local');
    return sanitizeAccessibility(raw);
  }

  saveAccessibility(preferences: AccessibilityPreferences): boolean {
    return this.storageRepo.set(
      this.scopedKey(PREF_ACCESSIBILITY_KEY),
      preferences,
      undefined,
      'local',
    );
  }

  clearAccessibility(): void {
    this.storageRepo.remove(this.scopedKey(PREF_ACCESSIBILITY_KEY), 'local');
  }

  getChecklistChrome(): ChecklistChromePreferences | null {
    const raw = this.storageRepo.get<unknown>(this.scopedKey(PREF_CHECKLIST_CHROME_KEY), 'local');
    return sanitizeChecklistChrome(raw);
  }

  saveChecklistChrome(preferences: ChecklistChromePreferences): boolean {
    return this.storageRepo.set(
      this.scopedKey(PREF_CHECKLIST_CHROME_KEY),
      preferences,
      undefined,
      'local',
    );
  }

  clearChecklistChrome(): void {
    this.storageRepo.remove(this.scopedKey(PREF_CHECKLIST_CHROME_KEY), 'local');
  }

  /** Edição salva; valor inválido ou que o app não preenche é removido. O `0` (Mínima) é válido. */
  getEditionChoice(): ChecklistVersionType | null {
    const raw = this.storageRepo.get<unknown>(this.scopedKey(PREF_EDITION_CHOICE_KEY), 'local');
    if (raw === null) {
      return null;
    }
    if (isChecklistVersionType(raw) && isFillableVersion(raw, this.fillableVersions)) {
      return raw;
    }
    this.clearEditionChoice();
    return null;
  }

  saveEditionChoice(edition: ChecklistVersionType): boolean {
    return this.storageRepo.set(
      this.scopedKey(PREF_EDITION_CHOICE_KEY),
      edition,
      undefined,
      'local',
    );
  }

  clearEditionChoice(): void {
    this.storageRepo.remove(this.scopedKey(PREF_EDITION_CHOICE_KEY), 'local');
  }

  /** Estilo do resumo salvo; valor inválido é removido. */
  getExportLayout(): ExportPreviewLayout | null {
    const raw = this.storageRepo.get<unknown>(this.scopedKey(PREF_EXPORT_LAYOUT_KEY), 'local');
    if (raw === null) {
      return null;
    }
    if (raw === 'modern' || raw === 'classic') {
      return raw;
    }
    this.clearExportLayout();
    return null;
  }

  saveExportLayout(layout: ExportPreviewLayout): boolean {
    return this.storageRepo.set(this.scopedKey(PREF_EXPORT_LAYOUT_KEY), layout, undefined, 'local');
  }

  clearExportLayout(): void {
    this.storageRepo.remove(this.scopedKey(PREF_EXPORT_LAYOUT_KEY), 'local');
  }

  getExternalUxMode(): ExternalAuthUxMode | null {
    const raw = this.storageRepo.get<unknown>(this.scopedKey(PREF_EXTERNAL_UX_MODE_KEY), 'local');
    return raw === 'redirect' || raw === 'popup' ? raw : null;
  }

  saveExternalUxMode(mode: ExternalAuthUxMode): boolean {
    return this.storageRepo.set(
      this.scopedKey(PREF_EXTERNAL_UX_MODE_KEY),
      mode,
      undefined,
      'local',
    );
  }

  clearExternalUxMode(): void {
    this.storageRepo.remove(this.scopedKey(PREF_EXTERNAL_UX_MODE_KEY), 'local');
  }

  getPreference<T>(key: string): T | null {
    return this.storageRepo.get<T>(key, 'local');
  }

  savePreference<T>(key: string, value: T, options?: StorageOptions): boolean {
    return this.storageRepo.set(key, value, options, 'local');
  }

  removePreference(key: string): void {
    this.storageRepo.remove(key, 'local');
  }

  getSnapshot(): UserPreferencesSnapshot {
    return {
      theme: this.getTheme(),
      language: this.getLanguage(),
      accessibility: this.getAccessibility(),
    };
  }

  clearAll(): void {
    this.clearTheme();
    this.clearLanguage();
    this.clearAccessibility();
    this.clearChecklistChrome();
    this.clearEditionChoice();
    this.clearExportLayout();
    this.clearExternalUxMode();
  }

  /** Chave do escopo ativo, resolvida a cada acesso, depois de migrar as chaves antigas. */
  private scopedKey(baseKey: string): string {
    const userId = this.preferenceScope();
    this.maintenance.migrateLegacyKey(baseKey, userId);
    return resolveScopedStorageKey(baseKey, userId);
  }
}

export const USER_PREFERENCES_REPOSITORY_TOKEN = new InjectionToken<IUserPreferencesRepository>(
  'USER_PREFERENCES_REPOSITORY',
  {
    providedIn: 'root',
    factory: () => inject(UserPreferencesRepository),
  },
);
