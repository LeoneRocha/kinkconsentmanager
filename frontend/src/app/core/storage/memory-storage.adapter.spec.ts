import { TestBed } from '@angular/core/testing';
import { MemoryStorageAdapter } from './memory-storage.adapter';

describe('MemoryStorageAdapter', () => {
  let adapter: MemoryStorageAdapter;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    adapter = TestBed.inject(MemoryStorageAdapter);
    adapter.clearSync();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // Cenário: Operações CRUD síncronas e assíncronas com TTL, existência e limpeza no adapter em memória.
  // Objetivo: Garantir leitura, escrita, TTL, hasSync/hasAsync, tamanho e filtro por prefixo.
  it('should support full sync and async CRUD operations with TTL and prefix filtering', async () => {
    expect(adapter.target).toBe('memory');
    expect(adapter.isAvailable()).toBe(true);

    expect(adapter.setSync('kcm_a', { count: 1 })).toBe(true);
    await adapter.setAsync('kcm_b', 'text');
    await adapter.setAsync('other_c', true);

    expect(adapter.hasSync('kcm_a')).toBe(true);
    expect(await adapter.hasAsync('kcm_b')).toBe(true);
    expect(adapter.getSync<{ count: number }>('kcm_a')).toEqual({ count: 1 });
    expect(adapter.getJsonSync<{ count: number }>('kcm_a')).toEqual({ count: 1 });
    expect(await adapter.getAsync<string>('kcm_b')).toBe('text');
    expect(adapter.getSizeBytesSync()).toBeGreaterThan(0);
    expect(await adapter.getSizeBytesAsync()).toBeGreaterThan(0);

    expect(adapter.keysSync('kcm_').sort()).toEqual(['kcm_a', 'kcm_b']);
    expect((await adapter.keysAsync('other_')).sort()).toEqual(['other_c']);

    const nowSpy = jest.spyOn(Date, 'now').mockReturnValue(1_000_000);
    adapter.setSync('kcm_ttl', 'ephemeral', { expiresInMs: 250 });
    nowSpy.mockReturnValue(1_001_000);
    expect(adapter.cleanupExpiredSync()).toBe(1);
    expect(adapter.hasSync('kcm_ttl')).toBe(false);

    await adapter.setAsync('kcm_ttl_async', 'temp', { expiresInMs: 250 });
    nowSpy.mockReturnValue(1_002_000);
    expect(await adapter.cleanupExpiredAsync()).toBe(1);

    expect(adapter.removeSync('kcm_a')).toBe(true);
    expect(adapter.getSync('kcm_a')).toBeNull();

    await adapter.clearAsync('kcm_');
    expect(adapter.keysSync()).toEqual(['other_c']);

    await adapter.removeAsync('other_c');
    expect(await adapter.keysAsync()).toEqual([]);

    expect(adapter.setSync('', 'ignored')).toBe(false);
    expect(adapter.getSync('')).toBeNull();
  });
});
