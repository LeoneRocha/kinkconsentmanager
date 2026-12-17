# Plano de Implementação Frontend — StatusPages

**Feature:** `StatusPages` · **Referências:** `LEVANTAMENTO_FUNCIONAL_TECNICO.md`, `CHECKLIST_IMPLEMENTACAO_PROGRESSO.md`
**Regras:** `PROJECT_GUIDELINES.md` (4+1, `OnPush`, `inject()`, Signals, sem template inline, i18n nos três idiomas, `StorageService`, `UiFeedbackHostService`, Jest zoneless com AAA e `setInput` + `whenStable`).

Validação mínima por bloco (em `frontend/`): `npx.cmd tsc -p tsconfig.app.json --noEmit`, `npx.cmd tsc -p tsconfig.spec.json --noEmit`, `npx.cmd prettier --check "src/**/*.{ts,html,scss,json}"`, `npm.cmd run check:i18n` e `npx.cmd jest --ci <specs alterados>`. Suíte completa, `test:ci` e `build:prod` no B9.

## B0 — Docs da feature
`docs/Features/StatusPages/` (levantamento, plano, checklist) e nota no §2.3 do plano do EditorChecklist (`adminGuard` vira `roleGuard` com redirecionamento para 403).

## B1 — Contratos e infra
- `core/routes/app-routes.config.ts` (+ spec): segmentos `forbidden` e `error`; URLS, COMMANDS e TITLES; `notFound` só em TITLES. Rotas **não** registradas em `app.routes.ts`.
- `core/config/ui-behavior.json`, `ui-behavior.config.ts` e spec: bloco `resilience` (`fatalServerErrorThreshold: 3`, `fatalServerErrorWindowMs: 30000`, `fatalUnhandledErrorThreshold: 5`, `fatalUnhandledErrorWindowMs: 10000`, `fatalRedirectWindowMs: 60000`, `apiUnreachableThreshold: 2`, `rateLimitDefaultCooldownMs: 30000`, `rateLimitMaxCooldownMs: 120000`, `connectionRestoredNoticeMs: 4000`). Sem override no `ui-behavior-config-updater.js`.
- `assets/i18n/pages/status/{pt-BR,en-US,es-ES}.json` e registro em `DEFAULT_TRANSLATE_RESOURCE_SOURCES` (+ spec do loader).
- `core/services/seo-meta.service.ts` (+ spec) e export no barrel.
- Testes: routes, ui-behavior, loader, seo-meta, schema-integrity.

## B2 — Mascote
`shared/components/app-mascot/` (4+1): `app-mascot.component.{ts,html,scss,spec.ts}` e `index.ts`. Entrada `pose` (7 poses), tamanho responsivo (Full HD ou maior e mobile), SVG com fundo transparente, `aria-label` via i18n, `prefers-reduced-motion`. Fora de `shared/components/index.ts`; consumo via import direto nas páginas lazy. `app-loading` intocado.

## B3 — 404
- `features/status/pages/not-found-page/` (4+1) e `NOT_FOUND_PAGE_ROUTES`.
- `app.routes.ts`: `**` com `loadChildren` da página (sem `redirectTo`), título `APP_ROUTE_TITLES.notFound`.
- `applyNoIndex()` no construtor; CTA para a home.
- Spec: renderiza no mesmo endereço, noindex aplicado e restaurado.

### 404 real (status HTTP) — especificação do PO (SeoIndexacao)
> "Lista explícita + teste, mas sem sair do SPA e sem mudar a URL: o host deve responder status HTTP 404 fazendo rewrite interno para /index.html (sem redirect 301/302 e sem criar 404.html separado). No Angular, a rota curinga (**) deve renderizar o componente 404 diretamente, preservando a URL original. Validar no preview do PR com rotas aninhadas (ex.: /pt/rota/inexistente) se o /index.html carrega normalmente no status 404 e se as rotas válidas ficam dentro do limite de regras do host."

Nota técnica a confirmar no preview: no Azure SWA isso exige remover o `navigationFallback` global, declarar as rotas SPA em `routes` com rewrite para `/index.html` e usar `responseOverrides` `404` com `rewrite: /index.html` e `statusCode: 404`. No `nginx.conf` (alvo Docker), lista explícita de rotas com `try_files /index.html` e `error_page 404 /index.html` mantendo o status 404. Ver [SeoIndexacao](../SeoIndexacao/PLANO_IMPLEMENTACAO.md) (B7).

## B4 — Papéis e 403
- `core/models`: `AppRole`, `AuthUser.roles?`.
- `AuthService`: `roles` (computed) e `hasAnyRole(...)`.
- `core/guards/role.guard.ts`: `canActivate` com `data.roles`; sem login vai ao signin com `returnUrl`; sem papel vai a `/forbidden`. Documentar que é só UX.
- `features/status/pages/forbidden-page/` e rota `/forbidden` com `noindex`.
- Spec dos guards e da página.

## B5 — Erro grave
- `features/status/pages/fatal-error-page/` e rota `/error?code=KCM-...`; `noindex`.
- Serviço de resiliência: contador de exceções não tratadas (`fatalUnhandledError*`) e de 5xx (`fatalServerError*`), trava anti-loop (`fatalRedirectWindowMs`), geração do código `KCM-...` sem PII.
- Integração com `TelemetryErrorHandler` (só fatais; chunk error segue o fluxo atual).
- Painel estático de falha de bootstrap em `src/index.html` (HTML+CSS, sem JS do app).
- Specs do serviço, da página e do `index-html`.

## B6 — Interceptor de rede/API
- `core/interceptors/resilience.interceptor.ts` (registrado em `app.config.ts`): classifica status 0, 429 (lê `Retry-After`, limita por `rateLimitMaxCooldownMs`, padrão `rateLimitDefaultCooldownMs`), 503 e 5xx; alimenta o estado de status.
- `core/services/network-status.service.ts`: estado em Signals (`offline`, `restored`, `maintenance`, `rateLimit`, `sessionExpired`), eventos `online`/`offline`, `apiUnreachableThreshold`, `connectionRestoredNoticeMs`.
- Avaliar `X-Correlation-Id` no código de suporte (ver levantamento §4.2) e sondagem `/health`/`/ready`.
- Specs com `HttpTestingController`.

## B7 — Banner
- `shared/components/app-status-banner/` (4+1) no shell (`app.component`), `role="status"`/`aria-live`, contagem regressiva do 429 (`{{seconds}}`), CTA "Entrar" na sessão expirada, uso dos textos `ui.statusBanner*`.
- Sem sobreposição do header; responsivo; `prefers-reduced-motion`.

## B8 — Sessão expirada
- `AuthService`/`authInterceptor`: ao falhar o refresh, decide por rota: exige login (`AUTH_REQUIRED_ROUTE_URLS`) vai ao `/signin?returnUrl=<path>&reason=expired`; pública mostra banner com CTA.
- `returnUrl` sanitizado (só caminho interno, sem `//`, sem esquema).
- Signin mostra o diabinho `sleepy` com `ui.statusSessionExpiredTitle/Message` quando `reason=expired`.
- Specs do interceptor, do sanitizador e do signin.

## Decisões revisadas (2026-12-17)
- noindex via `data.seo` (`NOINDEX_ROUTE_DATA`) e listener de SEO; `applyNoIndex()` só no `/error`.
- Banner de sessão expirada só durante o uso (bootstrap com hint rejeitado limpa a dica em silêncio); redirect `/signin?...&reason=expired` em rota protegida continua.
- Papéis só no frontend (a API ainda não envia `roles`); `roleGuard` é só UX.
- Banner e header dentro de um wrapper `position: sticky`; cores por token `--kcm-on-accent` (AA em todos os temas).
- 404 HTTP real fica fora (SP-43, futura).

## B9 — Docs, E2E e fechamento
- Atualizar `docs/ARCHITECTURE.md`, `docs/README.md`, `docs/README-TECNICO.md`, `docs/PROJECT_GUIDELINES.md` (se aplicável), `frontend/README.md` e `docs/CHANGELOG.md`.
- E2E/QA: 404, 403, erro grave, offline, 429, manutenção e sessão expirada em Android, iPhone e desktop Full HD.
- Validação oficial: build, `test:ci`, `check:i18n`, `prettier --check`, `build:prod` e teste de subida.
