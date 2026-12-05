import { APP_ROUTE_URLS } from '../routes';

/**
 * Prefixos de URL que exigem sessão autenticada (espelha `canActivate: [authGuard]`).
 */
export const AUTH_REQUIRED_ROUTE_URLS = [APP_ROUTE_URLS.profile] as const;

/**
 * Indica se a URL atual (path sem query/hash) exige autenticação.
 */
export function isAuthRequiredUrl(url: string): boolean {
  const path = (url.split('?')[0] ?? '').split('#')[0] ?? '';
  return AUTH_REQUIRED_ROUTE_URLS.some(
    (route) => path === route || path.startsWith(`${route}/`),
  );
}
