import { inject } from '@angular/core';
import { NavigationError } from '@angular/router';
import { reloadToUrlOnceOnChunkError } from '../utils/chunk-reload.helper';
import { StorageService } from './storage.service';
import { createStorageChunkReloadGuard } from './telemetry-error.handler';

/**
 * Handler de `withNavigationErrorHandler`: em falha de chunk numa navegação recarrega uma única vez
 * direto na URL pretendida (`NavigationError.url`), para a rota abrir após o reload. O erro segue para o
 * `ErrorHandler` (log único), que não recarrega de novo. Deve rodar em contexto de injeção.
 */
export function handleChunkNavigationError(
  navigationError: NavigationError,
  assign?: (target: string) => void,
): void {
  const guard = createStorageChunkReloadGuard(inject(StorageService));
  reloadToUrlOnceOnChunkError(navigationError.error, navigationError.url, guard, assign);
}
