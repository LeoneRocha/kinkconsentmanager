import fs from 'fs';
import os from 'os';
import path from 'path';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const siteUrlUpdater = require('../../../../scripts/site-url-config-updater.js') as {
  normalizeSiteUrl: (value: string) => string | null;
  applySiteUrlContent: (
    content: string,
    value: string,
  ) => { content: string; updated: boolean; invalid: boolean };
};
// eslint-disable-next-line @typescript-eslint/no-require-imports
const generator = require('../../../../scripts/seo-files-generator.js') as {
  generateSeoFiles: (options: Record<string, unknown>) => {
    sitemap: string;
    robots: string;
  };
  resolveSiteUrl: (envValue: string | undefined, prodEnvPath: string) => string;
};

const SITE = 'https://kinkconsentmanager.com';
const PRIVATE_SEGMENTS = [
  'explore',
  'dashboard',
  'profile',
  'signin',
  'sign_up',
  'auth/',
  'support',
  'terms/accept',
  'forbidden',
  'error',
  'checklist/',
  'privacidade',
  'termos',
];

describe('site-url-config-updater', () => {
  // Cenário: valores válidos e inválidos de KCM_SITE_URL.
  // Objetivo: exigir https (http só em localhost), sem barra final, sem path.
  it('should normalize and validate the site url', () => {
    expect(siteUrlUpdater.normalizeSiteUrl('https://site.com/')).toBe('https://site.com');
    expect(siteUrlUpdater.normalizeSiteUrl('http://localhost:4200/')).toBe('http://localhost:4200');
    expect(siteUrlUpdater.normalizeSiteUrl('')).toBe('');
    expect(siteUrlUpdater.normalizeSiteUrl('http://site.com')).toBeNull();
    expect(siteUrlUpdater.normalizeSiteUrl('https://site.com/path')).toBeNull();
    expect(siteUrlUpdater.normalizeSiteUrl('not a url')).toBeNull();
  });

  // Cenário: environment com siteUrl.
  // Objetivo: substituir o valor quando válido e preservar quando inválido.
  it('should rewrite siteUrl in environment content', () => {
    const content = "export const environment = { siteUrl: 'http://old.local' };";

    const ok = siteUrlUpdater.applySiteUrlContent(content, 'https://new.com');
    const bad = siteUrlUpdater.applySiteUrlContent(content, 'http://new.com');

    expect(ok.content).toContain("siteUrl: 'https://new.com'");
    expect(ok.updated).toBe(true);
    expect(bad.invalid).toBe(true);
    expect(bad.content).toBe(content);
  });
});

describe('seo-files-generator', () => {
  let outputDir: string;

  beforeEach(() => {
    outputDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kcm-seo-'));
  });

  afterEach(() => {
    fs.rmSync(outputDir, { recursive: true, force: true });
    jest.restoreAllMocks();
  });

  // Cenário: geração com siteUrl e data fixas.
  // Objetivo: sitemap com <loc> absoluto, lastmod, changefreq e sem rotas privadas.
  it('should generate a valid sitemap with absolute urls and no private routes', () => {
    jest.spyOn(console, 'log').mockImplementation(() => undefined);

    const { sitemap } = generator.generateSeoFiles({
      outputDir,
      siteUrl: SITE,
      now: new Date('2026-12-16T10:00:00Z'),
    });

    expect(sitemap.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(sitemap).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    expect(sitemap).toContain(`<loc>${SITE}/</loc>`);
    expect(sitemap).toContain(`<loc>${SITE}/about</loc>`);
    expect(sitemap).toContain('<lastmod>2026-12-16</lastmod>');
    expect(sitemap).toContain('<changefreq>weekly</changefreq>');
    expect(sitemap).toContain('<priority>1.0</priority>');
    expect(sitemap.match(/<url>/g)?.length).toBe(sitemap.match(/<\/url>/g)?.length);
    for (const segment of PRIVATE_SEGMENTS) {
      expect(sitemap).not.toContain(`${SITE}/${segment}`);
    }
    expect(fs.readFileSync(path.join(outputDir, 'sitemap.xml'), 'utf8')).toBe(sitemap);
  });

  // Cenário: geração do robots.txt.
  // Objetivo: ter Sitemap: absoluto e nenhum Disallow.
  it('should generate robots.txt with Sitemap line and no Disallow', () => {
    jest.spyOn(console, 'log').mockImplementation(() => undefined);

    const { robots } = generator.generateSeoFiles({ outputDir, siteUrl: SITE });

    expect(robots).toContain('User-agent: *');
    expect(robots).toContain('Allow: /');
    expect(robots).toContain(`Sitemap: ${SITE}/sitemap.xml`);
    expect(robots).not.toContain('Disallow');
  });

  // Cenário: siteUrl vinda do KCM_SITE_URL versus do environment.prod.ts.
  // Objetivo: variável válida vence; sem ela usa o arquivo.
  it('should resolve the site url from env var or prod environment file', () => {
    const envFile = path.join(outputDir, 'environment.prod.ts');
    fs.writeFileSync(envFile, "export const environment = { siteUrl: 'https://prod.example' };");

    expect(generator.resolveSiteUrl('https://override.example/', envFile)).toBe(
      'https://override.example',
    );
    expect(generator.resolveSiteUrl(undefined, envFile)).toBe('https://prod.example');
  });

  // Cenário: staticwebapp.config.json do host SWA.
  // Objetivo: xml no exclude do navigationFallback e mimeType application/xml.
  it('should keep xml out of the SWA navigation fallback', () => {
    const config = JSON.parse(
      fs.readFileSync(
        path.resolve(__dirname, '../../../../public/staticwebapp.config.json'),
        'utf8',
      ),
    ) as {
      navigationFallback: { exclude: string[] };
      mimeTypes: Record<string, string>;
    };

    expect(config.navigationFallback.exclude.join(',')).toMatch(/\bxml\b/);
    expect(config.mimeTypes['.xml']).toBe('application/xml');
  });
});
