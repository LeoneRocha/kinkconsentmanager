import { TestBed } from '@angular/core/testing';
import { SessionStorageAdapter } from './session-storage.adapter';

describe('SessionStorageAdapter', () => {
  let adapter: SessionStorageAdapter;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({});
    adapter = TestBed.inject(SessionStorageAdapter);
  });

  afterEach(() => {
    sessionStorage.clear();
    jest.restoreAllMocks();
  });

  // Cenário: CRUD completo, TTL, existência e limpeza seletiva por prefixo em sessionStorage.
  // Objetivo: Garantir isolamento de sessão com operações síncronas e assíncronas seguras.
  it('should read, write, check existence, cleanup expired TTL, and clear sessionStorage safely', async () => {
    expect(adapter.target).toBe('session');
    expect(adapter.isAvailable()).toBe(true);

    expect(adapter.setSync('sess_a', { step: 2 })).toBe(true);
    await adapter.setAsync('sess_b', 'token-hint');
    sessionStorage.setItem('keep_me', 'stay');

    expect(adapter.hasSync('sess_a')).toBe(true);
    expect(adapter.getSync<{ step: number }>('sess_a')).toEqual({ step: 2 });
    expect(await adapter.getAsync<string>('sess_b')).toBe('token-hint');
    expect(adapter.keysSync('sess_').sort()).toEqual(['sess_a', 'sess_b']);

    const nowSpy = jest.spyOn(Date, 'now').mockReturnValue(3_000_000);
    adapter.setSync('sess_exp', 'temp', { expiresInMs: 100 });
    nowSpy.mockReturnValue(3_001_000);
    expect(adapter.cleanupExpiredSync()).toBe(1);
    expect(adapter.hasSync('sess_exp')).toBe(false);

    adapter.clearSync('sess_');
    expect(adapter.keysSync()).toEqual(['keep_me']);

    expect(adapter.removeSync('keep_me')).toBe(true);
    expect(adapter.getSync('keep_me')).toBeNull();
  });

  // Cenário: Bloqueio de acesso a sessionStorage pelo navegador.
  // Objetivo: Retornar valores neutros sem lançar exceções.
  it('should return safe fallbacks when sessionStorage getter throws', () => {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
    Object.defineProperty(globalThis, 'sessionStorage', {
      configurable: true,
      get() {
        throw new Error('SecurityError');
      },
    });

    try {
      expect(adapter.isAvailable()).toBe(false);
      expect(adapter.setSync('k', 'v')).toBe(false);
      expect(adapter.getSync('k')).toBeNull();
      expect(adapter.hasSync('k')).toBe(false);
      expect(adapter.keysSync()).toEqual([]);
      expect(adapter.cleanupExpiredSync()).toBe(0);
      expect(adapter.clearSync()).toBe(false);
    } finally {
      if (descriptor) {
        Object.defineProperty(globalThis, 'sessionStorage', descriptor);
      }
    }
  });
});
