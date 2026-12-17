# Checklist de Implementação e Progresso — SeoIndexacao

**Projeto:** KinkConsentManager · **Feature:** `SeoIndexacao`
**Referências:** `LEVANTAMENTO_FUNCIONAL_TECNICO.md`, `PLANO_IMPLEMENTACAO.md`
**Legenda:** ⬜ Pendente · 🟨 Em andamento · ✅ Concluído · ⛔ Bloqueado
**Atualizado em:** 16/12/2026 (DOCS, B1 a B4 concluídos)

## Decisões do PO registradas

- Só pt-BR indexado; `/en` e `/es` com hreflang ficam como P2 (B8), sem implementar agora.
- `<meta name="rating" content="adult">` permanece.
- 404 real (status HTTP) fica para a StatusPages (B7); especificação literal no plano e em `StatusPages/PLANO_IMPLEMENTACAO_FRONTEND.md`.
- `loading.initialMinDisplayMs` (1,6 s) não vale nas páginas públicas indexáveis; implementação no B3 (entregue).
- P1 e P2 adiados (2026-12-16): o P0 (DOCS, B1 a B4) fecha esta etapa. O prerender estático com `@angular/ssr` (B5, com spike antes, e B6) fica para uma etapa futura, ainda sem data. O motivo de ser a correção de maior impacto: sem prerender, o HTML bruto continua sem conteúdo até o JavaScript rodar.
- Idioma × SEO (2026-12-16): mantida a regra atual (preferência salva ou `navigator`), sem forçar pt-BR e sem detecção de bot; `/en` e `/es` (B8) ficam para depois. Consequência: com o navegador em en-US, o Google tende a indexar a versão em inglês na URL raiz até o B8 existir.

## Visão geral

| Bloco | Tema | Prioridade | Status |
|---|---|---|---|
| DOCS | Docs da feature | P0 | ✅ |
| B1 | URL base e lista única de rotas públicas | P0 | ✅ |
| B2 | `sitemap.xml` e `robots.txt` no build | P0 | ✅ |
| B3 | Meta por rota (head) e loading nas páginas públicas | P0 | ✅ |
| B4 | `index.html` estático (higiene de head e noscript) | P0 | ✅ |
| B5 | Prerender (`@angular/ssr`, spike antes) | P1 | ⏸️ Etapa futura |
| B6 | Guards de plataforma | P1 | ⏸️ Etapa futura |
| B7 | 404 real (adiado para a StatusPages; ver SP-43) | P1 | ⏸️ Futura |
| B8 | `/en` e `/es` (futuro) | P2 | ⏸️ Etapa futura |
| B9 | Conteúdo (landing, `/bdsm-checklist`, `/faq`, `/glossary`) | P2 | ⏸️ Etapa futura |

## DOCS

| ID | Item | Status | Obs. |
|---|---|---|---|
| SEO-01 | `LEVANTAMENTO_FUNCIONAL_TECNICO.md` | ✅ | 2026-12-16 |
| SEO-02 | `PLANO_IMPLEMENTACAO.md` | ✅ | 2026-12-16 |
| SEO-03 | `CHECKLIST_IMPLEMENTACAO_PROGRESSO.md` | ✅ | 2026-12-16 |
| SEO-04 | Especificação do 404 em `StatusPages/PLANO_IMPLEMENTACAO_FRONTEND.md` e link no `docs/README.md` | ✅ | 2026-12-16 |

## B1 — URL base e rotas públicas

| ID | Item | Status | Obs. |
|---|---|---|---|
| SEO-05 | `environment.siteUrl` (dev e prod) + `site-url-config-updater.js` (`KCM_SITE_URL`) no orquestrador | ✅ | 2026-12-16 |
| SEO-06 | `public-seo-routes.json` (7 rotas) e `seo-routes.config.ts` | ✅ | 2026-12-16. Helpers com suporte a idioma. |
| SEO-07 | Specs: normalização, helpers, lista negada, rotas no router | ✅ | 2026-12-16. Scripts Node testados via `require` nos specs. |

## B2 — Sitemap e robots

| ID | Item | Status | Obs. |
|---|---|---|---|
| SEO-08 | `seo-files-generator.js` ligado ao `prebuild`/`prebuild:prod` | ✅ | 2026-12-16. Chamado pelo orquestrador (SWA e Docker usam `npm run build:prod`). |
| SEO-09 | `sitemap.xml` no `.gitignore`; `robots.txt` versionado | ✅ | 2026-12-16 |
| SEO-10 | `staticwebapp.config.json`: `xml` no exclude, mimeType e cache | ✅ | 2026-12-16. `nginx.conf` sem mudança (`try_files`). |
| SEO-11 | Specs do gerador, do `robots.txt` e do `exclude` | ✅ | 2026-12-16 |

## B3 — Meta por rota

| ID | Item | Status | Obs. |
|---|---|---|---|
| SEO-12 | Namespace `pages/seo` (chaves `seo*`, 3 idiomas) no `CompositeTranslateLoader`; JSON com as chaves reais | ✅ | 2026-12-16. Title 50-60 e description 140-160 em todos os idiomas, testado. |
| SEO-13 | `SeoTitleStrategy` localizada, registrada no `app.config` | ✅ | 2026-12-16. Fallback para `APP_ROUTE_TITLES`; reage à troca de idioma. |
| SEO-14 | `SeoMetaService.update` (description, canonical absoluto, og, twitter, robots) | ✅ | 2026-12-16. Sem tags duplicadas; noindex remove o canonical. |
| SEO-15 | `SeoRouteListener` (NavigationEnd e troca de idioma) | ✅ | 2026-12-16. Rota sem `data.seo` é tratada como noindex. |
| SEO-16 | `data.seo` nas rotas (7 indexáveis a partir do JSON; demais noindex) | ✅ | 2026-12-16. Aliases `privacidade` e `termos` com canonical para `/privacy` e `/terms`. |
| SEO-17 | Loading inicial sem tempo mínimo em rota indexável | ✅ | 2026-12-16. |
| SEO-18 | Specs (serviço, strategy, listener, paridade, app.component) | ✅ | 2026-12-16 |

## B4 — `index.html` estático

| ID | Item | Status | Obs. |
|---|---|---|---|
| SEO-19 | Title, description, OG e Twitter alinhados à home; `og:image` absoluto, sem `og:url` estático (definido por rota em runtime), `og:locale:alternate` es_ES; sem canonical fixo | ✅ | 2026-12-16. Splash e `rating adult` intactos. |
| SEO-20 | JSON-LD (`es-ES`, `url`, `offers` gratuito) e `<noscript>` com texto pt-BR e links | ✅ | 2026-12-16. Exceção de i18n pré-bootstrap documentada em comentário. |

## Correções da revisão

| ID | Item | Status | Obs. |
|---|---|---|---|
| SEO-R1 | Correções da revisão (2026-12-16) | ✅ | `og:url` removido do `index.html` (limitação: `og:image` e JSON-LD absolutos apontam para produção em staging); `KCM_SITE_URL` no Dockerfile e nos workflows; spec do `ui-behavior-config-updater`; redirect de guard no loading inicial; `dblclick` na marca; ids únicos de gradiente; description restaurada em rotas noindex; docs. |

## Pendência futura — 404 HTTP real (B7, `StatusPages` SP-43)

| ID | Item | Status | Obs. |
|---|---|---|---|
| SP-43 | 404 HTTP real (SWA sem `navigationFallback` global, rotas explícitas, nginx com `error_page 404`) | ⏸️ futura | O SPA entrega o 404 visual com noindex; o host ainda responde 200 (soft 404). Depende do host SWA/nginx. Espelha `StatusPages/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md`. |

## Próximos blocos (etapa futura)

> ⏸️ P1 (B5 a B7) e P2 (B8 e B9) não serão feitos agora. O B7 (404 real) segue com a StatusPages, que também está pausada.

Ver `PLANO_IMPLEMENTACAO.md` (B5 em diante).
