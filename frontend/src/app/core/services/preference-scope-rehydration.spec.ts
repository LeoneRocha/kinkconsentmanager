import { TestBed } from '@angular/core/testing';
import { provideTranslateLoader, provideTranslateService } from '@ngx-translate/core';
import { TranslateLoader, TranslateService, TranslationObject } from '@ngx-translate/core';
import { Observable, Subject } from 'rxjs';
import {
  AccessibilityPreferences,
  USER_PREFERENCES_REPOSITORY_TOKEN,
} from '../repositories/user-preferences.repository';
import { StorageScopeService } from '../storage/storage-scope.service';
import { AccessibilityService } from './accessibility.service';
import { I18nService } from './i18n.service';
import { ThemeService } from './theme.service';

const loads = new Map<string, Subject<TranslationObject>>();

/** Cada idioma só termina de carregar quando o teste responde. */
class ControlledLoader implements TranslateLoader {
  getTranslation(lang: string): Observable<TranslationObject> {
    const load = new Subject<TranslationObject>();
    loads.set(lang, load);
    return load;
  }
}

const ACCOUNT_A11Y: AccessibilityPreferences = {
  audioAssistEnabled: true,
  visualCaptionsEnabled: false,
  readAloudIconsEnabled: false,
  speechRate: 1,
  contrastMode: 'dark',
  fontScale: 'large',
  fontScalePercent: 112.5,
  reducedMotion: true,
};

describe('preferences reread on account change', () => {
  const root = document.documentElement;
  let scope: StorageScopeService;

  const enter = (): void => scope.activate(19);
  const leave = (): void => scope.deactivate({ forgetHint: true, keepPreferenceScope: false });
  const flushLoad = (lang: string): void => {
    loads.get(lang)?.next({});
    loads.get(lang)?.complete();
  };
  const snapshot = (): unknown[] => [
    TestBed.inject(ThemeService).theme(),
    TestBed.inject(I18nService).currentLang(),
    root.lang,
    TestBed.inject(AccessibilityService).contrastMode(),
    root.classList.contains('app-high-contrast'),
    root.style.fontSize,
  ];

  /** Visitante com tema claro e português; conta 19 com tema sóbrio, inglês e acessibilidade própria. */
  const seedPreferences = (): void => {
    const preferences = TestBed.inject(USER_PREFERENCES_REPOSITORY_TOKEN);
    preferences.saveTheme('light');
    preferences.saveLanguage('pt-BR');
    enter();
    preferences.saveTheme('sober');
    preferences.saveLanguage('en-US');
    preferences.saveAccessibility(ACCOUNT_A11Y);
    leave();
  };

  beforeEach(() => {
    localStorage.clear();
    root.className = '';
    root.removeAttribute('style');
    loads.clear();
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService({
          fallbackLang: 'en-US',
          loader: provideTranslateLoader(ControlledLoader),
        }),
      ],
    });
    scope = TestBed.inject(StorageScopeService);
  });

  afterEach(() => {
    localStorage.clear();
    root.className = '';
    root.removeAttribute('style');
    jest.restoreAllMocks();
  });

  // Cenário: login e logout com os serviços de aparência já criados.
  // Objetivo: aplicar as preferências da conta, voltar às do visitante no logout e não gravar nem falar.
  it('should apply the account preferences and restore the visitor ones without saving', () => {
    // Arrange
    seedPreferences();
    const preferences = TestBed.inject(USER_PREFERENCES_REPOSITORY_TOKEN);
    const asGuest = snapshot();
    const speak = jest.spyOn(TestBed.inject(AccessibilityService), 'speak');
    const announce = jest.spyOn(TestBed.inject(AccessibilityService), 'announce');
    const saves = [
      jest.spyOn(preferences, 'saveTheme'),
      jest.spyOn(preferences, 'saveLanguage'),
      jest.spyOn(preferences, 'saveAccessibility'),
    ];

    // Act
    enter();
    const asAccount = snapshot();
    leave();

    // Assert
    expect(asGuest).toEqual(['light', 'pt-BR', 'pt-BR', 'off', false, '100%']);
    expect(asAccount).toEqual(['sober', 'en-US', 'en-US', 'dark', true, '112.5%']);
    expect(snapshot()).toEqual(asGuest);
    expect(root.dataset['theme']).toBe('light');
    for (const spy of [...saves, speak, announce]) {
      expect(spy).not.toHaveBeenCalled();
    }
  });

  // Cenário: a carga do idioma da conta termina depois de a pessoa já ter saído.
  // Objetivo: o idioma do visitante não é sobreposto.
  it('should ignore an older translation load that finishes late', () => {
    // Arrange
    seedPreferences();
    const i18n = TestBed.inject(I18nService);
    flushLoad('pt-BR');
    enter();
    leave();

    // Act
    flushLoad('en-US');

    // Assert
    expect(i18n.currentLang()).toBe('pt-BR');
    expect(TestBed.inject(TranslateService).getCurrentLang()).toBe('pt-BR');
  });

  // Cenário: o arquivo do idioma da conta falha.
  // Objetivo: login e logout seguem sem erro.
  it('should survive a translation load failure', () => {
    // Arrange
    seedPreferences();
    TestBed.inject(I18nService);
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    flushLoad('pt-BR');

    // Act
    enter();
    const fail = (): void => loads.get('en-US')?.error(new Error('offline'));

    // Assert
    expect(fail).not.toThrow();
    expect(leave).not.toThrow();
    expect(TestBed.inject(I18nService).currentLang()).toBe('pt-BR');
  });

  // Cenário: conta sem idioma salvo, com o visitante em espanhol.
  // Objetivo: usar o idioma do navegador.
  it('should use the browser language when the account has none saved', () => {
    // Arrange
    TestBed.inject(USER_PREFERENCES_REPOSITORY_TOKEN).saveLanguage('es-ES');
    const i18n = TestBed.inject(I18nService);

    // Act
    enter();

    // Assert
    expect(i18n.currentLang()).toBe('en-US');
    expect(i18n.isBrowserDefault()).toBe(true);
  });
});
