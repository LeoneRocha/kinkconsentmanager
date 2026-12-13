import { APP_ROUTE_URLS } from '../routes';

/**
 * Prefixos de URL das features protegidas por aceite dos Termos de Uso quando o usuário está autenticado.
 * Para expandir a validação a novas features, basta incluir a rota correspondente nesta lista
 * e aplicar `termsAcceptanceGuard` na definição de rotas da feature.
 */
export const TERMS_REQUIRED_ROUTE_URLS = [
  APP_ROUTE_URLS.dashboard,
  APP_ROUTE_URLS.checklist,
  APP_ROUTE_URLS.profile,
] as const;

/**
 * Indica se a URL informada (sem query/hash) exige aceite vigente dos Termos de Uso para usuários autenticados.
 */
export function isTermsRequiredUrl(url: string): boolean {
  const path = (url.split('?')[0] ?? '').split('#')[0] ?? '';
  return TERMS_REQUIRED_ROUTE_URLS.some((route) => path === route || path.startsWith(`${route}/`));
}
