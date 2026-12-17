import { inject } from '@angular/core';
import {
  ActivatedRouteSnapshot,
  CanActivateFn,
  Router,
  RouterStateSnapshot,
} from '@angular/router';
import { AppRole } from '../models';
import { APP_ROUTE_COMMANDS } from '../routes';
import { AuthService } from '../services';

/**
 * Restringe a rota aos papéis de `route.data.roles`. É apenas UX: a autorização real é sempre do backend.
 * Sem sessão vai para `/signin` (com `returnUrl`); sem o papel exigido vai para `/forbidden`.
 */
export const roleGuard: CanActivateFn = async (
  route: ActivatedRouteSnapshot,
  state: RouterStateSnapshot,
) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  await auth.waitForSessionReady();

  if (!auth.isAuthenticated()) {
    return router.createUrlTree(APP_ROUTE_COMMANDS.signin, {
      queryParams: { returnUrl: state.url },
    });
  }

  const required = (route.data['roles'] as readonly AppRole[] | undefined) ?? [];
  if (auth.hasAnyRole(...required)) {
    return true;
  }

  return router.createUrlTree(APP_ROUTE_COMMANDS.forbidden);
};
