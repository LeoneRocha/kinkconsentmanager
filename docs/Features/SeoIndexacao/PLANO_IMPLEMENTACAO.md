# Plano de Implementação — SeoIndexacao

**Referências:** [`LEVANTAMENTO_FUNCIONAL_TECNICO.md`](./LEVANTAMENTO_FUNCIONAL_TECNICO.md), [`CHECKLIST_IMPLEMENTACAO_PROGRESSO.md`](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)

Escopo: só frontend (e docs). Backend intocado. Só pt-BR indexado.

## P0 — Sem prerender

### B1 — URL base e lista única de rotas públicas
- `environment.siteUrl` + `scripts/site-url-config-updater.js` (`KCM_SITE_URL`) registrado no orquestrador.
- `core/seo/public-seo-routes.json` e `core/seo/seo-routes.config.ts` (helpers puros, preparados para vários idiomas).
- Testes: normalização, helpers, lista negada de rotas privadas, rotas do JSON existentes em `APP_ROUTE_URLS`.

### B2 — `sitemap.xml` e `robots.txt` gerados no build
- `scripts/seo-files-generator.js` no `prebuild`/`prebuild:prod` (via orquestrador), cobrindo SWA (Oryx: `npm run build:prod`) e Docker (`npm run build:prod` no Dockerfile).
- `robots.txt` com `Allow: /` e `Sitemap:`; sem `Disallow`.
- `staticwebapp.config.json`: `xml` no `exclude`, mimeType, cache curto. `nginx.conf` já serve o arquivo estático via `try_files`.
- Testes: XML, URLs absolutas, ausência de rotas privadas, `Sitemap:`, `exclude` com `xml`.

### B3 — Meta por rota (head)
- Serviço de SEO: `title`, `description`, `canonical`, `og:url`, `og:title`, `og:description`, `og:image` absoluto, `twitter:*`, `robots` (`noindex, nofollow` nas rotas privadas, incluindo `privacidade`/`termos` com canonical para `/privacy` e `/terms`).
- Chaves i18n `seo.*` (`titleKey`/`descriptionKey` do JSON) nos três idiomas; title 50-60 e description 140-160 caracteres, em pt-BR para o head indexado.
- Fixar o head no idioma pt-BR para o rastreador (sem depender do `navigator`), sem cloaking.
- Título da home com palavra-chave (hoje "Apresentação").
- Loading inicial: `loading.initialMinDisplayMs` (1,6 s) NÃO vale nas páginas públicas indexáveis (decisão do PO); continua no restante.
- `<noscript>` com texto útil e links.

### B4 — Higiene de host e duplicidade
- `noindex` em previews de PR e no host `*.azurestaticapps.net` (header `X-Robots-Tag` ou meta condicionada pelo host).
- Conferir `og:image` absoluto e `site.webmanifest`.
- Roteiro das verificações operacionais do PO (Search Console, Cloudflare, SWA).

## P1

> ⏸️ **Etapa futura (decisão do PO em 16/12/2026).** Não será feito agora. Ao retomar, começar pelo spike do B5 (`ng add @angular/ssr` em branch descartável) para levantar o que quebra no prerender: `window`, `localStorage`, workers, refresh de sessão, telemetria, MSAL, i18n por HTTP e o overlay de loading.

### B5 — Prerender
- `@angular/ssr` com `outputMode: 'static'` das rotas de `public-seo-routes.json`.
- **Spike antes**: build, tamanho, tempo, hydration, comportamento no SWA e no nginx; decidir go/no-go.

### B6 — Guards de plataforma
- Proteger `window`, `document`, `localStorage`, `navigator` e libs de browser (MSAL, pdfmake, html-to-image, Application Insights) com `isPlatformBrowser`/`afterNextRender`, para não quebrar o prerender.

### B7 — 404 real (adiado para a StatusPages)
Especificação do PO, literal:
> "Lista explícita + teste, mas sem sair do SPA e sem mudar a URL: o host deve responder status HTTP 404 fazendo rewrite interno para /index.html (sem redirect 301/302 e sem criar 404.html separado). No Angular, a rota curinga (**) deve renderizar o componente 404 diretamente, preservando a URL original. Validar no preview do PR com rotas aninhadas (ex.: /pt/rota/inexistente) se o /index.html carrega normalmente no status 404 e se as rotas válidas ficam dentro do limite de regras do host."

Nota técnica a confirmar no preview: no Azure SWA, remover o `navigationFallback` global, declarar as rotas SPA em `routes` com rewrite para `/index.html` e usar `responseOverrides` `404` com `rewrite: /index.html` e `statusCode: 404`. No `nginx.conf`, lista explícita de rotas com `try_files /index.html` e `error_page 404 /index.html` mantendo o status 404. A lista de rotas válidas deve ser gerada a partir de `app.routes`/`APP_ROUTE_SEGMENTS` e coberta por teste, respeitando o limite de regras do SWA.

## P2

> ⏸️ **Etapa futura (decisão do PO em 16/12/2026).** Depende do P1.

### B8 — `/en` e `/es` (futuro)
- URLs por idioma com `hreflang` (incluindo `x-default`), canonical por idioma e sitemap com `xhtml:link`. Ativar via `ACTIVE_SEO_LOCALES` e `SEO_LOCALE_PATH_PREFIX` (já previstos) e `ACTIVE_LOCALE_PREFIXES` no gerador.
- Termos em EN/ES conforme o levantamento.

### B9 — Conteúdo
- Landing com texto indexável (H1, seções, FAQ curta).
- `/bdsm-checklist` (ou slug em pt, a decidir), `/faq` e `/glossary`, com allowlist em `public-seo-routes.json`.
- Sem doorway pages nem keyword stuffing.

## Riscos

| Risco | Mitigação |
|---|---|
| Hydration e divergência servidor/cliente (B5) | Spike; `provideClientHydration`; testes de rotas prerenderizadas |
| Dependências que usam `window` (B5/B6) | Guards de plataforma (B6) antes do prerender |
| Tempo de build e tamanho (B5) | Prerender só das rotas da lista; medir no spike |
| LGPD | Nada de dado de usuário no prerender; links de compartilhamento (`/checklist/shared/:token`) fora do sitemap e com `noindex` |
| Dois alvos de deploy (SWA e nginx) | Todo ajuste de host (xml, 404, headers) vale nos dois: `staticwebapp.config.json` e `nginx.conf` |
| Cache/CDN servindo sitemap antigo | Purga após deploy (levantamento, seção 4) |
| Cloudflare sobrescrevendo `robots.txt` | Conferir managed robots.txt e Block AI bots |
