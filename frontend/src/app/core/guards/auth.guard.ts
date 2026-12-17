import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { APP_ROUTE_COMMANDS } from '../routes';
import { AuthService } from '../services';
import { sanitizeReturnUrl } from '../utils/return-url.helper';

/**
 * Protege rotas autenticadas: aguarda `sessionReady` (com timeout) e redireciona para `/signin` quando não há sessão válida.
 */
export const authGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  await auth.waitForSessionReady();

  if (auth.isAuthenticated()) {
    return true;
  }

  const returnUrl = sanitizeReturnUrl(state.url);
  return router.createUrlTree(
    APP_ROUTE_COMMANDS.signin,
    returnUrl ? { queryParams: { returnUrl } } : undefined,
  );
};
