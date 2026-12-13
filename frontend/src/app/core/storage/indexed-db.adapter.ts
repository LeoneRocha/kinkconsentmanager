import { inject, Injectable, InjectionToken, OnDestroy } from '@angular/core';
import { IAsyncStorageAdapter, StorageOptions, StorageTarget } from './storage-adapter.model';
import {
  estimateEntrySizeBytes,
  isEncryptedEnvelope,
  isExpiredTimestamp,
  isTtlEnvelope,
  wrapWithTtlIfNeeded,
} from './storage-envelope.util';

export interface IndexedDbStorageConfig {
  readonly dbName: string;
  readonly dbVersion: number;
  readonly storeName: string;
}

export const DEFAULT_INDEXED_DB_STORAGE_CONFIG: IndexedDbStorageConfig = {
  dbName: 'kcm_storage_db',
  dbVersion: 1,
  storeName: 'keyval',
};

export const INDEXED_DB_STORAGE_CONFIG = new InjectionToken<IndexedDbStorageConfig>(
  'INDEXED_DB_STORAGE_CONFIG',
  {
    providedIn: 'root',
    factory: () => DEFAULT_INDEXED_DB_STORAGE_CONFIG,
  },
);

/**
 * Adapter assíncrono completo sobre `window.indexedDB` com reutilização segura da conexão `IDBDatabase`,
 * TTL, cálculo de tamanho, limpeza de expirados e uso direto do algoritmo nativo de **Structured Clone**
 * (sem `JSON.stringify`), preservando objetos nativos como `CryptoKey` (`extractable: false`).
 */
@Injectable({ providedIn: 'root' })
export class IndexedDbAdapter implements IAsyncStorageAdapter, OnDestroy {
  readonly target: StorageTarget = 'indexeddb';

  private readonly config = inject(INDEXED_DB_STORAGE_CONFIG);
  private dbPromise: Promise<IDBDatabase> | null = null;

  isAvailable(): boolean {
    return this.resolveIndexedDb() !== null;
  }

  async getAsync<T>(key: string): Promise<T | null> {
    if (!key) {
      return null;
    }

    const db = await this.getDatabase();
    if (!db) {
      return null;
    }

    try {
      const value = await this.runTransaction<unknown>(db, 'readonly', (store) => store.get(key));
      if (value === undefined || value === null) {
        return null;
      }

      if (isTtlEnvelope(value)) {
        if (isExpiredTimestamp(value.expiresAt)) {
          await this.removeAsync(key);
          return null;
        }
        return value.value as T;
      }

      return value as T;
    } catch {
      return null;
    }
  }

  async setAsync<T>(key: string, value: T, options?: StorageOptions): Promise<void> {
    if (!key) {
      return;
    }

    const db = await this.getDatabase();
    if (!db) {
      return;
    }

    try {
      const payload = wrapWithTtlIfNeeded(value, options);
      await this.runTransaction<IDBValidKey>(db, 'readwrite', (store) => store.put(payload, key));
    } catch {
      // Degradação resiliente em modo privado restrito ou estouro de cota.
    }
  }

  async hasAsync(key: string): Promise<boolean> {
    return (await this.getAsync(key)) !== null;
  }

  async removeAsync(key: string): Promise<void> {
    if (!key) {
      return;
    }

    const db = await this.getDatabase();
    if (!db) {
      return;
    }

    try {
      await this.runTransaction<undefined>(db, 'readwrite', (store) => store.delete(key));
    } catch {
      // Ignora falhas de acesso em contextos restritos.
    }
  }

  async clearAsync(prefix?: string): Promise<void> {
    const db = await this.getDatabase();
    if (!db) {
      return;
    }

    try {
      if (!prefix) {
        await this.runTransaction<undefined>(db, 'readwrite', (store) => store.clear());
        return;
      }

      const matchingKeys = await this.keysAsync(prefix);
      if (matchingKeys.length === 0) {
        return;
      }

      await this.deleteKeysInBatch(db, matchingKeys);
    } catch {
      // Ignora falhas de acesso em contextos restritos.
    }
  }

  async keysAsync(prefix?: string): Promise<string[]> {
    const db = await this.getDatabase();
    if (!db) {
      return [];
    }

    try {
      const rawKeys = await this.runTransaction<IDBValidKey[]>(db, 'readonly', (store) =>
        store.getAllKeys(),
      );
      return rawKeys
        .filter((k): k is string => typeof k === 'string')
        .filter((k) => !prefix || k.startsWith(prefix));
    } catch {
      return [];
    }
  }

  async getSizeBytesAsync(): Promise<number> {
    const db = await this.getDatabase();
    if (!db) {
      return 0;
    }

    try {
      const keys = await this.keysAsync();
      const values = await Promise.all(
        keys.map((key) => this.runTransaction<unknown>(db, 'readonly', (store) => store.get(key))),
      );
      return keys.reduce(
        (total, key, index) => total + estimateEntrySizeBytes(key, values[index]),
        0,
      );
    } catch {
      return 0;
    }
  }

  async cleanupExpiredAsync(): Promise<number> {
    const db = await this.getDatabase();
    if (!db) {
      return 0;
    }

    try {
      const keys = await this.keysAsync();
      const entries = await Promise.all(
        keys.map(async (key) => ({
          key,
          entry: await this.runTransaction<unknown>(db, 'readonly', (store) => store.get(key)),
        })),
      );
      const expiredKeys = entries
        .filter(
          ({ entry }) =>
            (isTtlEnvelope(entry) || isEncryptedEnvelope(entry)) &&
            isExpiredTimestamp(entry.expiresAt),
        )
        .map(({ key }) => key);

      if (expiredKeys.length > 0) {
        await this.deleteKeysInBatch(db, expiredKeys);
      }

      return expiredKeys.length;
    } catch {
      return 0;
    }
  }

  async closeConnection(): Promise<void> {
    const pending = this.dbPromise;
    this.dbPromise = null;
    if (!pending) {
      return;
    }

    try {
      const db = await pending;
      db.close();
    } catch {
      // Conexão já falhou ao abrir.
    }
  }

  ngOnDestroy(): void {
    void this.closeConnection();
  }

  private resolveIndexedDb(): IDBFactory | null {
    try {
      if (typeof globalThis !== 'undefined' && 'indexedDB' in globalThis) {
        return globalThis.indexedDB ?? null;
      }
      return null;
    } catch {
      return null;
    }
  }

  private async getDatabase(): Promise<IDBDatabase | null> {
    const idb = this.resolveIndexedDb();
    if (!idb) {
      return null;
    }

    this.dbPromise ??= this.openDatabase(idb).catch((err: unknown) => {
      this.dbPromise = null;
      throw err;
    });

    try {
      return await this.dbPromise;
    } catch {
      this.dbPromise = null;
      return null;
    }
  }

  private openDatabase(idb: IDBFactory): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      let request: IDBOpenDBRequest;
      try {
        request = idb.open(this.config.dbName, this.config.dbVersion);
      } catch (err) {
        reject(err instanceof Error ? err : new Error('Failed to initiate IndexedDB open.'));
        return;
      }

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(this.config.storeName)) {
          db.createObjectStore(this.config.storeName);
        }
      };

      request.onsuccess = () => {
        const db = request.result;
        db.onclose = () => {
          this.dbPromise = null;
        };
        db.onversionchange = () => {
          db.close();
          this.dbPromise = null;
        };
        resolve(db);
      };

      request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB.'));
      request.onblocked = () => reject(new Error('IndexedDB open request was blocked.'));
    });
  }

  private deleteKeysInBatch(db: IDBDatabase, keys: readonly string[]): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(this.config.storeName, 'readwrite');
      const store = transaction.objectStore(this.config.storeName);

      for (const key of keys) {
        store.delete(key);
      }

      transaction.oncomplete = () => resolve();
      transaction.onerror = () =>
        reject(transaction.error ?? new Error('IndexedDB batch delete transaction failed.'));
      transaction.onabort = () =>
        reject(transaction.error ?? new Error('IndexedDB batch delete transaction aborted.'));
    });
  }

  private runTransaction<T>(
    db: IDBDatabase,
    mode: IDBTransactionMode,
    operation: (store: IDBObjectStore) => IDBRequest<T>,
  ): Promise<T> {
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(this.config.storeName, mode);
      const store = transaction.objectStore(this.config.storeName);
      const request = operation(store);

      let resultValue: T;
      let hasResult = false;

      request.onsuccess = () => {
        resultValue = request.result;
        hasResult = true;
      };
      request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed.'));

      transaction.oncomplete = () => {
        resolve(hasResult ? resultValue : (undefined as T));
      };
      transaction.onerror = () =>
        reject(transaction.error ?? new Error('IndexedDB transaction failed.'));
      transaction.onabort = () =>
        reject(transaction.error ?? new Error('IndexedDB transaction aborted.'));
    });
  }
}
