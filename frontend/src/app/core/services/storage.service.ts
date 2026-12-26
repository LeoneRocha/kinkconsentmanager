import { inject, Injectable, Injector } from '@angular/core';
import {
  IndexedDbAdapter,
  isEncryptedEnvelope,
  isExpiredTimestamp,
  isSyncStorageAdapter,
  IStorageAdapter,
  ISyncStorageAdapter,
  LocalStorageAdapter,
  MemoryStorageAdapter,
  SessionStorageAdapter,
  STORAGE_ADAPTERS,
  StorageEncryptedEnvelope,
  StorageOptions,
  StorageTarget,
  WebStorageAdapterBase,
} from '../storage';
import { CryptoService } from './crypto.service';

export type { StorageOptions } from '../storage';
export type StorageScope = 'local' | 'session';

/**
 * Orquestrador / Facade pura de persistência no navegador.
 * Apenas resolve o adapter adequado em `STORAGE_ADAPTERS` e delega diretamente os métodos
 * CRUD da interface (`IStorageAdapter` / `ISyncStorageAdapter`), mantendo zero lógica de
 * implementação concreta ou acesso direto às APIs nativas do navegador.
 */
@Injectable({ providedIn: 'root' })
export class StorageService {
  private readonly injector = inject(Injector);
  private readonly fallbackMemoryAdapter = inject(MemoryStorageAdapter);
  private readonly defaultAdapters: readonly IStorageAdapter[] = [
    inject(LocalStorageAdapter),
    inject(SessionStorageAdapter),
    inject(IndexedDbAdapter),
    this.fallbackMemoryAdapter,
  ];
  private readonly injectedAdapters = inject(STORAGE_ADAPTERS, { optional: true }) ?? [];
  private readonly adapters = new Map<StorageTarget, IStorageAdapter>();

  readonly convenience = {
    local: {
      setString: (key: string, value: string, options?: StorageOptions): boolean =>
        this.setLocal(key, value, options),
      getString: (key: string): string | null => this.getLocal<string>(key),
      setNumber: (key: string, value: number, options?: StorageOptions): boolean =>
        this.setLocal(key, value, options),
      getNumber: (key: string): number | null => this.getLocal<number>(key),
      setBoolean: (key: string, value: boolean, options?: StorageOptions): boolean =>
        this.setLocal(key, value, options),
      getBoolean: (key: string): boolean | null => this.getLocal<boolean>(key),
      setArray: <T>(key: string, value: readonly T[], options?: StorageOptions): boolean =>
        this.setLocal(key, value, options),
      getArray: <T>(key: string): T[] | null => this.getLocal<T[]>(key),
      setObject: <T>(key: string, value: T, options?: StorageOptions): boolean =>
        this.setLocal(key, value, options),
      getObject: <T>(key: string): T | null => this.getLocal<T>(key),
    },
    session: {
      setString: (key: string, value: string, options?: StorageOptions): boolean =>
        this.setSession(key, value, options),
      getString: (key: string): string | null => this.getSession<string>(key),
      setNumber: (key: string, value: number, options?: StorageOptions): boolean =>
        this.setSession(key, value, options),
      getNumber: (key: string): number | null => this.getSession<number>(key),
      setBoolean: (key: string, value: boolean, options?: StorageOptions): boolean =>
        this.setSession(key, value, options),
      getBoolean: (key: string): boolean | null => this.getSession<boolean>(key),
      setArray: <T>(key: string, value: readonly T[], options?: StorageOptions): boolean =>
        this.setSession(key, value, options),
      getArray: <T>(key: string): T[] | null => this.getSession<T[]>(key),
      setObject: <T>(key: string, value: T, options?: StorageOptions): boolean =>
        this.setSession(key, value, options),
      getObject: <T>(key: string): T | null => this.getSession<T>(key),
    },
  };

  constructor() {
    for (const adapter of this.defaultAdapters) {
      this.adapters.set(adapter.target, adapter);
    }

    // Adapters injetados via STORAGE_ADAPTERS sobrescrevem ou ampliam os alvos padrão (Open/Closed).
    for (const adapter of this.injectedAdapters) {
      this.adapters.set(adapter.target, adapter);
    }
  }

  private get crypto(): CryptoService {
    return this.injector.get(CryptoService);
  }

  hasAdapter(target: StorageTarget): boolean {
    return this.adapters.has(target);
  }

  getAdapter(target: StorageTarget): IStorageAdapter {
    const adapter = this.adapters.get(target);
    if (adapter?.isAvailable()) {
      return adapter;
    }

    const memoryAdapter = this.adapters.get('memory');
    return memoryAdapter?.isAvailable() ? memoryAdapter : this.fallbackMemoryAdapter;
  }

  getAsync<T>(target: StorageTarget, key: string): Promise<T | null> {
    return this.getAdapter(target).getAsync<T>(key);
  }

  setAsync<T>(
    target: StorageTarget,
    key: string,
    value: T,
    options?: StorageOptions,
  ): Promise<void> {
    return this.getAdapter(target).setAsync(key, value, options);
  }

  hasAsync(target: StorageTarget, key: string): Promise<boolean> {
    return this.getAdapter(target).hasAsync(key);
  }

  removeAsync(target: StorageTarget, key: string): Promise<void> {
    return this.getAdapter(target).removeAsync(key);
  }

  clearAsync(target: StorageTarget, prefix?: string): Promise<void> {
    return this.getAdapter(target).clearAsync(prefix);
  }

  keysAsync(target: StorageTarget, prefix?: string): Promise<string[]> {
    return this.getAdapter(target).keysAsync(prefix);
  }

  getSizeBytesAsync(target: StorageTarget): Promise<number> {
    return this.getAdapter(target).getSizeBytesAsync();
  }

  cleanupExpiredAsync(target: StorageTarget): Promise<number> {
    return this.getAdapter(target).cleanupExpiredAsync();
  }

  getSync<T>(target: StorageTarget, key: string): T | null {
    return this.resolveSyncAdapterWithFallback(target).getSync<T>(key);
  }

  getJsonSync<T>(target: StorageTarget, key: string): T | null {
    return this.resolveSyncAdapterWithFallback(target).getJsonSync<T>(key);
  }

  setSync<T>(target: StorageTarget, key: string, value: T, options?: StorageOptions): boolean {
    return this.resolveSyncAdapterWithFallback(target).setSync(key, value, options);
  }

  hasSync(target: StorageTarget, key: string): boolean {
    return this.resolveSyncAdapterWithFallback(target).hasSync(key);
  }

  removeSync(target: StorageTarget, key: string): boolean {
    return this.resolveSyncAdapterWithFallback(target).removeSync(key);
  }

  clearSync(target: StorageTarget, prefix?: string): boolean {
    return this.resolveSyncAdapterWithFallback(target).clearSync(prefix);
  }

  keysSync(target: StorageTarget, prefix?: string): string[] {
    return this.resolveSyncAdapterWithFallback(target).keysSync(prefix);
  }

  getSizeBytesSync(target: StorageTarget): number {
    return this.resolveSyncAdapterWithFallback(target).getSizeBytesSync();
  }

  cleanupExpiredSync(target: StorageTarget): number {
    return this.resolveSyncAdapterWithFallback(target).cleanupExpiredSync();
  }

  setLocal<T>(key: string, value: T, options?: StorageOptions): boolean {
    return this.getExactAvailableSyncAdapter('local')?.setSync(key, value, options) ?? false;
  }

  getLocal<T>(key: string): T | null {
    return this.getExactAvailableSyncAdapter('local')?.getSync<T>(key) ?? null;
  }

  getLocalJson<T>(key: string): T | null {
    return this.getExactAvailableSyncAdapter('local')?.getJsonSync<T>(key) ?? null;
  }

  /** Texto cru do `localStorage`, para mover ou copiar uma entrada sem perder envelope e expiração. */
  getLocalRaw(key: string): string | null {
    return this.getLocalRawAdapter()?.getRawSync(key) ?? null;
  }

  setLocalRaw(key: string, raw: string): boolean {
    return this.getLocalRawAdapter()?.setRawSync(key, raw) ?? false;
  }

  removeLocal(key: string): void {
    this.getExactAvailableSyncAdapter('local')?.removeSync(key);
  }

  clearLocal(): void {
    this.getExactAvailableSyncAdapter('local')?.clearSync();
  }

  getLocalStorageKeys(): string[] {
    return this.getExactAvailableSyncAdapter('local')?.keysSync() ?? [];
  }

  getLocalStorageSize(): number {
    return this.getExactAvailableSyncAdapter('local')?.getSizeBytesSync() ?? 0;
  }

  cleanupExpiredLocal(): number {
    return this.getExactAvailableSyncAdapter('local')?.cleanupExpiredSync() ?? 0;
  }

  setSession<T>(key: string, value: T, options?: StorageOptions): boolean {
    return this.getExactAvailableSyncAdapter('session')?.setSync(key, value, options) ?? false;
  }

  getSession<T>(key: string): T | null {
    return this.getExactAvailableSyncAdapter('session')?.getSync<T>(key) ?? null;
  }

  removeSession(key: string): void {
    this.getExactAvailableSyncAdapter('session')?.removeSync(key);
  }

  clearSession(): void {
    this.getExactAvailableSyncAdapter('session')?.clearSync();
  }

  getSessionStorageKeys(): string[] {
    return this.getExactAvailableSyncAdapter('session')?.keysSync() ?? [];
  }

  getSessionStorageSize(): number {
    return this.getExactAvailableSyncAdapter('session')?.getSizeBytesSync() ?? 0;
  }

  cleanupExpiredSession(): number {
    return this.getExactAvailableSyncAdapter('session')?.cleanupExpiredSync() ?? 0;
  }

  setLocalEncrypted<T>(key: string, value: T, options?: StorageOptions): Promise<boolean> {
    return this.writeEncryptedToExactTarget('local', key, value, options);
  }

  getLocalEncrypted<T>(key: string): Promise<T | null> {
    return this.readEncryptedFromExactTarget<T>('local', key);
  }

  setSessionEncrypted<T>(key: string, value: T, options?: StorageOptions): Promise<boolean> {
    return this.writeEncryptedToExactTarget('session', key, value, options);
  }

  getSessionEncrypted<T>(key: string): Promise<T | null> {
    return this.readEncryptedFromExactTarget<T>('session', key);
  }

  private getExactAvailableSyncAdapter(target: StorageScope): ISyncStorageAdapter | null {
    const adapter = this.adapters.get(target);
    return adapter && isSyncStorageAdapter(adapter) && adapter.isAvailable() ? adapter : null;
  }

  private getLocalRawAdapter(): WebStorageAdapterBase | null {
    const adapter = this.getExactAvailableSyncAdapter('local');
    return adapter instanceof WebStorageAdapterBase ? adapter : null;
  }

  private resolveSyncAdapterWithFallback(target: StorageTarget): ISyncStorageAdapter {
    const adapter = this.adapters.get(target);
    if (adapter && isSyncStorageAdapter(adapter) && adapter.isAvailable()) {
      return adapter;
    }

    const memoryAdapter = this.adapters.get('memory');
    return memoryAdapter && isSyncStorageAdapter(memoryAdapter) && memoryAdapter.isAvailable()
      ? memoryAdapter
      : this.fallbackMemoryAdapter;
  }

  private async writeEncryptedToExactTarget<T>(
    target: StorageScope,
    key: string,
    value: T,
    options?: StorageOptions,
  ): Promise<boolean> {
    const adapter = this.getExactAvailableSyncAdapter(target);
    if (!adapter || !key || !this.crypto.isSupported()) {
      return false;
    }

    try {
      const serialized = JSON.stringify(value);
      if (typeof serialized !== 'string') {
        return false;
      }

      const encryptedPayload = await this.crypto.encrypt(serialized);
      const hasExpiry = options?.expiresInMs !== undefined && Number.isFinite(options.expiresInMs);

      const envelope: StorageEncryptedEnvelope = {
        __kcmEncryptedEnvelope: true,
        v: 1,
        alg: 'AES-GCM',
        payload: encryptedPayload,
        ...(hasExpiry ? { expiresAt: Date.now() + Math.max(0, options.expiresInMs!) } : {}),
      };

      // Sem espera entre a consulta e a gravação.
      if (options?.canWrite?.() === false) {
        return false;
      }
      return adapter.setSync(key, envelope);
    } catch {
      return false;
    }
  }

  private async readEncryptedFromExactTarget<T>(
    target: StorageScope,
    key: string,
  ): Promise<T | null> {
    const adapter = this.getExactAvailableSyncAdapter(target);
    if (!adapter || !key || !this.crypto.isSupported()) {
      return null;
    }

    try {
      const parsed = adapter.getSync<unknown>(key);
      if (!isEncryptedEnvelope(parsed)) {
        return null;
      }

      if (isExpiredTimestamp(parsed.expiresAt)) {
        adapter.removeSync(key);
        return null;
      }

      const decryptedJson = await this.crypto.decrypt(parsed.payload);
      return JSON.parse(decryptedJson) as T;
    } catch {
      return null;
    }
  }
}
