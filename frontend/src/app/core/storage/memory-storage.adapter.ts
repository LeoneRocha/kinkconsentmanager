import { Injectable } from '@angular/core';
import { ISyncStorageAdapter, StorageOptions, StorageTarget } from './storage-adapter.model';
import {
  estimateEntrySizeBytes,
  isEncryptedEnvelope,
  isExpiredTimestamp,
  isTtlEnvelope,
  wrapWithTtlIfNeeded,
} from './storage-envelope.util';

/**
 * Adapter volátil em memória (`Map`) com suporte completo de CRUD (incluindo TTL e limpeza),
 * utilizado como fallback controlado quando storages nativos estiverem indisponíveis e em testes determinísticos.
 */
@Injectable({ providedIn: 'root' })
export class MemoryStorageAdapter implements ISyncStorageAdapter {
  readonly target: StorageTarget = 'memory';

  private readonly store = new Map<string, unknown>();

  isAvailable(): boolean {
    return true;
  }

  getSync<T>(key: string): T | null {
    if (!key || !this.store.has(key)) {
      return null;
    }

    const entry = this.store.get(key);
    if (entry === undefined || entry === null) {
      return null;
    }

    if (isTtlEnvelope(entry)) {
      if (isExpiredTimestamp(entry.expiresAt)) {
        this.store.delete(key);
        return null;
      }
      return entry.value as T;
    }

    return entry as T;
  }

  getJsonSync<T>(key: string): T | null {
    return this.getSync<T>(key);
  }

  setSync<T>(key: string, value: T, options?: StorageOptions): boolean {
    if (!key) {
      return false;
    }

    this.store.set(key, wrapWithTtlIfNeeded(value, options));
    return true;
  }

  hasSync(key: string): boolean {
    return this.getSync(key) !== null;
  }

  removeSync(key: string): boolean {
    if (!key) {
      return false;
    }
    return this.store.delete(key);
  }

  clearSync(prefix?: string): boolean {
    if (!prefix) {
      this.store.clear();
      return true;
    }

    for (const key of this.keysSync(prefix)) {
      this.store.delete(key);
    }
    return true;
  }

  keysSync(prefix?: string): string[] {
    const keys = Array.from(this.store.keys());
    return prefix ? keys.filter((key) => key.startsWith(prefix)) : keys;
  }

  getSizeBytesSync(): number {
    let bytes = 0;
    for (const [key, value] of this.store.entries()) {
      bytes += estimateEntrySizeBytes(key, value);
    }
    return bytes;
  }

  cleanupExpiredSync(): number {
    let removed = 0;
    for (const key of this.keysSync()) {
      const entry = this.store.get(key);
      if (
        (isTtlEnvelope(entry) || isEncryptedEnvelope(entry)) &&
        isExpiredTimestamp(entry.expiresAt)
      ) {
        this.store.delete(key);
        removed += 1;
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
}
