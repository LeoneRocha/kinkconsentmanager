/** Chave (sessionStorage) com o instante do último reload automático por falha de chunk. */
export const CHUNK_RELOAD_STORAGE_KEY = 'kcm_chunk_reload_at_v1';

/** Janela (ms) em que um novo reload automático é suprimido, evitando loop quando o chunk segue indisponível. */
export const CHUNK_RELOAD_WINDOW_MS = 60_000;

const CHUNK_ERROR_PATTERNS: readonly RegExp[] = [
  /Failed to fetch dynamically imported module/i,
  /Importing a module script failed/i,
  /error loading dynamically imported module/i,
  /Loading chunk [\w-]+ failed/i,
];

/** Armazena o instante do último reload automático (sessão do navegador). */
export interface ChunkReloadGuard {
  read(): number | null;
  /** Retorna `true` só se o instante foi gravado; sem gravação o reload é suprimido (falha fechada). */
  write(timestamp: number): boolean;
}

/**
 * Indica se o erro veio de falha ao carregar um chunk/módulo dinâmico (deploy novo removeu o arquivo antigo, rede caiu etc.).
 */
export function isChunkLoadError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }
  return (
    error.name === 'ChunkLoadError' || CHUNK_ERROR_PATTERNS.some((p) => p.test(error.message ?? ''))
  );
}

/**
 * Recarrega a página **uma única vez** (por janela de `CHUNK_RELOAD_WINDOW_MS`) quando o erro é de carregamento de chunk.
 * Na segunda falha dentro da janela não recarrega, o que evita loop infinito. Retorna `true` se disparou o reload.
 */
export function reloadOnceOnChunkError(
  error: unknown,
  guard: ChunkReloadGuard,
  reload: () => void = () => globalThis.location.reload(),
  now: number = Date.now(),
): boolean {
  if (!isChunkLoadError(error)) {
    return false;
  }
  const last = guard.read();
  if (last !== null && now - last < CHUNK_RELOAD_WINDOW_MS) {
    return false;
  }
  if (!guard.write(now)) {
    return false;
  }
  reload();
  return true;
}

const handledByRouter = new WeakSet<object>();

/** Indica se o erro já foi tratado pelo handler de navegação (o `ErrorHandler` não deve recarregar de novo). */
export function wasChunkErrorHandledByRouter(error: unknown): boolean {
  return typeof error === 'object' && error !== null && handledByRouter.has(error);
}

/**
 * Trata a falha de chunk durante a navegação: recarrega **uma vez** na URL pretendida (`url`), de modo que a rota
 * abra após o reload em vez de o router desfazer a URL. Marca o erro como tratado e mantém a trava contra loop.
 */
export function reloadToUrlOnceOnChunkError(
  error: unknown,
  url: string,
  guard: ChunkReloadGuard,
  assign: (target: string) => void = (target) => globalThis.location.assign(target),
  now: number = Date.now(),
): boolean {
  if (!isChunkLoadError(error)) {
    return false;
  }
  handledByRouter.add(error as object);
  return reloadOnceOnChunkError(error, guard, () => assign(url), now);
}

/**
 * Guard baseado em `sessionStorage` para uso antes da DI existir (falha no `bootstrapApplication`).
 * Erro de leitura é "sem registro anterior"; erro de gravação (ou storage ausente) devolve `false` e impede o reload.
 */
export function createSessionStorageChunkReloadGuard(
  storage: Pick<Storage, 'getItem' | 'setItem'> | null | undefined,
): ChunkReloadGuard {
  if (!storage) {
    return { read: () => null, write: () => false };
  }
  return {
    read: () => {
      try {
        const raw = Number(storage.getItem(CHUNK_RELOAD_STORAGE_KEY));
        return Number.isFinite(raw) && raw > 0 ? raw : null;
      } catch {
        return null;
      }
    },
    write: (timestamp) => {
      try {
        storage.setItem(CHUNK_RELOAD_STORAGE_KEY, String(timestamp));
        return true;
      } catch {
        // storage indisponível: sem registro não há trava, então não recarrega.
        return false;
      }
    },
  };
}
