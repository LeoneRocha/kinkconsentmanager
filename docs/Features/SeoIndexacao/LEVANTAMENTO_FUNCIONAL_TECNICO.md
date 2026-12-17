# Levantamento Funcional e Técnico — SeoIndexacao

**Projeto:** KinkConsentManager · **Feature:** `SeoIndexacao`
**Objetivo:** recuperar a indexação no Google de `https://kinkconsentmanager.com` e disputar busca orgânica com concorrentes (kinksheet.com).
**Data do diagnóstico:** 16/12/2026 (especialista + arquiteto)
**Referências:** [`PLANO_IMPLEMENTACAO.md`](./PLANO_IMPLEMENTACAO.md), [`CHECKLIST_IMPLEMENTACAO_PROGRESSO.md`](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md), [StatusPages](../StatusPages/LEVANTAMENTO_FUNCIONAL_TECNICO.md)

## 1. Diagnóstico

- A SPA só renderiza no cliente. O HTML bruto de todas as rotas é o mesmo `index.html` (`<app-root>`, loader e `<noscript>`).
- Todas as rotas têm o mesmo `<head>`. Não existe sitemap: `/sitemap.xml` devolve a SPA com status 200. O `robots.txt` não tem `Sitemap:`.
- Faltam `canonical` e `og:url`. O `og:image` é relativo. Os títulos de rota são fixos em pt-BR (`APP_ROUTE_TITLES`) e o da home é "Apresentação", sem palavra-chave.
- O Googlebot renderiza com navegador em inglês, então vê o corpo em inglês e o head em pt-BR, porque o idioma vem do `navigator`.
- Há soft 404: a rota `**` faz `redirectTo ''`, e o host responde 200 para qualquer endereço.
- O host `*.azurestaticapps.net` e os previews de PR servem conteúdo duplicado do domínio principal.

## 2. Estado do código (antes desta feature)

| Item | Estado |
|---|---|
| `frontend/public/robots.txt` | `User-agent: *` / `Allow: /`, sem `Sitemap:` |
| Sitemap | inexistente |
| `environment.siteUrl` | inexistente |
| Rotas | `core/routes/app-routes.config.ts` (`APP_ROUTE_URLS`, `APP_ROUTE_TITLES`) e `app.routes.ts` |
| `SeoMetaService` | existe (`setNoIndex`, `restoreRobots`, `applyNoIndex`), criado na StatusPages B1, sem uso nas rotas |
| `staticwebapp.config.json` | `navigationFallback` global para `/index.html`; `xml` não estava no `exclude` |
| `nginx.conf` | `try_files $uri $uri/ /index.html`; serve arquivo estático existente |

## 3. Decisões do PO

1. **Só pt-BR indexado por enquanto.** URLs `/en` e `/es` com `hreflang` ficam como etapa futura (P2). A lista de rotas e os helpers já são preparados para vários idiomas (`SeoLocale`, prefixo por idioma).
2. **`<meta name="rating" content="adult">` FICA.** Não remover.
3. **404 real fica para a StatusPages** (pausada). Especificação do PO, literal:
   > "Lista explícita + teste, mas sem sair do SPA e sem mudar a URL: o host deve responder status HTTP 404 fazendo rewrite interno para /index.html (sem redirect 301/302 e sem criar 404.html separado). No Angular, a rota curinga (**) deve renderizar o componente 404 diretamente, preservando a URL original. Validar no preview do PR com rotas aninhadas (ex.: /pt/rota/inexistente) se o /index.html carrega normalmente no status 404 e se as rotas válidas ficam dentro do limite de regras do host."

   Nota técnica a confirmar no preview: no Azure SWA isso exige remover o `navigationFallback` global, declarar as rotas SPA em `routes` com `rewrite` para `/index.html` e usar `responseOverrides` `404` com `rewrite: /index.html` e `statusCode: 404`. No `nginx.conf` (alvo Docker) o equivalente é trocar o fallback de `location /` por uma lista explícita de rotas com `try_files /index.html =404` e um `location /` final com `error_page 404 /index.html` mantendo o status 404 (por exemplo `try_files $uri =404;` + `error_page 404 /index.html;`, sem `=200`).
4. **Tempo mínimo de 1,6 s do loading inicial** (`loading.initialMinDisplayMs` em `app.component`): passa a NÃO valer nas páginas públicas indexáveis, que mostram o conteúdo assim que montam. Continua valendo no resto. Implementação no B3; aqui só documentado.
5. **Idioma × SEO (2026-12-16).** Mantida a regra atual: idioma pela preferência salva ou, sem ela, pelo `navigator`; não força pt-BR nas páginas públicas e não há detecção de bot (cloaking). Title, description, `og:locale` e `<html lang>` acompanham o idioma ativo. Consequência: com o navegador em en-US, o Google (que renderiza em en-US) tende a indexar a versão em inglês na URL raiz, até as URLs `/en` e `/es` (B8) existirem. As URLs por idioma ficam para depois.

## 4. Verificações operacionais (responsabilidade do PO)

**Google Search Console**
- Propriedade do tipo **Domínio** (DNS), não só prefixo de URL.
- **Inspeção de URL** da home: comparar "HTML rastreado" e "captura de tela" com o conteúdo esperado.
- Relatório **Páginas**: motivos de não indexação (soft 404, duplicada, rastreada e não indexada).
- **Ações manuais** e **Problemas de segurança**: confirmar que estão vazios.
- **Remoções** e SafeSearch: conferir se há remoção temporária ativa e se o site some com SafeSearch ligado (a meta `rating: adult` fica).
- **Enviar o sitemap** `https://kinkconsentmanager.com/sitemap.xml` depois do deploy do B2.

**Cloudflare (se o domínio passa por ele)**
- Security Events filtrando por Googlebot: não pode haver bloqueio nem desafio.
- Bot Fight Mode desligado; Verified bots em **Allow**.
- Conferir **managed robots.txt** e **Block AI bots**: o Cloudflare pode sobrescrever ou acrescentar regras no `robots.txt`.

**Azure Static Web Apps**
- Domínio customizado como padrão; previews de PR protegidos (login/ambiente) ou com `noindex`, para não duplicar conteúdo.
- Purgar o cache (Cloudflare/CDN) após cada deploy que altere `sitemap.xml`, `robots.txt` ou `index.html`.

## 5. Concorrente: kinksheet.com

- Conteúdo em inglês, cerca de 147 itens em 16 categorias.
- Termos fortes: "kink list", "sex list", "anonymous" ("100% anonymous, no logging/cookies/accounts needed").
- Quase não usa "checklist", "BDSM" nem "consent". Há espaço para ocupar esses termos.
- Head enxuto: `og:title`, `og:description`, `og:image` absoluto, `og:url`. O KinkConsentManager precisa ao menos igualar isso e acrescentar canonical e sitemap.

- **Decisão (revisão 2026-12-16): sem `og:url` estático no `index.html`.** Crawlers sociais não executam JavaScript, e um `og:url` fixo faria todo link compartilhado apontar para a home. O `SeoMetaService` define `og:url` por rota em runtime. `og:image`, `twitter:image` e a `url` do JSON-LD continuam absolutos com o domínio de produção. **Limitação aceita:** em staging/preview a imagem social e o JSON-LD apontam para produção.

## 6. Estratégia de palavras-chave (pt-BR)

Termos: **checklist bdsm**, **lista de kinks**, **lista de fetiches**, **lista de limites**, **lista sim não talvez**, **checklist de consentimento**, **limites rígidos e flexíveis**. EN/ES ficam para a etapa futura (`bdsm checklist`, `kink list`, `yes no maybe list`, `lista de fetiches`).

| Onde | Regra |
|---|---|
| `<title>` | 50 a 60 caracteres; termo principal no início; marca no fim |
| `<h1>` | um por página; termo principal natural, sem repetir o title literalmente |
| `meta description` | 140 a 160 caracteres; benefício + termo secundário; sem aspas duplas |
| Conteúdo | termos em contexto (subtítulos, parágrafos, FAQ); uso natural, sem repetição forçada |

Sugestão de mapeamento: home -> "checklist bdsm" e "lista de kinks"; `/checklist` -> "lista sim não talvez" e "lista de limites"; `/about` e `/help` -> "checklist de consentimento" e "limites rígidos e flexíveis"; glossário (P2) -> "lista de fetiches".

**O que NÃO fazer**
- Cloaking por user-agent (servir conteúdo diferente ao Googlebot).
- Keyword stuffing.
- Doorway pages (páginas só para capturar variações de busca).
- `Disallow` no `robots.txt` para rota com `noindex`: o Google precisa rastrear a página para ler a meta.
- Usar o nome "KinkSheet" nas páginas ou metas.

## 7. Contratos entregues em P0 (B1 e B2)

- `environment.siteUrl` (`http://localhost:4200` em dev; `https://kinkconsentmanager.com` em prod), sobrescrevível por `KCM_SITE_URL` via `scripts/site-url-config-updater.js` (https obrigatório, exceto localhost; sem barra final nem path).
- `src/app/core/seo/public-seo-routes.json`: fonte única (app + scripts Node). Campos: `path`, `indexable`, `changefreq`, `priority`, `titleKey`, `descriptionKey`. As chaves i18n `seo.*` são reservadas e criadas no B3.
- `src/app/core/seo/seo-routes.config.ts`: tipos e helpers puros (`absoluteUrl`, `isIndexable`, `localizedPath`, `normalizeSiteUrl`).
- `scripts/seo-files-generator.js`: gera `public/sitemap.xml` e `public/robots.txt` no `prebuild`/`prebuild:prod` (via `environment-build-orchestrator.js`).
- Rotas na lista: `/`, `/checklist` (apenas a página de escolha do modo, sem dado do usuário), `/about`, `/help`, `/download`, `/privacy`, `/terms`.
- Fora: `dashboard`, `profile`, `signin`, `sign_up`, `auth/*`, `checklist/*` (fill, export, shared), `support/*`, `terms/accept`, `forbidden`, `error`. Os aliases `privacidade` e `termos` ficam fora do sitemap e terão canonical para `/privacy` e `/terms` no B3.
- `robots.txt` sem `Disallow`: as rotas privadas recebem `noindex` por meta (B3).
- `sitemap.xml` está no `.gitignore` (muda a cada build por causa do `lastmod`); `robots.txt` segue versionado (determinístico, com a URL de prod).
- `staticwebapp.config.json`: `xml` no `exclude` do `navigationFallback`, mimeType `.xml` e cache curto (1 h) para sitemap e robots.
