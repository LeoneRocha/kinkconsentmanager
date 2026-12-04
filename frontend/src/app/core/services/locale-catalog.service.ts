import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { SUPPORTED_LANGUAGES, SupportedLanguage } from '../models';

export interface LocaleMetadata {
  readonly code: SupportedLanguage;
  readonly short: string;
  readonly name: string;
  readonly nativeName: string;
  readonly flag: string;
}

const LOCALE_METADATA: Readonly<Record<SupportedLanguage, LocaleMetadata>> = {
  'pt-BR': {
    code: 'pt-BR',
    short: 'BR',
    name: 'Português',
    nativeName: 'Português (Brasil)',
    flag: '🇧🇷',
  },
  'pt-PT': {
    code: 'pt-PT',
    short: 'PT',
    name: 'Português',
    nativeName: 'Português (Portugal)',
    flag: '🇵🇹',
  },
  'en-US': {
    code: 'en-US',
    short: 'EN',
    name: 'English',
    nativeName: 'English (US)',
    flag: '🇺🇸',
  },
  'es-ES': {
    code: 'es-ES',
    short: 'ES',
    name: 'Español',
    nativeName: 'Español (ES)',
    flag: '🇪🇸',
  },
  'zh-CN': {
    code: 'zh-CN',
    short: 'ZH',
    name: '中文',
    nativeName: '中文（简体）',
    flag: '🇨🇳',
  },
  'ja-JP': {
    code: 'ja-JP',
    short: 'JA',
    name: '日本語',
    nativeName: '日本語',
    flag: '🇯🇵',
  },
  'de-DE': {
    code: 'de-DE',
    short: 'DE',
    name: 'Deutsch',
    nativeName: 'Deutsch',
    flag: '🇩🇪',
  },
  'fr-FR': {
    code: 'fr-FR',
    short: 'FR',
    name: 'Français',
    nativeName: 'Français',
    flag: '🇫🇷',
  },
  'ru-RU': {
    code: 'ru-RU',
    short: 'RU',
    name: 'Русский',
    nativeName: 'Русский',
    flag: '🇷🇺',
  },
  'it-IT': {
    code: 'it-IT',
    short: 'IT',
    name: 'Italiano',
    nativeName: 'Italiano',
    flag: '🇮🇹',
  },
};

const LANGUAGE_PREFIX_RULES: readonly (readonly [string, SupportedLanguage])[] = [
  ['pt-br', 'pt-BR'],
  ['pt-', 'pt-PT'],
  ['es', 'es-ES'],
  ['zh', 'zh-CN'],
  ['ja', 'ja-JP'],
  ['de', 'de-DE'],
  ['fr', 'fr-FR'],
  ['ru', 'ru-RU'],
  ['it', 'it-IT'],
  ['en', 'en-US'],
];

/**
 * Catalog of supported interface locales and browser language resolution rules.
 */
@Injectable({ providedIn: 'root' })
export class LocaleCatalogService {
  getFallbackLocales(): readonly LocaleMetadata[] {
    return Object.values(LOCALE_METADATA);
  }

  getFixedLocales(): Observable<readonly LocaleMetadata[]> {
    return of(this.getFallbackLocales());
  }

  getLocaleByCode(code: string): LocaleMetadata | undefined {
    if (!this.isSupportedLocale(code)) {
      return undefined;
    }
    return LOCALE_METADATA[code];
  }

  isSupportedLocale(value: unknown): value is SupportedLanguage {
    return typeof value === 'string' && (SUPPORTED_LANGUAGES as readonly string[]).includes(value);
  }

  resolveBrowserPreferredLocale(
    browserLang?: string | readonly string[] | null,
  ): SupportedLanguage {
    for (const candidate of this.collectLanguageCandidates(browserLang)) {
      const matched = this.matchCandidateLocale(candidate);
      if (matched) {
        return matched;
      }
    }

    return 'pt-BR';
  }

  private matchCandidateLocale(candidate: string): SupportedLanguage | undefined {
    const normalized = candidate.trim().toLowerCase();
    if (normalized === 'pt') {
      return 'pt-PT';
    }

    const match = LANGUAGE_PREFIX_RULES.find(([prefix]) => normalized.startsWith(prefix));
    return match?.[1];
  }

  private collectLanguageCandidates(browserLang?: string | readonly string[] | null): string[] {
    if (Array.isArray(browserLang)) {
      return browserLang.filter((entry): entry is string => typeof entry === 'string');
    }

    if (typeof browserLang === 'string') {
      return [browserLang];
    }

    if (typeof navigator === 'undefined') {
      return [];
    }

    const candidates: string[] = [];
    if (Array.isArray(navigator.languages)) {
      for (const lang of navigator.languages) {
        if (typeof lang === 'string') {
          candidates.push(lang);
        }
      }
    }
    if (typeof navigator.language === 'string' && navigator.language.trim().length > 0) {
      candidates.push(navigator.language);
    }

    return candidates;
  }
}
