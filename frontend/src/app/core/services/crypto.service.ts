import { inject, Injectable } from '@angular/core';
import { StorageTarget } from '../storage';
import { CRYPTO_KEY_STORE_TOKEN } from './crypto-key-store.service';
import { StorageService } from './storage.service';

export const SESSION_CRYPTO_KEY_STORAGE = 'kcm_session_crypto_key_v1';

const LEGACY_KEY_STORAGE_TARGET: StorageTarget = 'session';

const AES_GCM_ALGORITHM = 'AES-GCM';
const AES_KEY_LENGTH = 256;
const AES_GCM_IV_LENGTH = 12;

/**
 * Client-side Web Crypto AES-GCM (256-bit) encryption service using non-extractable
 * `CryptoKey` instances persisted in IndexedDB.
 */
@Injectable({ providedIn: 'root' })
export class CryptoService {
  private readonly keyStore = inject(CRYPTO_KEY_STORE_TOKEN);
  private readonly storage = inject(StorageService);
  private sessionKeyPromise: Promise<CryptoKey> | null = null;

  /**
   * Returns whether native Web Crypto API (`crypto.subtle` and `getRandomValues`) is available.
   */
  isSupported(): boolean {
    const cryptoApi = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
    return Boolean(cryptoApi?.subtle && typeof cryptoApi.getRandomValues === 'function');
  }

  /**
   * Generates a non-extractable 256-bit AES-GCM CryptoKey (`extractable: false`).
   */
  async generateKey(): Promise<CryptoKey> {
    const subtle = this.requireSubtle();
    return subtle.generateKey({ name: AES_GCM_ALGORITHM, length: AES_KEY_LENGTH }, false, [
      'encrypt',
      'decrypt',
    ]);
  }

  /**
   * Exports an extractable CryptoKey as a raw Base64-encoded string.
   */
  async exportKey(key: CryptoKey): Promise<string> {
    const subtle = this.requireSubtle();
    const rawBuffer = await subtle.exportKey('raw', key);
    return this.bytesToBase64(new Uint8Array(rawBuffer));
  }

  /**
   * Imports a raw Base64-encoded AES-GCM 256-bit key as non-extractable (`extractable: false`).
   */
  async importKey(base64Key: string): Promise<CryptoKey> {
    const subtle = this.requireSubtle();
    const rawBytes = this.base64ToBytes(base64Key);
    return subtle.importKey(
      'raw',
      rawBytes,
      { name: AES_GCM_ALGORITHM, length: AES_KEY_LENGTH },
      false,
      ['encrypt', 'decrypt'],
    );
  }

  /**
   * Returns the active non-extractable CryptoKey from IndexedDB (or generates and stores a fresh one).
   */
  getOrInitializeSessionKey(): Promise<CryptoKey> {
    this.sessionKeyPromise ??= this.resolveOrCreateSessionKey().catch((error: unknown) => {
      this.sessionKeyPromise = null;
      throw error;
    });
    return this.sessionKeyPromise;
  }

  /**
   * Indica se existe uma chave legada em `sessionStorage` (`kcm_session_crypto_key_v1`).
   */
  hasLegacySessionKey(): boolean {
    const value = this.storage.getSync<string>(
      LEGACY_KEY_STORAGE_TARGET,
      SESSION_CRYPTO_KEY_STORAGE,
    );
    return typeof value === 'string' && value.trim().length > 0;
  }

  /**
   * Importa a chave legada em `sessionStorage` para migração transparente do rascunho;
   * remove a entrada se estiver corrompida.
   */
  async importLegacySessionKey(): Promise<CryptoKey | null> {
    if (!this.isSupported()) {
      return null;
    }

    try {
      const persistedBase64 = this.storage.getSync<string>(
        LEGACY_KEY_STORAGE_TARGET,
        SESSION_CRYPTO_KEY_STORAGE,
      );
      if (typeof persistedBase64 !== 'string' || persistedBase64.trim().length === 0) {
        return null;
      }
      return await this.importKey(persistedBase64.trim());
    } catch {
      this.clearLegacySessionKey();
      return null;
    }
  }

  /**
   * Remove a chave legada do `sessionStorage`.
   */
  clearLegacySessionKey(): void {
    this.storage.removeSync(LEGACY_KEY_STORAGE_TARGET, SESSION_CRYPTO_KEY_STORAGE);
  }

  /**
   * Clears the cached key and removes stored keys from IndexedDB and legacy sessionStorage.
   */
  async resetSessionKey(): Promise<void> {
    this.sessionKeyPromise = null;
    this.clearLegacySessionKey();
    await this.keyStore.deleteKey();
  }

  /**
   * Encrypts UTF-8 plaintext with AES-GCM (random 12-byte IV prepended to ciphertext, Base64 encoded).
   */
  async encrypt(plaintext: string, key?: CryptoKey): Promise<string> {
    const subtle = this.requireSubtle();
    const cryptoApi = this.requireCrypto();
    const activeKey = key ?? (await this.getOrInitializeSessionKey());

    const iv = cryptoApi.getRandomValues(new Uint8Array(AES_GCM_IV_LENGTH));
    const encoded = new TextEncoder().encode(plaintext);
    const encryptedBuffer = await subtle.encrypt(
      { name: AES_GCM_ALGORITHM, iv },
      activeKey,
      encoded,
    );

    const encryptedBytes = new Uint8Array(encryptedBuffer);
    const combined = new Uint8Array(iv.length + encryptedBytes.length);
    combined.set(iv, 0);
    combined.set(encryptedBytes, iv.length);

    return this.bytesToBase64(combined);
  }

  /**
   * Decrypts a Base64-encoded AES-GCM payload produced by `encrypt`.
   */
  async decrypt(ciphertextBase64: string, key?: CryptoKey): Promise<string> {
    const subtle = this.requireSubtle();
    const activeKey = key ?? (await this.getOrInitializeSessionKey());

    const combined = this.base64ToBytes(ciphertextBase64);
    if (combined.length <= AES_GCM_IV_LENGTH) {
      throw new Error('Encrypted payload is malformed or truncated.');
    }

    const iv = combined.slice(0, AES_GCM_IV_LENGTH);
    const cipherBytes = combined.slice(AES_GCM_IV_LENGTH);
    const decryptedBuffer = await subtle.decrypt(
      { name: AES_GCM_ALGORITHM, iv },
      activeKey,
      cipherBytes,
    );

    return new TextDecoder().decode(decryptedBuffer);
  }

  private async resolveOrCreateSessionKey(): Promise<CryptoKey> {
    const existing = await this.keyStore.getKey();
    if (existing) {
      return existing;
    }

    const generatedKey = await this.generateKey();
    await this.keyStore.saveKey(generatedKey);
    return generatedKey;
  }

  private requireCrypto(): Crypto {
    if (!this.isSupported()) {
      throw new Error('Web Crypto API is not available in this environment.');
    }
    return globalThis.crypto;
  }

  private requireSubtle(): SubtleCrypto {
    return this.requireCrypto().subtle;
  }

  private bytesToBase64(bytes: Uint8Array): string {
    const binary = Array.from(bytes, (byte) => String.fromCodePoint(byte)).join('');
    return btoa(binary);
  }

  private base64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.codePointAt(i) ?? 0;
    }
    return bytes;
  }
}
