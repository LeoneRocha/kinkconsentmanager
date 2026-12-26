import { TestBed } from '@angular/core/testing';
import { SESSION_HINT_STORAGE_KEY, STORAGE_SCOPE_HINT_KEY } from './storage-keys.constants';
import { StorageScopeService } from './storage-scope.service';

describe('StorageScopeService', () => {
  const create = (): StorageScopeService => TestBed.inject(StorageScopeService);

  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  // Cenário: boot com dica de sessão e id persistido válido.
  // Objetivo: só as preferências usam a conta; dados sensíveis esperam a confirmação.
  it('should use the persisted id only for preferences before confirmation', () => {
    // Arrange
    localStorage.setItem(SESSION_HINT_STORAGE_KEY, 'true');
    localStorage.setItem(STORAGE_SCOPE_HINT_KEY, '19');

    // Act
    const scope = create();

    // Assert
    expect(scope.preferenceUserId()).toBe(19);
    expect(scope.userId()).toBeNull();
    expect(scope.lastUserId).toBeNull();
  });

  // Cenário: id persistido adulterado.
  // Objetivo: o valor é ignorado e removido.
  it.each(['0', '-3', '2.5', '"19"', 'user@example.test', '{}'])(
    'should discard the invalid persisted id %s',
    (stored) => {
      // Arrange
      localStorage.setItem(SESSION_HINT_STORAGE_KEY, 'true');
      localStorage.setItem(STORAGE_SCOPE_HINT_KEY, stored);

      // Act
      const scope = create();

      // Assert
      expect(scope.preferenceUserId()).toBeNull();
      expect(localStorage.getItem(STORAGE_SCOPE_HINT_KEY)).toBeNull();
    },
  );

  // Cenário: id persistido sem a dica de sessão.
  // Objetivo: o visitante não herda a conta.
  it('should ignore the persisted id without the session hint', () => {
    // Arrange
    localStorage.setItem(STORAGE_SCOPE_HINT_KEY, '19');

    // Act
    const scope = create();

    // Assert
    expect(scope.preferenceUserId()).toBeNull();
  });

  // Cenário: ativação e encerramento da conta.
  // Objetivo: avisar só em mudança real, persistir o id e lembrar a última conta.
  it('should notify only real preference changes and keep the last account', () => {
    // Arrange
    const scope = create();
    const seen: (number | null)[] = [];
    scope.onPreferenceScopeChange(() => seen.push(scope.preferenceUserId()));

    // Act
    scope.activate(19);
    scope.activate(19);
    const persisted = localStorage.getItem(STORAGE_SCOPE_HINT_KEY);
    scope.deactivate({ forgetHint: true, keepPreferenceScope: false });
    scope.deactivate({ forgetHint: true, keepPreferenceScope: false });

    // Assert
    expect(persisted).toBe('19');
    expect(seen).toEqual([19, null]);
    expect(scope.userId()).toBeNull();
    expect(scope.lastUserId).toBe(19);
    expect(localStorage.getItem(STORAGE_SCOPE_HINT_KEY)).toBeNull();
  });

  // Cenário: ativação com id inválido.
  // Objetivo: nada muda nem é persistido.
  it.each([0, -1, 1.5])('should not activate the invalid id %s', (userId) => {
    // Arrange
    const scope = create();

    // Act
    scope.activate(userId);

    // Assert
    expect(scope.userId()).toBeNull();
    expect(localStorage.getItem(STORAGE_SCOPE_HINT_KEY)).toBeNull();
  });
});
