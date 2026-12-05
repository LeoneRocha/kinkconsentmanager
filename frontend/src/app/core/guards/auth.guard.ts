import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { APP_ROUTE_COMMANDS } from '../routes';
import { AuthService } from '../services';

/**
 * Protege rotas autenticadas: redireciona para `/signin` quando não há sessão válida.
 */
export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (auth.isAuthenticated()) {
    return true;
  }

  return router.createUrlTree(APP_ROUTE_COMMANDS.signin);
};
