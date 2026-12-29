import { TestBed } from '@angular/core/testing';
import { ChecklistVersionType } from '../models/enums';
import {
  DEFAULT_CHECKLIST_CHROME_PREFERENCES,
  PREF_ACCESSIBILITY_KEY,
  PREF_CHECKLIST_CHROME_KEY,
  PREF_EDITION_CHOICE_KEY,
  PREF_EXPORT_LAYOUT_KEY,
  PREF_LANGUAGE_KEY,
  PREF_THEME_KEY,
  USER_PREFERENCES_REPOSITORY_TOKEN,
  UserPreferencesRepository,
} from './user-preferences.repository';
import {
  SESSION_HINT_STORAGE_KEY,
  STORAGE_SCOPE_HINT_KEY,
} from '../storage/storage-keys.constants';
import { StorageScopeService } from '../storage/storage-scope.service';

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
    localStorage.setItem(`${PREF_THEME_KEY}_anonymous`, 'neon');
    localStorage.setItem(`${PREF_LANGUAGE_KEY}_anonymous`, 'nl-NL');
    localStorage.setItem(
      `${PREF_ACCESSIBILITY_KEY}_anonymous`,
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
      `${PREF_CHECKLIST_CHROME_KEY}_anonymous`,
      JSON.stringify({ viewSectionExpanded: 'yes', legendExpanded: false }),
    );
    expect(repository.getChecklistChrome()).toEqual({
      viewSectionExpanded: DEFAULT_CHECKLIST_CHROME_PREFERENCES.viewSectionExpanded,
      progressExpanded: DEFAULT_CHECKLIST_CHROME_PREFERENCES.progressExpanded,
      legendExpanded: false,
    });

    // Act — valor não objeto
    localStorage.setItem(`${PREF_CHECKLIST_CHROME_KEY}_anonymous`, '[]');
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

  // Cenário: gravação e leitura da edição escolhida, incluindo a Mínima (0).
  // Objetivo: o 0 é válido, sem checagem falsy, e `clearAll` remove a escolha.
  it.each([ChecklistVersionType.Minimal, ChecklistVersionType.Complete])(
    'should persist, read and clear the edition choice %s',
    (edition) => {
      // Act
      const saved = repository.saveEditionChoice(edition);
      const read = repository.getEditionChoice();
      repository.clearAll();

      // Assert
      expect(saved).toBe(true);
      expect(read).toBe(edition);
      expect(repository.getEditionChoice()).toBeNull();
    },
  );

  // Cenário: valor corrompido ou edição que o app não preenche.
  // Objetivo: ignorar e remover, sem erro.
  it.each([ChecklistVersionType.UserCustom, 99, '1', true])(
    'should discard the invalid edition choice %p',
    (raw) => {
      // Arrange
      localStorage.setItem(`${PREF_EDITION_CHOICE_KEY}_anonymous`, JSON.stringify(raw));

      // Act
      const read = repository.getEditionChoice();

      // Assert
      expect(read).toBeNull();
      expect(localStorage.getItem(`${PREF_EDITION_CHOICE_KEY}_anonymous`)).toBeNull();
    },
  );

  // Cenário: estilo do resumo salvo e lido no escopo anônimo, depois limpo.
  // Objetivo: ida e volta dos dois estilos e `clearAll` remove a escolha.
  it.each(['modern', 'classic'] as const)(
    'should persist, read and clear the export layout %s',
    (layout) => {
      // Arrange
      expect(repository.getExportLayout()).toBeNull();

      // Act
      const saved = repository.saveExportLayout(layout);
      const read = repository.getExportLayout();
      const raw = localStorage.getItem(`${PREF_EXPORT_LAYOUT_KEY}_anonymous`);
      repository.clearAll();

      // Assert
      expect(saved).toBe(true);
      expect(read).toBe(layout);
      expect(raw).toBe(JSON.stringify(layout));
      expect(repository.getExportLayout()).toBeNull();
    },
  );

  // Cenário: valor desconhecido gravado na chave do estilo.
  // Objetivo: ignorar e remover, sem erro.
  it.each(['grid', 1, true])('should discard the invalid export layout %p', (raw) => {
    // Arrange
    localStorage.setItem(`${PREF_EXPORT_LAYOUT_KEY}_anonymous`, JSON.stringify(raw));

    // Act
    const read = repository.getExportLayout();

    // Assert
    expect(read).toBeNull();
    expect(localStorage.getItem(`${PREF_EXPORT_LAYOUT_KEY}_anonymous`)).toBeNull();
  });

  describe('identity scope', () => {
    let scope: StorageScopeService;

    const enter = (userId: number): void => scope.activate(userId);
    const leave = (): void => scope.deactivate({ forgetHint: true, keepPreferenceScope: false });

    beforeEach(() => {
      scope = TestBed.inject(StorageScopeService);
    });

    // Cenário: visitante e as contas 19 e 42 gravam no mesmo navegador.
    // Objetivo: cada escopo mantém o próprio valor; o visitante fica intacto depois de entrar e sair.
    it('should keep the visitor and each account apart', () => {
      // Arrange
      repository.saveTheme('light');
      enter(19);
      repository.saveTheme('sober');
      enter(42);
      repository.saveTheme('dark-red');

      // Act
      const themes: (string | null)[] = [repository.getTheme()];
      enter(19);
      themes.push(repository.getTheme());
      leave();
      themes.push(repository.getTheme());

      // Assert
      expect(themes).toEqual(['dark-red', 'sober', 'light']);
      expect(repository.preferenceScope()).toBeNull();
    });

    // Cenário: visitante e conta 19 escolhem estilos diferentes.
    // Objetivo: cada escopo mantém o próprio estilo.
    it('should keep the export layout per identity', () => {
      // Arrange
      repository.saveExportLayout('modern');
      enter(19);
      const fresh = repository.getExportLayout();
      repository.saveExportLayout('classic');

      // Act
      const account = repository.getExportLayout();
      leave();

      // Assert
      expect([fresh, account, repository.getExportLayout()]).toEqual([null, 'classic', 'modern']);
      expect(localStorage.getItem(`${PREF_EXPORT_LAYOUT_KEY}_user_19`)).toBe('"classic"');
    });

    // Cenário: a conta 19 limpa as preferências.
    // Objetivo: `clearAll` alcança só o escopo ativo.
    it('should clear only the active scope', () => {
      // Arrange
      repository.saveLanguage('es-ES');
      repository.saveExternalUxMode('popup');
      enter(19);
      repository.saveLanguage('en-US');
      repository.saveExternalUxMode('popup');

      // Act
      repository.clearAll();
      const account = [repository.getLanguage(), repository.getExternalUxMode()];
      leave();

      // Assert
      expect(account).toEqual([null, null]);
      expect([repository.getLanguage(), repository.getExternalUxMode()]).toEqual([
        'es-ES',
        'popup',
      ]);
    });

    // Cenário: preferências gravadas antes do sufixo, lidas duas vezes.
    // Objetivo: vão para o visitante uma única vez, sem perda.
    it('should move the legacy keys to the visitor once', () => {
      // Arrange
      localStorage.setItem(PREF_THEME_KEY, '"sober"');
      localStorage.setItem('kcm_external_ux_mode_v1', '"popup"');

      // Act
      const reads = [repository.getTheme(), repository.getTheme()];
      const mode = repository.getExternalUxMode();

      // Assert
      expect(reads).toEqual(['sober', 'sober']);
      expect(mode).toBe('popup');
      expect(localStorage.getItem(PREF_THEME_KEY)).toBeNull();
      expect(localStorage.getItem(`${PREF_THEME_KEY}_anonymous`)).toBe('"sober"');
      expect(localStorage.getItem('kcm_external_ux_mode_v1')).toBeNull();
    });

    // Cenário: valor desconhecido no modo do login externo.
    // Objetivo: ignorar, para o componente usar o padrão.
    it('should ignore an unknown external sign-in mode', () => {
      // Arrange
      localStorage.setItem('kcm_external_ux_mode_v1_anonymous', '"iframe"');

      // Act
      const mode = repository.getExternalUxMode();

      // Assert
      expect(mode).toBeNull();
    });

    // Cenário: chave livre usada pelos métodos genéricos, com uma conta ativa.
    // Objetivo: o nome é gravado sem sufixo.
    it('should not scope the generic preference methods', () => {
      // Arrange
      enter(19);

      // Act
      repository.savePreference('kcm_custom_view', true);

      // Assert
      expect(localStorage.getItem('kcm_custom_view')).toBe('true');
    });
  });

  // Cenário: recarga de quem está logado, com o id persistido.
  // Objetivo: ler direto a chave da conta, sem consultar a do visitante.
  it('should read the account key on boot without touching the visitor key', () => {
    // Arrange
    localStorage.setItem(SESSION_HINT_STORAGE_KEY, 'true');
    localStorage.setItem(STORAGE_SCOPE_HINT_KEY, '19');
    localStorage.setItem(`${PREF_THEME_KEY}_user_19`, '"sober"');
    localStorage.setItem(`${PREF_THEME_KEY}_anonymous`, '"light"');
    TestBed.resetTestingModule();
    const getItem = jest.spyOn(Storage.prototype, 'getItem');

    // Act
    const theme = TestBed.inject(UserPreferencesRepository).getTheme();

    // Assert
    expect(theme).toBe('sober');
    expect(getItem).not.toHaveBeenCalledWith(`${PREF_THEME_KEY}_anonymous`);
  });
});
