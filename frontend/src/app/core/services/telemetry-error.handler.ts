import { ErrorHandler, Injectable, inject } from '@angular/core';
import {
  CHUNK_RELOAD_STORAGE_KEY,
  ChunkReloadGuard,
  isChunkLoadError,
  reloadOnceOnChunkError,
  wasChunkErrorHandledByRouter,
} from '../utils/chunk-reload.helper';
import { ResilienceService } from './resilience.service';
import { StorageService } from './storage.service';
import { TelemetryService } from './telemetry.service';

/** Cria o guard de reload por chunk sobre o `StorageService` (sessão do navegador). */
export function createStorageChunkReloadGuard(storage: StorageService): ChunkReloadGuard {
  return {
    read: () => storage.convenience.session.getNumber(CHUNK_RELOAD_STORAGE_KEY),
    write: (timestamp) => {
      storage.convenience.session.setNumber(CHUNK_RELOAD_STORAGE_KEY, timestamp);
    },
  };
}

/**
 * ErrorHandler global que encaminha excecoes nao tratadas para `TelemetryService`
 * preservando o log padrao no console sem expor dados do checklist.
 */
@Injectable()
export class TelemetryErrorHandler implements ErrorHandler {
  private readonly telemetry = inject(TelemetryService);
  private readonly storage = inject(StorageService);
  private readonly resilience = inject(ResilienceService);
  private readonly chunkReloadGuard: ChunkReloadGuard = createStorageChunkReloadGuard(this.storage);

  handleError(error: unknown): void {
    this.telemetry.trackException(error);
    console.error(error);
    // Falha de chunk (ex.: deploy novo): recarrega uma única vez; na segunda falha não recarrega.
    if (!wasChunkErrorHandledByRouter(error)) {
      reloadOnceOnChunkError(error, this.chunkReloadGuard);
    }
    // Falhas de chunk têm fluxo próprio (reload único) e não contam como erro grave.
    if (isChunkLoadError(error)) {
      return;
    }
    this.resilience.registerUnhandledError(error);
  }
}
