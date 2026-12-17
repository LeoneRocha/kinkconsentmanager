/**
 * Gera `public/sitemap.xml` e `public/robots.txt` no build a partir de
 * `src/app/core/seo/public-seo-routes.json` (fonte única, compartilhada com o app).
 *
 * siteUrl: KCM_SITE_URL (validada) ou, na falta, o `siteUrl` de `environment.prod.ts`.
 * robots.txt NÃO usa Disallow: rotas privadas recebem `noindex` por meta (B3) e o
 * Disallow impediria o Google de ler essa meta.
 */
const fs = require('fs');
const path = require('path');
const { normalizeSiteUrl, readSiteUrlFromContent } = require('./site-url-config-updater');

const ROUTES_JSON_PATH = path.resolve(__dirname, '../src/app/core/seo/public-seo-routes.json');
const PROD_ENV_PATH = path.resolve(__dirname, '../src/environments/environment.prod.ts');
const PUBLIC_DIR = path.resolve(__dirname, '../public');

/** Idiomas com URL própria. Hoje só pt-BR (sem prefixo); `/en` e `/es` são etapa futura (P2). */
const ACTIVE_LOCALE_PREFIXES = [''];

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function normalizePath(routePath) {
  const trimmed = String(routePath).trim().replace(/^\/+/, '').replace(/\/+$/, '');
  return trimmed ? `/${trimmed}` : '/';
}

function absoluteUrl(siteUrl, routePath, prefix = '') {
  const normalized = normalizePath(routePath);
  const localized = normalized === '/' ? prefix || '/' : `${prefix}${normalized}`;
  return `${siteUrl}${localized}`;
}

function resolveSiteUrl(envValue = process.env.KCM_SITE_URL, prodEnvPath = PROD_ENV_PATH) {
  const fromEnv = normalizeSiteUrl(envValue);
  if (fromEnv) {
    return fromEnv;
  }
  if (fromEnv === null) {
    console.warn('KCM_SITE_URL inválida; usando siteUrl de environment.prod.ts');
  }
  if (!fs.existsSync(prodEnvPath)) {
    throw new Error('siteUrl indisponível: defina KCM_SITE_URL ou environment.prod.ts');
  }
  const fromFile = normalizeSiteUrl(readSiteUrlFromContent(fs.readFileSync(prodEnvPath, 'utf8')));
  if (!fromFile) {
    throw new Error('siteUrl inválida ou ausente em environment.prod.ts');
  }
  return fromFile;
}

function toDateOnly(date) {
  return date.toISOString().slice(0, 10);
}

function buildSitemapXml(routes, siteUrl, lastmod) {
  const entries = [];
  for (const route of routes.filter((item) => item.indexable)) {
    for (const prefix of ACTIVE_LOCALE_PREFIXES) {
      entries.push(
        [
          '  <url>',
          `    <loc>${escapeXml(absoluteUrl(siteUrl, route.path, prefix))}</loc>`,
          `    <lastmod>${lastmod}</lastmod>`,
          `    <changefreq>${route.changefreq}</changefreq>`,
          `    <priority>${Number(route.priority).toFixed(1)}</priority>`,
          '  </url>',
        ].join('\n'),
      );
    }
  }
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries,
    '</urlset>',
    '',
  ].join('\n');
}

function buildRobotsTxt(siteUrl) {
  return ['User-agent: *', 'Allow: /', `Sitemap: ${siteUrl}/sitemap.xml`, ''].join('\n');
}

function generateSeoFiles(options = {}) {
  const routesPath = options.routesPath ?? ROUTES_JSON_PATH;
  const outputDir = options.outputDir ?? PUBLIC_DIR;
  const siteUrl = options.siteUrl ?? resolveSiteUrl();
  const now = options.now ?? new Date();

  const { routes } = JSON.parse(fs.readFileSync(routesPath, 'utf8'));
  const sitemap = buildSitemapXml(routes, siteUrl, toDateOnly(now));
  const robots = buildRobotsTxt(siteUrl);

  fs.mkdirSync(outputDir, { recursive: true });
  fs.writeFileSync(path.join(outputDir, 'sitemap.xml'), sitemap, 'utf8');
  fs.writeFileSync(path.join(outputDir, 'robots.txt'), robots, 'utf8');
  console.log(`sitemap.xml e robots.txt gerados para ${siteUrl}`);
  return { siteUrl, sitemap, robots };
}

module.exports = {
  buildSitemapXml,
  buildRobotsTxt,
  resolveSiteUrl,
  generateSeoFiles,
};

if (require.main === module) {
  generateSeoFiles();
}
