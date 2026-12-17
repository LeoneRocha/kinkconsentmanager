import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app.component';
import { clearBootRetryMarker, handleBootstrapFailure } from './app/core/utils/boot.helper';

bootstrapApplication(App, appConfig)
  .then(() => clearBootRetryMarker(globalThis as unknown as Window))
  .catch((err: unknown) => {
    console.error(err);
    handleBootstrapFailure(err, globalThis as unknown as Window, document);
  });
