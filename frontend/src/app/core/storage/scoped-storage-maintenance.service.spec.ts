import { TestBed } from '@angular/core/testing';
import { ScopedStorageMaintenanceService } from './scoped-storage-maintenance.service';
import {
  CHECKLIST_AUTOSAVE_ENABLED_KEY,
  LEGACY_PREF_ACCESSIBILITY_KEY,
  PREF_ACCESSIBILITY_KEY,
  PREF_CHECKLIST_CHROME_KEY,
  PREF_EXTERNAL_UX_MODE_KEY,
  PREF_LANGUAGE_KEY,
  PREF_THEME_KEY,
  SESSION_HINT_STORAGE_KEY,
  STORAGE_SCOPE_HINT_KEY,
} from './storage-keys.constants';
import { StorageScopeService } from './storage-scope.service';
import { USER_PREFERENCES_REPOSITORY_TOKEN } from '../repositories/user-preferences.repository';

describe('ScopedStorageMaintenanceService', () => {
  let service: ScopedStorageMaintenanceService;
  let scope: StorageScopeService;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    service = TestBed.inject(ScopedStorageMaintenanceService);
    scope = TestBed.inject(StorageScopeService);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    localStorage.clear();
    sessionStorage.clear();
  });

  // Cenário: chave sem sufixo com envelope de expiração, migrada duas vezes.
  // Objetivo: o texto é movido sem alteração e a repetição não muda nada.
  it('should move a legacy key to the anonymous scope keeping the raw value', () => {
    // Arrange
    const raw = JSON.stringify({ __kcmStorageEnvelope: true, value: 'dark', expiresAt: 4e12 });
    localStorage.setItem(PREF_THEME_KEY, raw);

    // Act
    service.migrateLegacyKey(PREF_THEME_KEY, null);
    service.migrateLegacyKey(PREF_THEME_KEY, null);

    // Assert
    expect(localStorage.getItem(`${PREF_THEME_KEY}_anonymous`)).toBe(raw);
    expect(localStorage.getItem(PREF_THEME_KEY)).toBeNull();
  });

  // Cenário: já existe valor no escopo anônimo.
  // Objetivo: o escopado prevalece e o legado é removido.
  it('should keep the scoped value over the legacy one', () => {
    // Arrange
    localStorage.setItem(PREF_THEME_KEY, '"dark"');
    localStorage.setItem(`${PREF_THEME_KEY}_anonymous`, '"light"');

    // Act
    service.migrateLegacyKey(PREF_THEME_KEY, null);

    // Assert
    expect(localStorage.getItem(`${PREF_THEME_KEY}_anonymous`)).toBe('"light"');
    expect(localStorage.getItem(PREF_THEME_KEY)).toBeNull();
  });

  // Cenário: armazenamento sem espaço durante a migração.
  // Objetivo: o dado legado não se perde.
  it('should keep the legacy key when the write fails', () => {
    // Arrange
    localStorage.setItem(PREF_THEME_KEY, '"dark"');
    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });

    // Act
    service.migrateLegacyKey(PREF_THEME_KEY, null);

    // Assert
    expect(localStorage.getItem(PREF_THEME_KEY)).toBe('"dark"');
  });

  // Cenário: primeira entrada da conta no navegador e uma segunda depois de o visitante mudar preferências.
  // Objetivo: semear só quando a conta não tem nenhuma preferência, e só preferências.
  it('should seed a new account from the anonymous preferences only once', () => {
    // Arrange
    localStorage.setItem(`${PREF_THEME_KEY}_anonymous`, '"dark"');
    localStorage.setItem('kcm_checklist_state_v1_anonymous', '{}');
    localStorage.setItem('kcm_checklist_edition_choice_v1_anonymous', '0');

    // Act
    service.seedUserScope(19);
    localStorage.setItem(`${PREF_LANGUAGE_KEY}_anonymous`, '"es-ES"');
    service.seedUserScope(19);

    // Assert
    expect(localStorage.getItem(`${PREF_THEME_KEY}_user_19`)).toBe('"dark"');
    expect(localStorage.getItem(`${PREF_LANGUAGE_KEY}_user_19`)).toBeNull();
    expect(localStorage.getItem('kcm_checklist_state_v1_user_19')).toBeNull();
    expect(localStorage.getItem('kcm_checklist_edition_choice_v1_user_19')).toBeNull();
  });

  // Cenário: exclusão da conta 1 num navegador com outras contas, visitante e chaves de infraestrutura.
  // Objetivo: apagar só as chaves da conta, em local e session.
  it('should purge only the keys of the deleted account', () => {
    // Arrange
    const kept = [
      `${PREF_THEME_KEY}_user_11`,
      `${PREF_THEME_KEY}_anonymous`,
      SESSION_HINT_STORAGE_KEY,
      'kcm:loading-tagline-bag',
    ];
    for (const key of [
      ...kept,
      `${PREF_THEME_KEY}_user_1`,
      'kcm_export_layout_v1_user_1',
      'kcm_user_profile_cache_v1_user_1',
    ]) {
      localStorage.setItem(key, '1');
    }
    localStorage.setItem(STORAGE_SCOPE_HINT_KEY, '1');
    sessionStorage.setItem('kcm_temp_user_1', '1');
    sessionStorage.setItem('kcm_temp_user_11', '1');

    // Act
    service.purgeUserScope(1);

    // Assert
    expect(Object.keys(localStorage).sort()).toEqual([...kept].sort());
    expect(Object.keys(sessionStorage)).toEqual(['kcm_temp_user_11']);
    expect(scope.isPurged(1)).toBe(true);
    expect(scope.isPurged(11)).toBe(false);
  });

  // Cenário: o id persistido é de outra conta.
  // Objetivo: a exclusão não o remove.
  it('should keep the persisted id of another account', () => {
    // Arrange
    localStorage.setItem(STORAGE_SCOPE_HINT_KEY, '11');

    // Act
    service.purgeUserScope(1);

    // Assert
    expect(localStorage.getItem(STORAGE_SCOPE_HINT_KEY)).toBe('11');
  });

  // Cenário: o mesmo id volta a entrar depois da exclusão.
  // Objetivo: a marca de apagado é limpa.
  it('should clear the purged mark when the account is activated again', () => {
    // Arrange
    service.purgeUserScope(19);

    // Act
    scope.activate(19);

    // Assert
    expect(scope.isPurged(19)).toBe(false);
  });

  // Cenário: primeiro login após a atualização, com preferência ainda sem sufixo e flag de autosave antiga.
  // Objetivo: a preferência e a flag legadas são migradas e herdadas.
  it('should migrate legacy preferences and autosave flags before seeding', () => {
    // Arrange
    localStorage.setItem(PREF_CHECKLIST_CHROME_KEY, '{"legendExpanded":false}');
    localStorage.setItem(CHECKLIST_AUTOSAVE_ENABLED_KEY, 'false');

    // Act
    service.seedUserScope(19);

    // Assert
    expect(localStorage.getItem(`${PREF_CHECKLIST_CHROME_KEY}_user_19`)).toBe(
      '{"legendExpanded":false}',
    );
    expect(localStorage.getItem(PREF_CHECKLIST_CHROME_KEY)).toBeNull();
    expect(localStorage.getItem(`${CHECKLIST_AUTOSAVE_ENABLED_KEY}_user_19`)).toBe('false');
    expect(localStorage.getItem(`${CHECKLIST_AUTOSAVE_ENABLED_KEY}_anonymous`)).toBe('false');
    expect(localStorage.getItem(CHECKLIST_AUTOSAVE_ENABLED_KEY)).toBeNull();
  });

  // Cenário: modo do login externo escolhido pelo visitante.
  // Objetivo: não é herdado pela conta.
  it('should not seed the external sign-in mode', () => {
    // Arrange
    localStorage.setItem(`${PREF_EXTERNAL_UX_MODE_KEY}_anonymous`, '"popup"');

    // Act
    service.seedUserScope(19);

    // Assert
    expect(localStorage.getItem(`${PREF_EXTERNAL_UX_MODE_KEY}_user_19`)).toBeNull();
  });

  // Cenário: chaves legadas kcm_a11y_v1_anonymous e kcm_a11y_v1 presentes no navegador.
  // Objetivo: migrar para kcm_accessibility_v1_anonymous priorizando o valor já escopado e remover as legadas.
  it('should migrate legacy kcm_a11y_v1_anonymous and kcm_a11y_v1 to kcm_accessibility_v1_anonymous', () => {
    // Arrange
    localStorage.setItem(`${LEGACY_PREF_ACCESSIBILITY_KEY}_anonymous`, '{"fontScale":"large"}');
    localStorage.setItem(LEGACY_PREF_ACCESSIBILITY_KEY, '{"fontScale":"small"}');

    // Act
    service.migrateLegacyKey(PREF_ACCESSIBILITY_KEY, null);

    // Assert
    expect(localStorage.getItem(`${PREF_ACCESSIBILITY_KEY}_anonymous`)).toBe(
      '{"fontScale":"large"}',
    );
    expect(localStorage.getItem(`${LEGACY_PREF_ACCESSIBILITY_KEY}_anonymous`)).toBeNull();
    expect(localStorage.getItem(LEGACY_PREF_ACCESSIBILITY_KEY)).toBeNull();
  });

  // Cenário: conta que usou a versão publicada tem kcm_a11y_v1_user_<id> e entra de novo, com outras preferências.
  // Objetivo: a acessibilidade dela passa para o nome novo, sem herdar a do visitante nem tocar outra conta.
  it('should rename the old accessibility key of the signing-in account before seeding', () => {
    // Arrange
    localStorage.setItem(`${PREF_THEME_KEY}_user_19`, '"dark"');
    localStorage.setItem(`${LEGACY_PREF_ACCESSIBILITY_KEY}_user_19`, '{"fontScale":"large"}');
    localStorage.setItem(`${LEGACY_PREF_ACCESSIBILITY_KEY}_user_1`, '{"fontScale":"small"}');
    localStorage.setItem(`${PREF_ACCESSIBILITY_KEY}_anonymous`, '{"fontScale":"medium"}');

    // Act
    service.seedUserScope(19);

    // Assert
    expect(localStorage.getItem(`${PREF_ACCESSIBILITY_KEY}_user_19`)).toBe('{"fontScale":"large"}');
    expect(localStorage.getItem(`${LEGACY_PREF_ACCESSIBILITY_KEY}_user_19`)).toBeNull();
    expect(localStorage.getItem(`${LEGACY_PREF_ACCESSIBILITY_KEY}_user_1`)).toBe(
      '{"fontScale":"small"}',
    );
    expect(localStorage.getItem(`${PREF_ACCESSIBILITY_KEY}_user_1`)).toBeNull();
    expect(localStorage.getItem(`${PREF_ACCESSIBILITY_KEY}_anonymous`)).toBe(
      '{"fontScale":"medium"}',
    );
  });

  // Cenário: boot com o hint da conta, antes de qualquer login, com a chave no nome antigo.
  // Objetivo: a leitura da preferência já encontra o valor da conta e não o leva ao visitante.
  it('should read the old accessibility key of the hinted account at boot', () => {
    // Arrange
    localStorage.setItem(SESSION_HINT_STORAGE_KEY, 'true');
    localStorage.setItem(STORAGE_SCOPE_HINT_KEY, '19');
    localStorage.setItem(`${LEGACY_PREF_ACCESSIBILITY_KEY}_user_19`, '{"fontScale":"large"}');
    TestBed.resetTestingModule();

    // Act
    const preferences = TestBed.inject(USER_PREFERENCES_REPOSITORY_TOKEN).getAccessibility();

    // Assert
    expect(preferences?.fontScale).toBe('large');
    expect(localStorage.getItem(`${LEGACY_PREF_ACCESSIBILITY_KEY}_user_19`)).toBeNull();
    expect(localStorage.getItem(`${PREF_ACCESSIBILITY_KEY}_anonymous`)).toBeNull();
  });

  // Cenário: a conta já tem a chave nova e ainda guarda a antiga.
  // Objetivo: a nova prevalece e a antiga é removida.
  it('should keep the new accessibility value of the account over the old one', () => {
    // Arrange
    localStorage.setItem(`${PREF_ACCESSIBILITY_KEY}_user_19`, '{"fontScale":"small"}');
    localStorage.setItem(`${LEGACY_PREF_ACCESSIBILITY_KEY}_user_19`, '{"fontScale":"large"}');

    // Act
    service.seedUserScope(19);

    // Assert
    expect(localStorage.getItem(`${PREF_ACCESSIBILITY_KEY}_user_19`)).toBe('{"fontScale":"small"}');
    expect(localStorage.getItem(`${LEGACY_PREF_ACCESSIBILITY_KEY}_user_19`)).toBeNull();
  });

  // Cenário: armazenamento sem espaço ao renomear a chave da conta.
  // Objetivo: a chave antiga fica no navegador.
  it('should keep the old account key when the write fails', () => {
    // Arrange
    localStorage.setItem(`${LEGACY_PREF_ACCESSIBILITY_KEY}_user_19`, '{"fontScale":"large"}');
    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });

    // Act
    service.seedUserScope(19);

    // Assert
    expect(localStorage.getItem(`${LEGACY_PREF_ACCESSIBILITY_KEY}_user_19`)).toBe(
      '{"fontScale":"large"}',
    );
  });
});
