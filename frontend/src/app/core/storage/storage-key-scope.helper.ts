export const ANONYMOUS_STORAGE_SUFFIX = '_anonymous';
export const USER_STORAGE_SUFFIX_PREFIX = '_user_';

/** Prefixo das chaves de dados do app, as únicas que podem pertencer a uma conta. */
const APP_STORAGE_KEY_PREFIX = 'kcm_';

/** `true` para um id de conta utilizável no nome de uma chave (inteiro positivo). */
export function isStorageUserId(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

/** Nome efetivo da chave: `<baseKey>_user_<id>` para uma conta; `<baseKey>_anonymous` nos demais casos. */
export function resolveScopedStorageKey(baseKey: string, userId: number | null): string {
  return isStorageUserId(userId)
    ? `${baseKey}${USER_STORAGE_SUFFIX_PREFIX}${userId}`
    : `${baseKey}${ANONYMOUS_STORAGE_SUFFIX}`;
}

/** `true` quando a chave é do app e termina exatamente no sufixo da conta (`_user_1` não casa com `_user_11`). */
export function isKeyOwnedBy(key: string, userId: number): boolean {
  return (
    isStorageUserId(userId) &&
    key.startsWith(APP_STORAGE_KEY_PREFIX) &&
    key.endsWith(`${USER_STORAGE_SUFFIX_PREFIX}${userId}`)
  );
}
