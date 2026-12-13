import { InjectionToken } from '@angular/core';
import { AppTermsAcceptanceConfig, environment } from '../../../environments/environment';

/**
 * Token global que controla se a aceitação dos Termos de Uso está ativa e qual versão vigente
 * deve ser registrada junto à API. Configurável via `environment.termsAcceptance`.
 */
export const TERMS_ACCEPTANCE_CONFIG = new InjectionToken<AppTermsAcceptanceConfig>(
  'TERMS_ACCEPTANCE_CONFIG',
  {
    providedIn: 'root',
    factory: () => environment.termsAcceptance,
  },
);
