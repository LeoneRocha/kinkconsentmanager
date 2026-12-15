import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { APP_ROUTE_COMMANDS, APP_ROUTE_URLS } from '../routes';
import { AuthService, TERMS_ACCEPTANCE_CONFIG } from '../services';

/**
 * Guard extensível que redireciona usuários autenticados sem aceite vigente dos Termos de Uso
 * para a tela centralizada de aceitação (`/terms/accept`), preservando `returnUrl`.
 * Visitantes anônimos continuam com acesso livre ao fluxo local.
 */
export const termsAcceptanceGuard: CanActivateFn = async (_route, state) => {
  const termsConfig = inject(TERMS_ACCEPTANCE_CONFIG);
  const auth = inject(AuthService);
  const router = inject(Router);

  if (termsConfig.enabled) {
    await auth.waitForSessionReady();
  }

  if (!termsConfig.enabled || !auth.isAuthenticated() || !auth.needsTermsAcceptance()) {
    return true;
  }

  const returnUrl = state?.url && state.url !== APP_ROUTE_URLS.termsAccept ? state.url : undefined;
  return router.createUrlTree([...APP_ROUTE_COMMANDS.termsAccept], {
    queryParams: returnUrl ? { returnUrl } : undefined,
  });
};
