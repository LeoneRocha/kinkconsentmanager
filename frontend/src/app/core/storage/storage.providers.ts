import { Provider } from '@angular/core';
import { IndexedDbAdapter } from './indexed-db.adapter';
import { LocalStorageAdapter } from './local-storage.adapter';
import { MemoryStorageAdapter } from './memory-storage.adapter';
import { SessionStorageAdapter } from './session-storage.adapter';
import { STORAGE_ADAPTERS } from './storage-adapter.model';

/**
 * Registra os adapters padrão de armazenamento (`local`, `session`, `indexeddb`, `memory`)
 * no token multi-provider `STORAGE_ADAPTERS`, permitindo anexar adapters adicionais
 * sem alterar o `StorageService` (princípio Open/Closed).
 */
export function provideStorageAdapters(...customProviders: Provider[]): Provider[] {
  return [
    { provide: STORAGE_ADAPTERS, useExisting: LocalStorageAdapter, multi: true },
    { provide: STORAGE_ADAPTERS, useExisting: SessionStorageAdapter, multi: true },
    { provide: STORAGE_ADAPTERS, useExisting: IndexedDbAdapter, multi: true },
    { provide: STORAGE_ADAPTERS, useExisting: MemoryStorageAdapter, multi: true },
    ...customProviders,
  ];
}
