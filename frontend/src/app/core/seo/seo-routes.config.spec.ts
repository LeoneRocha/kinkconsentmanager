import { APP_ROUTE_URLS } from '../routes';
import publicSeoRoutesJson from './public-seo-routes.json';
import {
  absoluteUrl,
  isIndexable,
  localizedPath,
  normalizePath,
  normalizeSiteUrl,
  PUBLIC_SEO_ROUTES,
} from './seo-routes.config';

/** Rotas privadas ou sem valor de indexação que jamais podem entrar na lista pública. */
const DENIED_PATH_PREFIXES = [
  '/explore',
  '/dashboard',
  '/profile',
  '/signin',
  '/sign_up',
  '/auth',
  '/support',
  '/terms/accept',
  '/forbidden',
  '/error',
  '/checklist/fill',
  '/checklist/export',
  '/checklist/shared',
  '/privacidade',
  '/termos',
];

describe('seo-routes.config', () => {
  // Cenário: URL base com barra final e espaços.
  // Objetivo: devolver a URL sem barra final.
  it('should normalize site url removing trailing slashes', () => {
    expect(normalizeSiteUrl(' https://kinkconsentmanager.com/ ')).toBe(
      'https://kinkconsentmanager.com',
    );
    expect(normalizeSiteUrl('http://localhost:4200')).toBe('http://localhost:4200');
  });

  // Cenário: caminhos com e sem barras.
  // Objetivo: sempre começar com "/" e não terminar com "/", exceto a raiz.
  it('should normalize paths', () => {
    expect(normalizePath('about/')).toBe('/about');
    expect(normalizePath('')).toBe('/');
    expect(normalizePath('/')).toBe('/');
  });

  // Cenário: montagem de URL absoluta no idioma padrão e em idioma futuro.
  // Objetivo: pt-BR sem prefixo; en-US com /en.
  it('should build absolute urls with optional locale prefix', () => {
    expect(absoluteUrl('https://x.com/', '/')).toBe('https://x.com/');
    expect(absoluteUrl('https://x.com', 'about')).toBe('https://x.com/about');
    expect(absoluteUrl('https://x.com', '/about', 'en-US')).toBe('https://x.com/en/about');
    expect(localizedPath('/', 'es-ES')).toBe('/es');
  });

  // Cenário: consulta de indexabilidade.
  // Objetivo: rota listada é indexável; rota privada e aliases não são.
  it('should report indexability from the public list', () => {
    expect(isIndexable('/about')).toBe(true);
    expect(isIndexable('/')).toBe(true);
    expect(isIndexable('/explore')).toBe(false);
    expect(isIndexable('/privacidade')).toBe(false);
  });

  // Cenário: lista pública carregada do JSON.
  // Objetivo: nenhuma rota privada na lista (lista negada explícita).
  it('should not contain private routes', () => {
    for (const route of PUBLIC_SEO_ROUTES) {
      const denied = DENIED_PATH_PREFIXES.some(
        (prefix) => route.path === prefix || route.path.startsWith(`${prefix}/`),
      );
      expect(denied).toBe(false);
    }
  });

  // Cenário: contrato do JSON.
  // Objetivo: campos obrigatórios, prioridade válida e caminhos únicos.
  it('should have a valid and unique contract per route', () => {
    const paths = PUBLIC_SEO_ROUTES.map((route) => route.path);
    expect(new Set(paths).size).toBe(paths.length);
    for (const route of PUBLIC_SEO_ROUTES) {
      expect(route.path.startsWith('/')).toBe(true);
      expect(route.priority).toBeGreaterThanOrEqual(0);
      expect(route.priority).toBeLessThanOrEqual(1);
      expect(route.titleKey).toBeTruthy();
      expect(route.descriptionKey).toBeTruthy();
    }
    expect(publicSeoRoutesJson.routes).toHaveLength(PUBLIC_SEO_ROUTES.length);
  });

  // Cenário: rotas do JSON versus o router da aplicação.
  // Objetivo: toda rota do JSON existe em APP_ROUTE_URLS.
  it('should only list routes that exist in APP_ROUTE_URLS', () => {
    const known = new Set<string>(Object.values(APP_ROUTE_URLS));
    for (const route of PUBLIC_SEO_ROUTES) {
      expect(known.has(route.path)).toBe(true);
    }
  });
});
