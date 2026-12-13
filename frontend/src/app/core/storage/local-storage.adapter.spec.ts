import { TestBed } from '@angular/core/testing';
import { LocalStorageAdapter } from './local-storage.adapter';

describe('LocalStorageAdapter', () => {
  let adapter: LocalStorageAdapter;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    adapter = TestBed.inject(LocalStorageAdapter);
  });

  afterEach(() => {
    localStorage.clear();
    jest.restoreAllMocks();
  });

  // Cenário: CRUD completo, TTL, leitura JSON estrita e limpeza seletiva por prefixo em localStorage.
  // Objetivo: Garantir que toda lógica de persistência resida integralmente no adapter.
  it('should handle full CRUD, strict JSON, TTL, size, and prefix cleanup in localStorage', async () => {
    expect(adapter.target).toBe('local');
    expect(adapter.isAvailable()).toBe(true);

    expect(adapter.setSync('kcm_theme', 'dark')).toBe(true);
    await adapter.setAsync('kcm_obj', { flag: true });
    localStorage.setItem('raw_plain', 'legacy-value');

    expect(adapter.hasSync('kcm_theme')).toBe(true);
    expect(await adapter.hasAsync('kcm_obj')).toBe(true);
    expect(adapter.getSync<string>('kcm_theme')).toBe('dark');
    expect(await adapter.getAsync<{ flag: boolean }>('kcm_obj')).toEqual({ flag: true });
    expect(adapter.getSync<string>('raw_plain')).toBe('legacy-value');
    expect(adapter.getJsonSync<string>('raw_plain')).toBeNull();

    expect(adapter.keysSync('kcm_').sort()).toEqual(['kcm_obj', 'kcm_theme']);
    expect((await adapter.keysAsync('raw_')).sort()).toEqual(['raw_plain']);
    expect(adapter.getSizeBytesSync()).toBeGreaterThan(0);

    const nowSpy = jest.spyOn(Date, 'now').mockReturnValue(2_000_000);
    expect(adapter.setSync('kcm_exp', 'old', { expiresInMs: 100 })).toBe(true);
    nowSpy.mockReturnValue(2_001_000);
    expect(adapter.cleanupExpiredSync()).toBe(1);
    expect(adapter.getSync('kcm_exp')).toBeNull();

    await adapter.clearAsync('kcm_');
    expect(adapter.keysSync()).toEqual(['raw_plain']);

    await adapter.removeAsync('raw_plain');
    expect(adapter.keysSync()).toEqual([]);
  });

  // Cenário: Falha de cota (QuotaExceededError) ou bloqueio de acesso (SecurityError).
  // Objetivo: Degradar de forma resiliente sem lançar exceções ao chamador.
  it('should handle QuotaExceededError and blocked localStorage getter gracefully', () => {
    const quotaSpy = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });

    expect(adapter.setSync('kcm_full', 'value')).toBe(false);
    quotaSpy.mockRestore();

    const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('SecurityError');
      },
    });

    try {
      expect(adapter.isAvailable()).toBe(false);
      expect(adapter.setSync('k', 'v')).toBe(false);
      expect(adapter.getSync('k')).toBeNull();
      expect(adapter.getJsonSync('k')).toBeNull();
      expect(adapter.hasSync('k')).toBe(false);
      expect(adapter.keysSync()).toEqual([]);
      expect(adapter.getSizeBytesSync()).toBe(0);
      expect(adapter.cleanupExpiredSync()).toBe(0);
      expect(adapter.removeSync('k')).toBe(false);
      expect(adapter.clearSync()).toBe(false);
    } finally {
      if (descriptor) {
        Object.defineProperty(globalThis, 'localStorage', descriptor);
      }
    }
  });
});
