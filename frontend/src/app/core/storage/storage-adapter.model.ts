import { InjectionToken } from '@angular/core';
import { StorageOptions } from './storage-envelope.util';

export type { StorageOptions } from './storage-envelope.util';

/**
 * Alvo lógico de persistência no navegador (extensível para novos adapters customizados via DI).
 */
export type StorageTarget = 'local' | 'session' | 'indexeddb' | 'memory' | (string & {});

/**
 * Contrato assíncrono completo (CRUD, TTL, chaves, tamanho e limpeza) implementado por todos os adapters.
 */
export interface IStorageAdapter {
  readonly target: StorageTarget;
  isAvailable(): boolean;
  getAsync<T>(key: string): Promise<T | null>;
  setAsync<T>(key: string, value: T, options?: StorageOptions): Promise<void>;
  hasAsync(key: string): Promise<boolean>;
  removeAsync(key: string): Promise<void>;
  clearAsync(prefix?: string): Promise<void>;
  keysAsync(prefix?: string): Promise<string[]>;
  getSizeBytesAsync(): Promise<number>;
  cleanupExpiredAsync(): Promise<number>;
}

/**
 * Contrato semântico para adapters exclusivamente assíncronos (ex.: IndexedDB).
 */
export type IAsyncStorageAdapter = IStorageAdapter;

/**
 * Contrato estendido para adapters com suporte síncrono completo (ex.: localStorage, sessionStorage, memory).
 * Permite preservar fluxos síncronos de inicialização do Angular (`ThemeService`, `I18nService`, repositórios).
 */
export interface ISyncStorageAdapter extends IStorageAdapter {
  getSync<T>(key: string): T | null;
  getJsonSync<T>(key: string): T | null;
  setSync<T>(key: string, value: T, options?: StorageOptions): boolean;
  hasSync(key: string): boolean;
  removeSync(key: string): boolean;
  clearSync(prefix?: string): boolean;
  keysSync(prefix?: string): string[];
  getSizeBytesSync(): number;
  cleanupExpiredSync(): number;
}

/**
 * Type guard para identificar adapters que oferecem API síncrona além da API assíncrona base.
 */
export function isSyncStorageAdapter(adapter: IStorageAdapter): adapter is ISyncStorageAdapter {
  const candidate = adapter as Partial<ISyncStorageAdapter>;
  return (
    typeof candidate.getSync === 'function' &&
    typeof candidate.getJsonSync === 'function' &&
    typeof candidate.setSync === 'function' &&
    typeof candidate.hasSync === 'function' &&
    typeof candidate.removeSync === 'function' &&
    typeof candidate.clearSync === 'function' &&
    typeof candidate.keysSync === 'function' &&
    typeof candidate.getSizeBytesSync === 'function' &&
    typeof candidate.cleanupExpiredSync === 'function'
  );
}

/**
 * Token multi-provider para registro extensível de adapters no `StorageService` (Open/Closed).
 */
export const STORAGE_ADAPTERS = new InjectionToken<IStorageAdapter[]>('STORAGE_ADAPTERS');
