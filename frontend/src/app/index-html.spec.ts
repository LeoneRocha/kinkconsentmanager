import { existsSync, readFileSync } from 'fs';
import { join } from 'path';

describe('index.html boot splash', () => {
  const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf-8');
  const appRoot = html.slice(html.indexOf('<app-root>'), html.indexOf('</app-root>'));

  // Cenário: splash pré-bootstrap dentro de <app-root>.
  // Objetivo: manter o contrato .kcm-boot-loader, o status acessível e zero dependências externas.
  it('should keep the self-contained boot loader inside app-root', () => {
    expect(appRoot).toContain('class="kcm-boot-loader"');
    expect(appRoot).toContain('role="status"');
    expect(appRoot).toContain('aria-live="polite"');
    expect(appRoot).not.toMatch(/<img|<link|<script/i);
  });

  // Cenário: splash com os dois modos (sóbrio e festivo) escolhidos por atributo no <html>.
  // Objetivo: manter o spinner neutro e o diabinho, e o atributo data-kcm-loader com valor válido.
  it('should include both the neutral spinner and the devil, selected by data-kcm-loader', () => {
    const attribute = /<html[^>]*\sdata-kcm-loader="(sober|festive)"/.exec(html);

    expect(attribute).not.toBeNull();
    expect(html).not.toContain('data-kcm-loader-mode');
    expect(appRoot).toContain('kcm-boot-spinner');
    expect(appRoot).toContain('kcm-boot-festive');
    expect(appRoot).toContain('Kneel, server. We have guests arriving');
    expect(html).toContain("html[data-kcm-loader='festive']");
    // Sem o atributo vale o sóbrio: o diabinho começa oculto e só o festivo o exibe.
    expect(html).toMatch(/\.kcm-boot-festive\s*\{\s*display:\s*none;/);
  });

  // Cenário: falha de bootstrap e reduced motion.
  // Objetivo: garantir que as animações param nos dois casos.
  it('should stop animations when failed or when reduced motion is requested', () => {
    expect(html).toContain('.kcm-boot-loader--failed *');
    expect(html).toContain('prefers-reduced-motion: reduce');
  });

  // Cenário: falha de bootstrap.
  // Objetivo: painel estático em pt-BR oculto por padrão, exibido só com a classe de falha e sem JS nem detalhes do erro.
  it('should include a static bootstrap failure panel shown only when failed', () => {
    expect(appRoot).toContain('class="kcm-boot-failure"');
    expect(appRoot).toContain('<a href="/">');
    expect(html).toMatch(/\.kcm-boot-failure\s*\{\s*display:\s*none;/);
    expect(html).toContain('.kcm-boot-loader--failed .kcm-boot-failure');
    expect(appRoot).not.toMatch(/<script|onclick/i);
  });

  // Cenário: tags sociais e de indexação estáticas do index.html.
  // Objetivo: imagens absolutas, nenhum og:url estático (o serviço define por rota), rating mantido e nenhum canonical fixo (o serviço cria por rota).
  it('should declare absolute social images, no static og:url, keep the adult rating and have no static canonical', () => {
    expect(html).toContain(
      'property="og:image" content="https://kinkconsentmanager.com/og-image.png"',
    );
    expect(html).toContain(
      'name="twitter:image" content="https://kinkconsentmanager.com/og-image.png"',
    );
    expect(html).not.toMatch(/property="og:url"/i);
    expect(html).toContain('property="og:locale:alternate" content="es_ES"');
    expect(html).toContain('<meta name="rating" content="adult" />');
    expect(html).not.toMatch(/rel="canonical"/i);
  });

  // Cenário: leitor sem JavaScript ou indexador.
  // Objetivo: o noscript explica o app e liga às páginas públicas.
  it('should provide a descriptive noscript with links to the public pages', () => {
    const noscript = html.slice(html.indexOf('<noscript>'), html.indexOf('</noscript>'));
    expect(noscript).toContain('checklist BDSM');
    for (const href of ['/about', '/help', '/privacy', '/terms']) {
      expect(noscript).toContain(`<a href="${href}">`);
    }
  });

  // Cenário: scripts do index.html.
  // Objetivo: exatamente um <script src="/boot-watchdog.vN.js"> síncrono no head (arquivo existente em public/) e nenhum script inline executável.
  it('should have only the versioned boot watchdog script and no executable inline script in the head', () => {
    const head = html.slice(html.indexOf('<head>'), html.indexOf('</head>'));
    const scripts = [...head.matchAll(/<script\b([^>]*)>/g)];
    const executable = scripts.filter((m) => !/type="application\/ld\+json"/.test(m[1]));
    const external = executable.filter((m) => /\ssrc=/.test(m[1]));
    const inline = executable.filter((m) => !/\ssrc=/.test(m[1]));
    const attrs = external[0]?.[1] ?? '';
    const src = /\ssrc="(\/boot-watchdog\.v\d+\.js)"/.exec(attrs)?.[1];

    expect(inline).toHaveLength(0);
    expect(external).toHaveLength(1);
    expect(src).toBeDefined();
    expect(attrs).not.toMatch(/\b(defer|async)\b|type=/);
    expect(existsSync(join(__dirname, '..', '..', 'public', src ?? 'missing'))).toBe(true);
    expect(html).not.toContain('kcm:loading-auto-mode');
  });

  // Cenário: CSP do nginx.conf.
  // Objetivo: nenhum hash sha256 de script inline, pois o splash não usa JS.
  it('should not list any sha256 script hash in the nginx CSP', () => {
    const nginx = readFileSync(join(__dirname, '..', '..', 'nginx.conf'), 'utf-8');
    const policies = nginx.match(/Content-Security-Policy "[^"]*"/g) ?? [];

    expect(policies.length).toBeGreaterThan(0);
    for (const policy of policies) {
      expect(policy).not.toContain('sha256-');
    }
  });

  // Cenário: título e descrição estáticos do index.html versus o dicionário seo pt-BR.
  // Objetivo: manter index.html (title, description, og e twitter) igual a seoLandingTitle/seoLandingDescription.
  it('should keep title and descriptions aligned with the pt-BR landing SEO texts', () => {
    const seo = JSON.parse(
      readFileSync(join(__dirname, '..', 'assets', 'i18n', 'pages', 'seo', 'pt-BR.json'), 'utf-8'),
    ).ui as Record<string, string>;
    const metaContent = (attr: string): string | undefined =>
      new RegExp(`${attr}"\\s+content="([^"]*)"`).exec(html)?.[1];

    expect(html).toContain(`<title>${seo['seoLandingTitle']}</title>`);
    expect(metaContent('name="description')).toBe(seo['seoLandingDescription']);
    expect(metaContent('property="og:description')).toBe(seo['seoLandingDescription']);
    expect(metaContent('name="twitter:description')).toBe(seo['seoLandingDescription']);
    expect(metaContent('property="og:title')).toBe(seo['seoLandingTitle']);
    expect(metaContent('name="twitter:title')).toBe(seo['seoLandingTitle']);
  });

  // Cenário: JSON-LD e textos estáticos após a onda 3.
  // Objetivo: JSON-LD válido, com preço zero e acesso gratuito, e sem promessas removidas.
  it('should keep a valid JSON-LD and avoid removed claims', () => {
    const match = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html);
    const jsonLd = JSON.parse(match?.[1] ?? '{}');

    expect(jsonLd.offers.price).toBe('0');
    expect(jsonLd.isAccessibleForFree).toBe(true);
    expect(html).not.toMatch(/criptografia|gratuito|link seguro/i);
  });
});
