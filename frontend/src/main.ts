import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app.component';
import {
  createSessionStorageChunkReloadGuard,
  reloadOnceOnChunkError,
} from './app/core/utils/chunk-reload.helper';

bootstrapApplication(App, appConfig).catch((err: unknown) => {
  console.error(err);
  // Falha de chunk no boot: recarrega uma única vez (flag em sessionStorage; a DI ainda não existe aqui).
  const reloaded = reloadOnceOnChunkError(
    err,
    createSessionStorageChunkReloadGuard(globalThis.sessionStorage),
  );
  if (!reloaded) {
    // Sem novo reload: para o spinner inicial para não girar para sempre.
    document.querySelector('.kcm-boot-loader')?.classList.add('kcm-boot-loader--failed');
  }
});
