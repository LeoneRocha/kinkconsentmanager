import { Injectable } from '@angular/core';
import { StorageTarget } from './storage-adapter.model';
import { WebStorageAdapterBase } from './web-storage.adapter.base';

/**
 * Adapter de persistência síncrona/assíncrona sobre `window.localStorage`.
 */
@Injectable({ providedIn: 'root' })
export class LocalStorageAdapter extends WebStorageAdapterBase {
  readonly target: StorageTarget = 'local';

  protected resolveNativeStorage(): Storage | null {
    try {
      if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis) {
        return globalThis.localStorage ?? null;
      }
      return null;
    } catch {
      return null;
    }
  }
}
