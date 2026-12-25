import { TestBed } from '@angular/core/testing';
import {
  DEFAULT_CHECKLIST_CHROME_PREFERENCES,
  PREF_ACCESSIBILITY_KEY,
  PREF_CHECKLIST_CHROME_KEY,
  PREF_LANGUAGE_KEY,
  PREF_THEME_KEY,
  USER_PREFERENCES_REPOSITORY_TOKEN,
  UserPreferencesRepository,
} from './user-preferences.repository';

describe('UserPreferencesRepository', () => {
  let repository: UserPreferencesRepository;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    repository = TestBed.inject(UserPreferencesRepository);
  });

  afterEach(() => {
    localStorage.clear();
    jest.restoreAllMocks();
  });

  // Cenário: Gravação e leitura de tema, idioma e acessibilidade no repositório.
  // Objetivo: Garantir persistência sob as chaves oficiais e retorno consistente em getSnapshot().
  it('should persist, read, snapshot, and clear theme, language, and accessibility preferences', () => {
    const tokenInstance = TestBed.inject(USER_PREFERENCES_REPOSITORY_TOKEN);
    expect(tokenInstance).toBeTruthy();

    expect(repository.saveTheme('dark-red')).toBe(true);
    expect(repository.saveLanguage('en-US')).toBe(true);
    expect(
      repository.saveAccessibility({
        audioAssistEnabled: true,
        visualCaptionsEnabled: true,
        readAloudIconsEnabled: true,
        speechRate: 1.2,
        contrastMode: 'light',
        fontScale: 'large',
        fontScalePercent: 112.5,
        reducedMotion: false,
      }),
    ).toBe(true);

    expect(repository.getTheme()).toBe('dark-red');
    expect(repository.getLanguage()).toBe('en-US');
    expect(repository.getAccessibility()).toEqual({
      audioAssistEnabled: true,
      visualCaptionsEnabled: true,
      readAloudIconsEnabled: true,
      speechRate: 1.2,
      contrastMode: 'light',
      fontScale: 'large',
      fontScalePercent: 112.5,
      reducedMotion: false,
    });

    expect(repository.getSnapshot()).toEqual({
      theme: 'dark-red',
      language: 'en-US',
      accessibility: {
        audioAssistEnabled: true,
        visualCaptionsEnabled: true,
        readAloudIconsEnabled: true,
        speechRate: 1.2,
        contrastMode: 'light',
        fontScale: 'large',
        fontScalePercent: 112.5,
        reducedMotion: false,
      },
    });

    repository.clearAll();
    expect(repository.getSnapshot()).toEqual({
      theme: null,
      language: null,
      accessibility: null,
    });
  });

  // Cenário: Dados corrompidos ou inválidos previamente gravados no localStorage do navegador.
  // Objetivo: Rejeitar tema/idioma inválidos retornando null e sanitizar campos inválidos em acessibilidade.
  it('should validate corrupted stored preferences and support custom extension keys', () => {
    localStorage.setItem(PREF_THEME_KEY, 'neon');
    localStorage.setItem(PREF_LANGUAGE_KEY, 'nl-NL');
    localStorage.setItem(
      PREF_ACCESSIBILITY_KEY,
      JSON.stringify({
        audioAssistEnabled: 'yes',
        speechRate: 99,
        fontScale: 'huge',
        highContrast: true,
      }),
    );

    expect(repository.getTheme()).toBeNull();
    expect(repository.getLanguage()).toBeNull();
    expect(repository.getAccessibility()).toEqual({
      audioAssistEnabled: false,
      visualCaptionsEnabled: false,
      readAloudIconsEnabled: false,
      speechRate: 1,
      contrastMode: 'light',
      fontScale: 'normal',
      fontScalePercent: 100,
      reducedMotion: false,
    });

    expect(repository.savePreference('kcm_custom_view', { compact: true })).toBe(true);
    expect(repository.getPreference<{ compact: boolean }>('kcm_custom_view')).toEqual({
      compact: true,
    });
    repository.removePreference('kcm_custom_view');
    expect(repository.getPreference('kcm_custom_view')).toBeNull();
  });

  // Cenário: Persistência dos presets de tema, incluindo dark-red e dark-mono.
  // Objetivo: Garantir que o repositório aceite e restaure todos os ids de tema válidos.
  it('should persist and restore sober, dark-red, and dark-mono theme preferences', () => {
    expect(repository.saveTheme('sober')).toBe(true);
    expect(repository.getTheme()).toBe('sober');
    expect(repository.getSnapshot().theme).toBe('sober');

    expect(repository.saveTheme('dark-red')).toBe(true);
    expect(repository.getTheme()).toBe('dark-red');

    expect(repository.saveTheme('dark-mono')).toBe(true);
    expect(repository.getTheme()).toBe('dark-mono');
  });

  // Cenário: Persistência e sanitização das preferências de ocultar/mostrar do topo do checklist.
  // Objetivo: Gravar/ler kcm_checklist_chrome_v1, sanitizar campos inválidos/parciais e limpar em clearAll().
  it('should persist, sanitize, and clear checklist chrome preferences', () => {
    // Arrange & Act
    expect(repository.getChecklistChrome()).toBeNull();
    expect(
      repository.saveChecklistChrome({
        viewSectionExpanded: true,
        progressExpanded: true,
        legendExpanded: false,
      }),
    ).toBe(true);

    // Assert
    expect(repository.getChecklistChrome()).toEqual({
      viewSectionExpanded: true,
      progressExpanded: true,
      legendExpanded: false,
    });

    // Act — dado parcial/inválido
    localStorage.setItem(
      PREF_CHECKLIST_CHROME_KEY,
      JSON.stringify({ viewSectionExpanded: 'yes', legendExpanded: false }),
    );
    expect(repository.getChecklistChrome()).toEqual({
      viewSectionExpanded: DEFAULT_CHECKLIST_CHROME_PREFERENCES.viewSectionExpanded,
      progressExpanded: DEFAULT_CHECKLIST_CHROME_PREFERENCES.progressExpanded,
      legendExpanded: false,
    });

    // Act — valor não objeto
    localStorage.setItem(PREF_CHECKLIST_CHROME_KEY, '[]');
    expect(repository.getChecklistChrome()).toBeNull();

    // Act — clearAll
    repository.saveChecklistChrome({
      viewSectionExpanded: true,
      progressExpanded: true,
      legendExpanded: false,
    });
    repository.clearAll();
    expect(repository.getChecklistChrome()).toBeNull();
  });
});
