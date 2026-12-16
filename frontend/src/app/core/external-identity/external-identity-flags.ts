import { InjectionToken } from '@angular/core';
import { environment } from '../../../environments/environment';

/** Permite vincular mais de uma forma de login (provedor) na mesma conta. Desligado por padrão. */
export const MULTIPLE_EXTERNAL_LINKS_ENABLED = new InjectionToken<boolean>(
  'MULTIPLE_EXTERNAL_LINKS_ENABLED',
  {
    providedIn: 'root',
    factory: () => environment.externalIdentity.multipleLinks.enabled === true,
  },
);
