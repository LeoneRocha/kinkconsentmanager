import {
  CHUNK_RELOAD_WINDOW_MS,
  ChunkReloadGuard,
  createSessionStorageChunkReloadGuard,
  isChunkLoadError,
  reloadOnceOnChunkError,
} from './chunk-reload.helper';

describe('chunk-reload.helper', () => {
  function createGuard(initial: number | null = null): ChunkReloadGuard & { value: number | null } {
    const state = { value: initial };
    return {
      get value() {
        return state.value;
      },
      read: () => state.value,
      write: (ts: number) => {
        state.value = ts;
        return true;
      },
    } as ChunkReloadGuard & { value: number | null };
  }

  const chunkError = new TypeError('Failed to fetch dynamically imported module: /chunk-ABC.js');

  // Cenário: Erro de import dinâmico e nenhum reload anterior.
  // Objetivo: Recarregar exatamente uma vez e registrar o instante.
  it('should reload once on the first chunk load failure', () => {
    const guard = createGuard();
    const reload = jest.fn();

    const result = reloadOnceOnChunkError(chunkError, guard, reload, 1000);

    expect(result).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(guard.read()).toBe(1000);
  });

  // Cenário: Segunda falha de chunk logo após o reload.
  // Objetivo: Não recarregar de novo (evita loop).
  it('should not reload again on the second failure inside the window', () => {
    const guard = createGuard(1000);
    const reload = jest.fn();

    const result = reloadOnceOnChunkError(
      chunkError,
      guard,
      reload,
      1000 + CHUNK_RELOAD_WINDOW_MS - 1,
    );

    expect(result).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });

  // Cenário: Nova falha de chunk depois da janela (outro deploy).
  // Objetivo: Permitir um novo reload.
  it('should reload again after the window has passed', () => {
    const guard = createGuard(1000);
    const reload = jest.fn();

    const result = reloadOnceOnChunkError(chunkError, guard, reload, 1000 + CHUNK_RELOAD_WINDOW_MS);

    expect(result).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  // Cenário: Erro comum que não é de chunk.
  // Objetivo: Ignorar sem recarregar.
  it('should ignore errors that are not chunk load errors', () => {
    const reload = jest.fn();

    expect(isChunkLoadError(new Error('boom'))).toBe(false);
    expect(isChunkLoadError('Failed to fetch dynamically imported module')).toBe(false);
    expect(reloadOnceOnChunkError(new Error('boom'), createGuard(), reload)).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });

  // Cenário: Erro com name ChunkLoadError.
  // Objetivo: Ser reconhecido pelo nome.
  it('should recognize ChunkLoadError by name', () => {
    const error = new Error('x');
    error.name = 'ChunkLoadError';

    expect(isChunkLoadError(error)).toBe(true);
  });

  // Cenário: Guard sobre sessionStorage, inclusive com storage que lança exceção.
  // Objetivo: Persistir o instante e tolerar falhas de acesso.
  it('should persist the timestamp in sessionStorage and tolerate storage failures', () => {
    sessionStorage.clear();
    const guard = createSessionStorageChunkReloadGuard(sessionStorage);
    expect(guard.read()).toBeNull();

    guard.write(1234);
    expect(guard.read()).toBe(1234);

    const broken = createSessionStorageChunkReloadGuard({
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('denied');
      },
    });
    expect(broken.read()).toBeNull();
    expect(() => broken.write(1)).not.toThrow();
  });

  // Cenário: gravação da trava falha (storage cheio, bloqueado ou setItem lançando).
  // Objetivo: write devolve false e o reload é suprimido, evitando loop sem trava.
  it('should return false from write and not reload when the guard cannot persist', () => {
    const reload = jest.fn();
    const failing: ChunkReloadGuard = { read: () => null, write: () => false };
    const throwing = createSessionStorageChunkReloadGuard({
      getItem: () => null,
      setItem: () => {
        throw new Error('quota');
      },
    });

    expect(throwing.write(1)).toBe(false);
    expect(reloadOnceOnChunkError(chunkError, failing, reload, 1000)).toBe(false);
    expect(reloadOnceOnChunkError(chunkError, throwing, reload, 1000)).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });

  // Cenário: sessionStorage ausente (null ou undefined).
  // Objetivo: guard lê null, grava false e nunca recarrega.
  it('should build a closed guard when storage is null or undefined', () => {
    const reload = jest.fn();

    for (const storage of [null, undefined]) {
      const guard = createSessionStorageChunkReloadGuard(storage);
      expect(guard.read()).toBeNull();
      expect(guard.write(1)).toBe(false);
      expect(reloadOnceOnChunkError(chunkError, guard, reload, 1000)).toBe(false);
    }
    expect(reload).not.toHaveBeenCalled();
  });
});
