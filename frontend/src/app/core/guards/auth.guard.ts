import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { APP_ROUTE_COMMANDS } from '../routes';
import { AuthService } from '../services';

/**
 * Protege rotas autenticadas: aguarda `sessionReady` (com timeout) e redireciona para `/signin` quando não há sessão válida.
 */
export const authGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  await auth.waitForSessionReady();

  if (auth.isAuthenticated()) {
    return true;
  }

  return router.createUrlTree(APP_ROUTE_COMMANDS.signin);
};
