import { isKeyOwnedBy, resolveScopedStorageKey } from './storage-key-scope.helper';

describe('storage key scope helper', () => {
  // Cenário: conta autenticada com id inteiro positivo.
  // Objetivo: a chave recebe o sufixo da conta.
  it('should suffix the key with the account id', () => {
    // Arrange
    const baseKey = 'kcm_theme_v1';

    // Act
    const key = resolveScopedStorageKey(baseKey, 19);

    // Assert
    expect(key).toBe('kcm_theme_v1_user_19');
  });

  // Cenário: visitante ou id inutilizável (nulo, zero, negativo, decimal ou não finito).
  // Objetivo: a chave cai no escopo anônimo.
  it.each([null, 0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    'should use the anonymous suffix when the id is %s',
    (userId) => {
      // Arrange
      const baseKey = 'kcm_theme_v1';

      // Act
      const key = resolveScopedStorageKey(baseKey, userId);

      // Assert
      expect(key).toBe('kcm_theme_v1_anonymous');
    },
  );

  // Cenário: chaves de outras contas, do visitante e de infraestrutura.
  // Objetivo: só o sufixo exato de uma chave do app pertence à conta.
  it.each([
    ['kcm_theme_v1_user_1', true],
    ['kcm_theme_v1_user_11', false],
    ['kcm_theme_v1_anonymous', false],
    ['kcm_theme_v1', false],
    ['kcm_session_hint_v1', false],
    ['other_theme_user_1', false],
  ])('should tell whether %s belongs to account 1', (key, expected) => {
    // Arrange
    const userId = 1;

    // Act
    const owned = isKeyOwnedBy(key, userId);

    // Assert
    expect(owned).toBe(expected);
  });

  // Cenário: id inválido usado para apagar dados.
  // Objetivo: nenhuma chave é considerada da conta.
  it('should own nothing when the id is invalid', () => {
    // Arrange
    const key = 'kcm_theme_v1_user_0';

    // Act
    const owned = isKeyOwnedBy(key, 0);

    // Assert
    expect(owned).toBe(false);
  });
});
