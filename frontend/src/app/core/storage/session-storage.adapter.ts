import { Injectable } from '@angular/core';
import { StorageTarget } from './storage-adapter.model';
import { WebStorageAdapterBase } from './web-storage.adapter.base';

/**
 * Adapter de persistência síncrona/assíncrona sobre `window.sessionStorage`.
 */
@Injectable({ providedIn: 'root' })
export class SessionStorageAdapter extends WebStorageAdapterBase {
  readonly target: StorageTarget = 'session';

  protected resolveNativeStorage(): Storage | null {
    try {
      if (typeof globalThis !== 'undefined' && 'sessionStorage' in globalThis) {
        return globalThis.sessionStorage ?? null;
      }
      return null;
    } catch {
      return null;
    }
  }
}
