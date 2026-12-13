import { inject, Injectable, InjectionToken } from '@angular/core';
import { StorageTarget } from '../storage';
import { StorageService } from './storage.service';

const CRYPTO_KEY_PERSISTENCE_TARGET: StorageTarget = 'indexeddb';
const CRYPTO_KEY_MEMORY_FALLBACK_TARGET: StorageTarget = 'memory';
const DRAFT_SESSION_KEY_ID = 'kcm_crypto_draft_session_key_v1';

/**
 * Contrato de persistência segura de `CryptoKey` (suporta armazenamento de chaves não extraíveis via IndexedDB).
 */
export interface ICryptoKeyStore {
  getKey(): Promise<CryptoKey | null>;
  saveKey(key: CryptoKey): Promise<void>;
  deleteKey(): Promise<void>;
}

/**
 * Armazenamento de `CryptoKey` delegando ao `StorageService` com tipo de persistência `'indexeddb'`
 * e cache/fallback controlado em `'memory'`, sem acoplamento direto aos adapters concretos.
 */
@Injectable({ providedIn: 'root' })
export class IndexedDbCryptoKeyStore implements ICryptoKeyStore {
  private readonly storage = inject(StorageService);

  async getKey(): Promise<CryptoKey | null> {
    const persisted = await this.storage.getAsync<CryptoKey>(
      CRYPTO_KEY_PERSISTENCE_TARGET,
      DRAFT_SESSION_KEY_ID,
    );
    if (persisted) {
      this.storage.setSync(CRYPTO_KEY_MEMORY_FALLBACK_TARGET, DRAFT_SESSION_KEY_ID, persisted);
      return persisted;
    }

    return this.storage.getSync<CryptoKey>(CRYPTO_KEY_MEMORY_FALLBACK_TARGET, DRAFT_SESSION_KEY_ID);
  }

  async saveKey(key: CryptoKey): Promise<void> {
    this.storage.setSync(CRYPTO_KEY_MEMORY_FALLBACK_TARGET, DRAFT_SESSION_KEY_ID, key);
    await this.storage.setAsync(CRYPTO_KEY_PERSISTENCE_TARGET, DRAFT_SESSION_KEY_ID, key);
  }

  async deleteKey(): Promise<void> {
    this.storage.removeSync(CRYPTO_KEY_MEMORY_FALLBACK_TARGET, DRAFT_SESSION_KEY_ID);
    await this.storage.removeAsync(CRYPTO_KEY_PERSISTENCE_TARGET, DRAFT_SESSION_KEY_ID);
  }
}

export const CRYPTO_KEY_STORE_TOKEN = new InjectionToken<ICryptoKeyStore>('CRYPTO_KEY_STORE', {
  providedIn: 'root',
  factory: () => inject(IndexedDbCryptoKeyStore),
});
