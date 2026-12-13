import { TestBed } from '@angular/core/testing';
import { IndexedDbAdapter } from './indexed-db.adapter';

interface MockStoreState {
  stores: Map<string, Map<IDBValidKey, unknown>>;
  openCalls: number;
}

function createRequest<T>(executor: () => T): IDBRequest<T> {
  const req: Record<string, unknown> = {
    result: undefined,
    error: null,
    onsuccess: null,
    onerror: null,
  };

  queueMicrotask(() => {
    try {
      req['result'] = executor();
      const onSuccess = req['onsuccess'] as ((ev: Event) => void) | null;
      onSuccess?.(new Event('success'));
    } catch (err) {
      req['error'] = err;
      const onError = req['onerror'] as ((ev: Event) => void) | null;
      onError?.(new Event('error'));
    }
  });

  return req as unknown as IDBRequest<T>;
}

function createMockIndexedDbFactory(options: { failOpenWith?: 'onerror' | 'onblocked' } = {}): {
  factory: IDBFactory;
  state: MockStoreState;
} {
  const state: MockStoreState = {
    stores: new Map<string, Map<IDBValidKey, unknown>>(),
    openCalls: 0,
  };

  const factory = {
    open: jest.fn(() => {
      state.openCalls += 1;
      const openRequest: Record<string, unknown> = {
        result: undefined,
        error: null,
        onupgradeneeded: null,
        onsuccess: null,
        onerror: null,
        onblocked: null,
      };

      const objectStoreNames = {
        contains: (name: string) => state.stores.has(name),
      };

      const db: Record<string, unknown> = {
        objectStoreNames,
        onclose: null,
        onversionchange: null,
        close: jest.fn(),
        createObjectStore: (name: string) => {
          if (!state.stores.has(name)) {
            state.stores.set(name, new Map());
          }
          return {} as IDBObjectStore;
        },
        transaction: (storeName: string) => {
          const map = state.stores.get(storeName) ?? new Map<IDBValidKey, unknown>();
          const tx: Record<string, unknown> = {
            error: null,
            oncomplete: null,
            onerror: null,
            onabort: null,
            objectStore: () => ({
              get: (key: IDBValidKey) => createRequest(() => map.get(key)),
              put: (value: unknown, key: IDBValidKey) =>
                createRequest(() => {
                  map.set(key, value);
                  return key;
                }),
              delete: (key: IDBValidKey) =>
                createRequest(() => {
                  map.delete(key);
                  return undefined;
                }),
              clear: () =>
                createRequest(() => {
                  map.clear();
                  return undefined;
                }),
              getAllKeys: () => createRequest(() => Array.from(map.keys())),
            }),
          };

          setTimeout(() => {
            const onComplete = tx['oncomplete'] as ((ev: Event) => void) | null;
            onComplete?.(new Event('complete'));
          }, 0);

          return tx as unknown as IDBTransaction;
        },
      };

      queueMicrotask(() => {
        if (options.failOpenWith === 'onerror') {
          openRequest['error'] = new Error('IDB open error');
          const onError = openRequest['onerror'] as ((ev: Event) => void) | null;
          onError?.(new Event('error'));
          return;
        }

        if (options.failOpenWith === 'onblocked') {
          const onBlocked = openRequest['onblocked'] as ((ev: Event) => void) | null;
          onBlocked?.(new Event('blocked'));
          return;
        }

        openRequest['result'] = db;
        const onUpgrade = openRequest['onupgradeneeded'] as ((ev: Event) => void) | null;
        onUpgrade?.(new Event('upgradeneeded'));
        const onSuccess = openRequest['onsuccess'] as ((ev: Event) => void) | null;
        onSuccess?.(new Event('success'));
      });

      return openRequest as unknown as IDBOpenDBRequest;
    }),
  } as unknown as IDBFactory;

  return { factory, state };
}

describe('IndexedDbAdapter', () => {
  let adapter: IndexedDbAdapter;
  let originalIndexedDbDescriptor: PropertyDescriptor | undefined;

  beforeEach(() => {
    originalIndexedDbDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'indexedDB');
    TestBed.configureTestingModule({});
    adapter = TestBed.inject(IndexedDbAdapter);
  });

  afterEach(async () => {
    await adapter.closeConnection();
    if (originalIndexedDbDescriptor) {
      Object.defineProperty(globalThis, 'indexedDB', originalIndexedDbDescriptor);
    } else {
      Reflect.deleteProperty(globalThis, 'indexedDB');
    }
    jest.restoreAllMocks();
  });

  // Cenário: CRUD completo com Structured Clone, TTL, hasAsync, tamanho e reutilização da conexão IndexedDB.
  // Objetivo: Garantir que valores nativos não serializáveis em JSON (ex.: CryptoKey) sejam preservados sem JSON.stringify.
  it('should support full CRUD, TTL cleanup, size measurement, Structured Clone, and connection reuse', async () => {
    const { factory, state } = createMockIndexedDbFactory();
    Object.defineProperty(globalThis, 'indexedDB', {
      configurable: true,
      value: factory,
    });

    const stringifySpy = jest.spyOn(JSON, 'stringify');
    const mockNonExtractableKey = {
      type: 'secret',
      extractable: false,
      algorithm: { name: 'AES-GCM', length: 256 },
      usages: ['encrypt', 'decrypt'],
    } as unknown as CryptoKey;

    expect(adapter.target).toBe('indexeddb');
    expect(adapter.isAvailable()).toBe(true);

    await adapter.setAsync('crypto_session_key', mockNonExtractableKey);
    await adapter.setAsync('kcm_meta', { version: 1 });
    await adapter.setAsync('other_item', 'keep');

    expect(await adapter.hasAsync('crypto_session_key')).toBe(true);
    const loadedKey = await adapter.getAsync<CryptoKey>('crypto_session_key');
    const keys = await adapter.keysAsync('kcm_');

    expect(loadedKey).toBe(mockNonExtractableKey);
    expect(keys).toEqual(['kcm_meta']);
    expect(stringifySpy).not.toHaveBeenCalled();

    const nowSpy = jest.spyOn(Date, 'now').mockReturnValue(4_000_000);
    await adapter.setAsync('expiring_item', { temp: true }, { expiresInMs: 100 });
    nowSpy.mockReturnValue(4_001_000);
    expect(await adapter.cleanupExpiredAsync()).toBe(1);
    expect(await adapter.hasAsync('expiring_item')).toBe(false);
    nowSpy.mockRestore();

    expect(await adapter.getSizeBytesAsync()).toBeGreaterThan(0);
    expect(state.openCalls).toBe(1);

    await adapter.clearAsync('kcm_');
    expect(await adapter.keysAsync()).toEqual(['crypto_session_key', 'other_item']);

    await adapter.removeAsync('other_item');
    expect(await adapter.getAsync('other_item')).toBeNull();
  });

  // Cenário: Erro ou bloqueio ao abrir o IndexedDB.
  // Objetivo: Recuperar o cache da Promise de conexão e responder de forma segura sem lançar exceções.
  it('should recover gracefully when IndexedDB open fails or is blocked', async () => {
    const blocked = createMockIndexedDbFactory({ failOpenWith: 'onblocked' });
    Object.defineProperty(globalThis, 'indexedDB', {
      configurable: true,
      value: blocked.factory,
    });

    expect(await adapter.getAsync('missing')).toBeNull();
    expect(await adapter.keysAsync()).toEqual([]);

    const errored = createMockIndexedDbFactory({ failOpenWith: 'onerror' });
    Object.defineProperty(globalThis, 'indexedDB', {
      configurable: true,
      value: errored.factory,
    });

    await expect(adapter.setAsync('k', 'v')).resolves.toBeUndefined();
    expect(await adapter.getAsync('k')).toBeNull();
  });

  // Cenário: Ambiente sem suporte a IndexedDB (ex.: SSR ou jsdom padrão).
  // Objetivo: Informar indisponibilidade e degradar para no-ops seguros.
  it('should report unavailable and degrade cleanly when indexedDB is undefined', async () => {
    Object.defineProperty(globalThis, 'indexedDB', {
      configurable: true,
      value: undefined,
    });

    expect(adapter.isAvailable()).toBe(false);
    await expect(adapter.setAsync('k', 'v')).resolves.toBeUndefined();
    expect(await adapter.getAsync('k')).toBeNull();
    expect(await adapter.hasAsync('k')).toBe(false);
    expect(await adapter.keysAsync()).toEqual([]);
    expect(await adapter.getSizeBytesAsync()).toBe(0);
    expect(await adapter.cleanupExpiredAsync()).toBe(0);
    await expect(adapter.removeAsync('k')).resolves.toBeUndefined();
    await expect(adapter.clearAsync()).resolves.toBeUndefined();
  });
});
