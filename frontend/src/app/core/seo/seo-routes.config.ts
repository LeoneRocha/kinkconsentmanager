import type { ActivatedRouteSnapshot, Data } from '@angular/router';
import { trimSurroundingSlashes, trimTrailingSlashes } from '../utils/url-path.helpers';
import publicSeoRoutesJson from './public-seo-routes.json';

/** Frequência de atualização aceita pelo protocolo sitemap.org. */
export type SeoChangeFrequency =
  'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never';

/** Idiomas previstos para URLs próprias. Hoje só `pt-BR` é indexado (EN/ES são etapa futura). */
export type SeoLocale = 'pt-BR' | 'en-US' | 'es-ES';

export interface PublicSeoRoute {
  readonly path: string;
  readonly indexable: boolean;
  readonly changefreq: SeoChangeFrequency;
  readonly priority: number;
  readonly titleKey: string;
  readonly descriptionKey: string;
}

export const DEFAULT_SEO_LOCALE: SeoLocale = 'pt-BR';

/** Idiomas com URL própria e indexáveis. Acrescentar `en-US`/`es-ES` só na etapa de hreflang. */
export const ACTIVE_SEO_LOCALES: readonly SeoLocale[] = [DEFAULT_SEO_LOCALE];

/** Prefixo de URL por idioma. O idioma padrão não tem prefixo. */
export const SEO_LOCALE_PATH_PREFIX: Readonly<Record<SeoLocale, string>> = {
  'pt-BR': '',
  'en-US': '/en',
  'es-ES': '/es',
};

export const PUBLIC_SEO_ROUTES: readonly PublicSeoRoute[] = (
  publicSeoRoutesJson as { routes: PublicSeoRoute[] }
).routes;

/** Remove barras finais e espaços da URL base (`https://site.com/` -> `https://site.com`). */
export function normalizeSiteUrl(siteUrl: string): string {
  return trimTrailingSlashes(siteUrl.trim());
}

/** Normaliza o caminho para começar com `/` e não terminar com `/` (exceto a raiz). */
export function normalizePath(path: string): string {
  const trimmed = trimSurroundingSlashes(path.trim());
  return trimmed ? `/${trimmed}` : '/';
}

/** Caminho com prefixo de idioma, p.ex. `localizedPath('/about', 'en-US')` -> `/en/about`. */
export function localizedPath(path: string, locale: SeoLocale = DEFAULT_SEO_LOCALE): string {
  const normalized = normalizePath(path);
  const prefix = SEO_LOCALE_PATH_PREFIX[locale];
  if (!prefix) {
    return normalized;
  }
  return normalized === '/' ? prefix : `${prefix}${normalized}`;
}

/** URL absoluta de uma rota (canonical, `og:url` e `<loc>` do sitemap). */
export function absoluteUrl(
  siteUrl: string,
  path: string,
  locale: SeoLocale = DEFAULT_SEO_LOCALE,
): string {
  const base = normalizeSiteUrl(siteUrl);
  const localized = localizedPath(path, locale);
  return localized === '/' ? `${base}/` : `${base}${localized}`;
}

/** `true` se o caminho está na lista pública com `indexable: true`. */
export function isIndexable(
  path: string,
  routes: readonly PublicSeoRoute[] = PUBLIC_SEO_ROUTES,
): boolean {
  const normalized = normalizePath(path);
  return routes.some((route) => route.indexable && normalizePath(route.path) === normalized);
}

/** Chave de `Route.data` que carrega as informações de SEO da rota. */
export const SEO_ROUTE_DATA_KEY = 'seo';

/** Informações de SEO anexadas a `Route.data.seo`. */
export interface RouteSeoData {
  readonly indexable: boolean;
  /** Caminho canônico (rotas indexáveis); aliases como `/privacidade` apontam para `/privacy`. */
  readonly path?: string;
  /** Chave i18n (namespace `ui`) do title localizado. */
  readonly titleKey?: string;
  /** Chave i18n (namespace `ui`) da description localizada. */
  readonly descriptionKey?: string;
}

/** `data` para rotas que não devem ser indexadas (login, painel, preenchimento, exportação etc.). */
export const NOINDEX_ROUTE_DATA: Data = { [SEO_ROUTE_DATA_KEY]: { indexable: false } };

/**
 * `data` de uma rota indexável, gerado a partir de `public-seo-routes.json` (fonte única).
 * Falha cedo se o caminho não estiver na lista, para impedir divergência entre rotas e sitemap.
 */
export function indexableRouteData(
  path: string,
  routes: readonly PublicSeoRoute[] = PUBLIC_SEO_ROUTES,
): Data {
  const normalized = normalizePath(path);
  const route = routes.find((r) => r.indexable && normalizePath(r.path) === normalized);
  if (!route) {
    throw new Error(`Route "${path}" is not an indexable public SEO route.`);
  }
  const seo: RouteSeoData = {
    indexable: true,
    path: normalizePath(route.path),
    titleKey: route.titleKey,
    descriptionKey: route.descriptionKey,
  };
  return { [SEO_ROUTE_DATA_KEY]: seo };
}

/**
 * Procura o `data.seo` mais específico da árvore ativa (da raiz à folha). Não depende da herança de `data`
 * do roteador, então rotas-pai marcadas como `noindex` valem para filhas sem marcação própria.
 */
export function findRouteSeo(snapshot: ActivatedRouteSnapshot): RouteSeoData | null {
  let current: ActivatedRouteSnapshot | null = snapshot;
  let found: RouteSeoData | null = null;
  while (current) {
    const own = current.routeConfig?.data?.[SEO_ROUTE_DATA_KEY] as RouteSeoData | undefined;
    if (own) {
      found = own;
    }
    current = current.firstChild;
  }
  return found;
}

/** Caminho (sem query nem hash) de uma URL do roteador. */
export function pathFromUrl(url: string): string {
  return normalizePath(url.split(/[?#]/)[0] ?? '/');
}
