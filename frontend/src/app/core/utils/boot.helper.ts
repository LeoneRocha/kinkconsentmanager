import {
  ChunkReloadGuard,
  createSessionStorageChunkReloadGuard,
  reloadOnceOnChunkError,
} from './chunk-reload.helper';

/** Parâmetro de URL usado pelo `boot-watchdog.v1.js` no reload de recuperação. */
export const BOOT_RETRY_PARAM = 'kcm_boot_retry';

const BOOT_LOADER_SELECTOR = '.kcm-boot-loader';
const BOOT_FAILED_CLASS = 'kcm-boot-loader--failed';

/** Guard que nunca permite reload: usado quando o `sessionStorage` nem pode ser obtido (falha fechada). */
const CLOSED_GUARD: ChunkReloadGuard = { read: () => null, write: () => false };

/** Remove só o marcador `kcm_boot_retry` da URL (sem recarregar), preservando path, demais params e hash. */
export function clearBootRetryMarker(win: Window): void {
  try {
    const url = new URL(win.location.href);
    if (!url.searchParams.has(BOOT_RETRY_PARAM)) {
      return;
    }
    url.searchParams.delete(BOOT_RETRY_PARAM);
    win.history.replaceState(win.history.state, '', url.pathname + url.search + url.hash);
  } catch {
    // sem history/URL: o marcador fica, o que é inofensivo.
  }
}

function resolveGuard(win: Window): ChunkReloadGuard {
  try {
    return createSessionStorageChunkReloadGuard(win.sessionStorage);
  } catch {
    return CLOSED_GUARD;
  }
}

/**
 * Falha no `bootstrapApplication`: tenta um único reload se for falha de chunk; caso contrário (ou se algo lançar),
 * exibe o painel de falha do splash para não girar para sempre.
 */
export function handleBootstrapFailure(err: unknown, win: Window, doc: Document): void {
  let reloaded = false;
  try {
    reloaded = reloadOnceOnChunkError(err, resolveGuard(win), () => win.location.reload());
  } finally {
    if (!reloaded) {
      doc.querySelector(BOOT_LOADER_SELECTOR)?.classList.add(BOOT_FAILED_CLASS);
    }
  }
}
