import { inject, Injectable } from '@angular/core';
import { StorageService } from '../services/storage.service';
import { isKeyOwnedBy, isStorageUserId, resolveScopedStorageKey } from './storage-key-scope.helper';
import {
  CHECKLIST_AUTOSAVE_ENABLED_KEY,
  CHECKLIST_ONLINE_AUTOSAVE_ENABLED_KEY,
  LEGACY_PREF_ACCESSIBILITY_KEY,
  PREF_ACCESSIBILITY_KEY,
  PREF_CHECKLIST_CHROME_KEY,
  PREF_LANGUAGE_KEY,
  PREF_THEME_KEY,
  USER_PROFILE_ENCRYPTED_CACHE_KEY,
} from './storage-keys.constants';
import { StorageScopeService } from './storage-scope.service';

/** Preferências que uma conta nova no navegador herda do visitante. */
const SEEDABLE_BASE_KEYS: readonly string[] = [
  PREF_THEME_KEY,
  PREF_LANGUAGE_KEY,
  PREF_ACCESSIBILITY_KEY,
  PREF_CHECKLIST_CHROME_KEY,
  CHECKLIST_AUTOSAVE_ENABLED_KEY,
  CHECKLIST_ONLINE_AUTOSAVE_ENABLED_KEY,
];

/** Preferências renomeadas: chave atual → nome anterior. */
const RENAMED_BASE_KEYS: Readonly<Record<string, string>> = {
  [PREF_ACCESSIBILITY_KEY]: LEGACY_PREF_ACCESSIBILITY_KEY,
};

/**
 * Manutenção das chaves com escopo: migração das chaves sem sufixo, semeadura de uma conta nova e apagamento dos
 * dados de uma conta excluída. Os valores são copiados crus, o que preserva o envelope e a expiração.
 */
@Injectable({ providedIn: 'root' })
export class ScopedStorageMaintenanceService {
  private readonly storage = inject(StorageService);
  private readonly scope = inject(StorageScopeService);

  /**
   * Move a chave sem sufixo (ou com nome antigo) para a do visitante e a de nome antigo da conta `userId` para a nova
   * da mesma conta; a chave de destino existente prevalece. Com `userId` nulo, só o visitante. Pode ser repetida.
   */
  migrateLegacyKey(baseKey: string, userId: number | null): void {
    const visitorSources = [baseKey];
    const oldName = RENAMED_BASE_KEYS[baseKey];
    if (oldName !== undefined) {
      visitorSources.unshift(resolveScopedStorageKey(oldName, null), oldName);
      if (isStorageUserId(userId)) {
        this.moveRaw(
          resolveScopedStorageKey(oldName, userId),
          resolveScopedStorageKey(baseKey, userId),
        );
      }
    }

    // Para na primeira falha de escrita, para uma fonte de menor precedência não ocupar o destino.
    const target = resolveScopedStorageKey(baseKey, null);
    visitorSources.every((source) => this.moveRaw(source, target));
  }

  /** Copia as preferências do visitante para uma conta que ainda não tem nenhuma. */
  seedUserScope(userId: number): void {
    if (!isStorageUserId(userId)) {
      return;
    }

    // No primeiro login após a atualização, uma preferência ainda não lida continua sem sufixo.
    for (const baseKey of SEEDABLE_BASE_KEYS) {
      this.migrateLegacyKey(baseKey, userId);
    }

    const hasOwnPreference = SEEDABLE_BASE_KEYS.some(
      (baseKey) => this.storage.getLocalRaw(resolveScopedStorageKey(baseKey, userId)) !== null,
    );
    if (hasOwnPreference) {
      return;
    }

    for (const baseKey of SEEDABLE_BASE_KEYS) {
      const anonymous = this.storage.getLocalRaw(resolveScopedStorageKey(baseKey, null));
      if (anonymous !== null) {
        this.storage.setLocalRaw(resolveScopedStorageKey(baseKey, userId), anonymous);
      }
    }
  }

  /** Apaga todas as chaves da conta (`localStorage` e `sessionStorage`) e o id persistido dela. */
  purgeUserScope(userId: number): void {
    if (!isStorageUserId(userId)) {
      return;
    }

    this.scope.markPurged(userId);
    for (const key of this.storage.getLocalStorageKeys()) {
      if (isKeyOwnedBy(key, userId)) {
        this.storage.removeLocal(key);
      }
    }
    for (const key of this.storage.getSessionStorageKeys()) {
      if (isKeyOwnedBy(key, userId)) {
        this.storage.removeSession(key);
      }
    }
  }

  /** Apaga o cache do perfil de uma conta cuja sessão o servidor recusou. */
  removeProfileCache(userId: number): void {
    this.storage.removeLocal(resolveScopedStorageKey(USER_PROFILE_ENCRYPTED_CACHE_KEY, userId));
  }

  /** Move o valor cru, sem sobrescrever o destino; `false` quando a escrita falha e a origem fica. */
  private moveRaw(source: string, target: string): boolean {
    const value = this.storage.getLocalRaw(source);
    if (value === null) {
      return true;
    }
    if (this.storage.getLocalRaw(target) === null && !this.storage.setLocalRaw(target, value)) {
      return false;
    }
    this.storage.removeLocal(source);
    return true;
  }
}
