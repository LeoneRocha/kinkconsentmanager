import { readFileSync } from 'fs';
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
});
