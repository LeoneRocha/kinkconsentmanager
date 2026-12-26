import { ISyncStorageAdapter, StorageOptions, StorageTarget } from './storage-adapter.model';
import {
  isEncryptedEnvelope,
  isExpiredTimestamp,
  isTtlEnvelope,
  wrapWithTtlIfNeeded,
} from './storage-envelope.util';

/**
 * Base compartilhada para adapters baseados na API Web Storage (`localStorage` e `sessionStorage`).
 * Concentra todo CRUD síncrono/assíncrono (TTL, leitura JSON estrita, fallback texto plano, cálculo de tamanho,
 * limpeza de expirados e filtro por prefixo) com isolamento `try/catch`.
 */
export abstract class WebStorageAdapterBase implements ISyncStorageAdapter {
  abstract readonly target: StorageTarget;

  protected abstract resolveNativeStorage(): Storage | null;

  isAvailable(): boolean {
    const storage = this.resolveNativeStorage();
    if (!storage) {
      return false;
    }

    try {
      // Leitura simples de `length` confirma que a propriedade não lança `SecurityError`.
      return storage.length >= 0;
    } catch {
      return false;
    }
  }

  /** Texto gravado na chave, sem interpretar o envelope. */
  getRawSync(key: string): string | null {
    try {
      return this.resolveNativeStorage()?.getItem(key) ?? null;
    } catch {
      return null;
    }
  }

  /** Grava um texto já serializado por `getRawSync`, sem novo envelope. */
  setRawSync(key: string, raw: string): boolean {
    const storage = this.resolveNativeStorage();
    if (!storage || !key) {
      return false;
    }

    try {
      storage.setItem(key, raw);
      return true;
    } catch {
      return false;
    }
  }

  getSync<T>(key: string): T | null {
    return this.readEntrySync<T>(key, true);
  }

  getJsonSync<T>(key: string): T | null {
    return this.readEntrySync<T>(key, false);
  }

  setSync<T>(key: string, value: T, options?: StorageOptions): boolean {
    const storage = this.resolveNativeStorage();
    if (!storage || !key) {
      return false;
    }

    try {
      const payload = wrapWithTtlIfNeeded(value, options);
      const serialized = JSON.stringify(payload);
      if (typeof serialized !== 'string') {
        return false;
      }

      storage.setItem(key, serialized);
      return true;
    } catch {
      return false;
    }
  }

  hasSync(key: string): boolean {
    return this.getSync(key) !== null;
  }

  removeSync(key: string): boolean {
    const storage = this.resolveNativeStorage();
    if (!storage || !key) {
      return false;
    }

    try {
      storage.removeItem(key);
      return true;
    } catch {
      return false;
    }
  }

  clearSync(prefix?: string): boolean {
    const storage = this.resolveNativeStorage();
    if (!storage) {
      return false;
    }

    try {
      if (!prefix) {
        storage.clear();
        return true;
      }

      for (const key of this.keysSync(prefix)) {
        storage.removeItem(key);
      }
      return true;
    } catch {
      return false;
    }
  }

  keysSync(prefix?: string): string[] {
    const storage = this.resolveNativeStorage();
    if (!storage) {
      return [];
    }

    try {
      const keys: string[] = [];
      for (let i = 0; i < storage.length; i += 1) {
        const key = storage.key(i);
        if (key !== null && (!prefix || key.startsWith(prefix))) {
          keys.push(key);
        }
      }
      return keys;
    } catch {
      return [];
    }
  }

  getSizeBytesSync(): number {
    const storage = this.resolveNativeStorage();
    if (!storage) {
      return 0;
    }

    try {
      let bytes = 0;
      for (let i = 0; i < storage.length; i += 1) {
        const key = storage.key(i);
        if (key !== null) {
          const val = storage.getItem(key) ?? '';
          bytes += (key.length + val.length) * 2;
        }
      }
      return bytes;
    } catch {
      return 0;
    }
  }

  cleanupExpiredSync(): number {
    const storage = this.resolveNativeStorage();
    if (!storage) {
      return 0;
    }

    let removed = 0;
    for (const key of this.keysSync()) {
      try {
        const raw = storage.getItem(key);
        if (!raw) {
          continue;
        }
        const parsed: unknown = JSON.parse(raw);
        if (
          (isTtlEnvelope(parsed) || isEncryptedEnvelope(parsed)) &&
          isExpiredTimestamp(parsed.expiresAt)
        ) {
          storage.removeItem(key);
          removed += 1;
        }
      } catch {
        // Entradas não-JSON não carregam envelope de expiração.
      }
    }

    return removed;
  }

  getAsync<T>(key: string): Promise<T | null> {
    return Promise.resolve(this.getSync<T>(key));
  }

  setAsync<T>(key: string, value: T, options?: StorageOptions): Promise<void> {
    this.setSync(key, value, options);
    return Promise.resolve();
  }

  hasAsync(key: string): Promise<boolean> {
    return Promise.resolve(this.hasSync(key));
  }

  removeAsync(key: string): Promise<void> {
    this.removeSync(key);
    return Promise.resolve();
  }

  clearAsync(prefix?: string): Promise<void> {
    this.clearSync(prefix);
    return Promise.resolve();
  }

  keysAsync(prefix?: string): Promise<string[]> {
    return Promise.resolve(this.keysSync(prefix));
  }

  getSizeBytesAsync(): Promise<number> {
    return Promise.resolve(this.getSizeBytesSync());
  }

  cleanupExpiredAsync(): Promise<number> {
    return Promise.resolve(this.cleanupExpiredSync());
  }

  private readEntrySync<T>(key: string, fallbackToRaw: boolean): T | null {
    const storage = this.resolveNativeStorage();
    if (!storage || !key) {
      return null;
    }

    try {
      const raw = storage.getItem(key);
      if (raw === null) {
        return null;
      }

      try {
        const parsed: unknown = JSON.parse(raw);
        if (isTtlEnvelope(parsed)) {
          if (isExpiredTimestamp(parsed.expiresAt)) {
            storage.removeItem(key);
            return null;
          }
          return parsed.value as T;
        }
        return parsed as T;
      } catch {
        // Fallback para strings legadas em texto plano quando `fallbackToRaw` é permitido.
        return fallbackToRaw ? (raw as unknown as T) : null;
      }
    } catch {
      return null;
    }
  }
}
