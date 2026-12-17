import { readFileSync } from 'fs';
import { join } from 'path';

interface SwaRoute {
  route: string;
  headers?: Record<string, string>;
  allowedRoles?: string[];
}

describe('staticwebapp.config.json', () => {
  const config = JSON.parse(
    readFileSync(join(__dirname, '..', '..', 'public', 'staticwebapp.config.json'), 'utf-8'),
  ) as {
    routes: SwaRoute[];
    navigationFallback: { rewrite: string; exclude: string[] };
  };
  const paths = config.routes.map((r) => r.route);
  const extensionRoute = paths.find((p) => p.startsWith('/*.{')) ?? '';

  // Cenário: catch-all do HTML das rotas SPA.
  // Objetivo: `/*` é a última rota e envia no-store, para o HTML de /dashboard não ficar em cache.
  it('should end with a no-store catch-all route', () => {
    const last = config.routes[config.routes.length - 1];

    expect(last.route).toBe('/*');
    expect(last.headers?.['Cache-Control']).toContain('no-store');
  });

  // Cenário: arquivos estáticos e assets.
  // Objetivo: rotas de /assets/* e de extensões vêm antes do catch-all, e os arquivos por extensão não recebem header.
  it('should place assets and extension routes before the catch-all', () => {
    const catchAll = paths.indexOf('/*');

    expect(paths.indexOf('/assets/*')).toBeGreaterThan(-1);
    expect(paths.indexOf('/assets/*')).toBeLessThan(catchAll);
    expect(extensionRoute).toContain('js');
    expect(paths.indexOf(extensionRoute)).toBeLessThan(catchAll);
    expect(paths.indexOf('/media/*')).toBeLessThan(catchAll);
    for (const route of [extensionRoute, '/media/*']) {
      const entry = config.routes.find((r) => r.route === route);
      expect(entry?.headers).toBeUndefined();
      expect(entry?.allowedRoles).toEqual(['anonymous']);
    }
    expect(config.routes.find((r) => r.route === '/assets/*')?.headers?.['Cache-Control']).toBe(
      'no-cache',
    );
  });

  // Cenário: 404 de .js herdando header de cache.
  // Objetivo: nenhuma rota usa immutable nem max-age longo.
  it('should not declare immutable or long-lived cache on any route', () => {
    for (const route of config.routes) {
      const value = route.headers?.['Cache-Control'] ?? '';
      expect(value).not.toContain('immutable');
      expect(value).not.toMatch(/max-age=(\d{5,})/);
    }
  });

  // Cenário: rotas e fallback já existentes.
  // Objetivo: manter sitemap, robots, index.html e o navigationFallback intactos.
  it('should keep sitemap, robots, index and the navigation fallback', () => {
    expect(paths).toEqual(expect.arrayContaining(['/sitemap.xml', '/robots.txt', '/index.html']));
    expect(config.navigationFallback.rewrite).toBe('/index.html');
    expect(config.navigationFallback.exclude).toEqual([
      '/assets/*',
      '/*.{css,scss,js,mjs,map,ico,png,jpg,jpeg,gif,svg,webp,woff,woff2,ttf,eot,otf,json,txt,xml,webmanifest}',
    ]);
  });
});
