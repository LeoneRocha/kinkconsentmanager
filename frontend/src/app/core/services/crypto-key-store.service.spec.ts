import { TestBed } from '@angular/core/testing';
import { IndexedDbAdapter } from '../storage';
import { CRYPTO_KEY_STORE_TOKEN, IndexedDbCryptoKeyStore } from './crypto-key-store.service';
import { StorageService } from './storage.service';

describe('IndexedDbCryptoKeyStore', () => {
  afterEach(async () => {
    await TestBed.inject(IndexedDbAdapter).closeConnection();
    TestBed.resetTestingModule();
    jest.restoreAllMocks();
  });

  // Cenário: Persistência e remoção de CryptoKey não extraível via StorageService ('indexeddb' + 'memory').
  // Objetivo: Garantir que IndexedDbCryptoKeyStore nunca acesse adapters diretamente e sempre chame StorageService com o alvo.
  it('should persist, retrieve, and delete CryptoKey through StorageService using indexeddb target', async () => {
    const storedMap = new Map<IDBValidKey, CryptoKey>();
    const objectStoreMock = {
      put: jest.fn((value: CryptoKey, key: IDBValidKey) => {
        storedMap.set(key, value);
        const req = { result: key, onsuccess: null as (() => void) | null, onerror: null };
        queueMicrotask(() => req.onsuccess?.());
        return req as unknown as IDBRequest<IDBValidKey>;
      }),
      get: jest.fn((key: IDBValidKey) => {
        const req = {
          result: storedMap.get(key),
          onsuccess: null as (() => void) | null,
          onerror: null,
        };
        queueMicrotask(() => req.onsuccess?.());
        return req as unknown as IDBRequest<CryptoKey | undefined>;
      }),
      delete: jest.fn((key: IDBValidKey) => {
        storedMap.delete(key);
        const req = {
          result: undefined,
          onsuccess: null as (() => void) | null,
          onerror: null,
        };
        queueMicrotask(() => req.onsuccess?.());
        return req as unknown as IDBRequest<undefined>;
      }),
    };

    const dbMock = {
      objectStoreNames: { contains: jest.fn(() => true) },
      createObjectStore: jest.fn(),
      close: jest.fn(),
      onclose: null as (() => void) | null,
      onversionchange: null as (() => void) | null,
      transaction: jest.fn(() => {
        const tx = {
          objectStore: jest.fn(() => objectStoreMock),
          oncomplete: null as (() => void) | null,
          onerror: null,
          onabort: null,
        };
        setTimeout(() => tx.oncomplete?.(), 0);
        return tx as unknown as IDBTransaction;
      }),
    } as unknown as IDBDatabase;

    const idbFactoryMock = {
      open: jest.fn(() => {
        const req = {
          result: dbMock,
          error: null,
          onupgradeneeded: null as (() => void) | null,
          onsuccess: null as (() => void) | null,
          onerror: null,
          onblocked: null,
        };
        queueMicrotask(() => {
          req.onupgradeneeded?.();
          req.onsuccess?.();
        });
        return req as unknown as IDBOpenDBRequest;
      }),
    } as unknown as IDBFactory;

    const originalDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'indexedDB');
    Object.defineProperty(globalThis, 'indexedDB', {
      configurable: true,
      get: () => idbFactoryMock,
    });

    try {
      TestBed.configureTestingModule({});
      const storage = TestBed.inject(StorageService);
      const setAsyncSpy = jest.spyOn(storage, 'setAsync');
      const getAsyncSpy = jest.spyOn(storage, 'getAsync');
      const removeAsyncSpy = jest.spyOn(storage, 'removeAsync');

      const store = TestBed.inject(CRYPTO_KEY_STORE_TOKEN);
      expect(store).toBeInstanceOf(IndexedDbCryptoKeyStore);

      const nonExtractableKey = await crypto.subtle.generateKey(
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt'],
      );

      await store.saveKey(nonExtractableKey);
      expect(setAsyncSpy).toHaveBeenCalledWith(
        'indexeddb',
        'kcm_crypto_draft_session_key_v1',
        nonExtractableKey,
      );

      const loaded = await store.getKey();
      expect(getAsyncSpy).toHaveBeenCalledWith('indexeddb', 'kcm_crypto_draft_session_key_v1');
      expect(loaded).toBe(nonExtractableKey);
      expect(loaded?.extractable).toBe(false);

      await store.deleteKey();
      expect(removeAsyncSpy).toHaveBeenCalledWith('indexeddb', 'kcm_crypto_draft_session_key_v1');
      expect(await store.getKey()).toBeNull();
    } finally {
      if (originalDescriptor) {
        Object.defineProperty(globalThis, 'indexedDB', originalDescriptor);
      } else {
        delete (globalThis as Record<string, unknown>)['indexedDB'];
      }
    }
  });

  // Cenário: Ambiente sem IndexedDB (jsdom padrão ou navegador restrito).
  // Objetivo: Degradar com segurança via fallback controlado ('memory') do StorageService.
  it('should degrade gracefully to in-memory fallback when indexedDB throws or is missing', async () => {
    const originalDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'indexedDB');
    Object.defineProperty(globalThis, 'indexedDB', {
      configurable: true,
      get: () => {
        throw new Error('SecurityError');
      },
    });

    try {
      TestBed.configureTestingModule({});
      const store = TestBed.inject(CRYPTO_KEY_STORE_TOKEN);
      const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, [
        'encrypt',
        'decrypt',
      ]);

      await store.saveKey(key);
      expect(await store.getKey()).toBe(key);

      await store.deleteKey();
      expect(await store.getKey()).toBeNull();
    } finally {
      if (originalDescriptor) {
        Object.defineProperty(globalThis, 'indexedDB', originalDescriptor);
      } else {
        delete (globalThis as Record<string, unknown>)['indexedDB'];
      }
    }
  });
});
