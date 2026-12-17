# Checklist de Implementação e Progresso — StatusPages

**Projeto:** KinkConsentManager · **Feature:** `StatusPages`
**Referências:** `LEVANTAMENTO_FUNCIONAL_TECNICO.md`, `PLANO_IMPLEMENTACAO_FRONTEND.md`
**Legenda:** ⬜ Pendente · 🟨 Em andamento · ✅ Concluído · ⛔ Bloqueado · ⏸️ Futura
**Atualizado em:** 17/12/2026 (B0 a B9 concluídos; SP-43 futura)

> ▶️ **Retomado em 17/12/2026 (B2 a B9; 404 HTTP real do host fica fora).** O código de B1 permanece como base. A rota `**` deixa de redirecionar e passa a exibir a página 404.

## Visão geral

| Bloco | Tema | Itens | % | Status |
|---|---|---|---|---|
| B0 | Docs da feature | 4/4 | 100 | ✅ |
| B1 | Contratos e infra | 5/5 | 100 | ✅ |
| B2 | Mascote | 4/4 | 100 | ✅ |
| B3 | Página 404 | 4/4 | 100 | ✅ |
| B4 | Papéis e 403 | 5/5 | 100 | ✅ |
| B5 | Erro grave | 5/5 | 100 | ✅ |
| B6 | Interceptor de rede/API | 4/4 | 100 | ✅ |
| B7 | Banner de status | 3/3 | 100 | ✅ |
| B8 | Sessão expirada | 4/4 | 100 | ✅ |
| B9 | Docs, E2E e fechamento | 4/5 | 80 | ✅ |
| **Total** | — | **42/43** | **98** | **✅** (SP-43 futura) |

## B0 — Docs da feature

| ID | Item | Status | Obs. |
|---|---|---|---|
| SP-01 | `LEVANTAMENTO_FUNCIONAL_TECNICO.md` | ✅ | 2026-12-16 |
| SP-02 | `PLANO_IMPLEMENTACAO_FRONTEND.md` | ✅ | 2026-12-16 |
| SP-03 | `CHECKLIST_IMPLEMENTACAO_PROGRESSO.md` | ✅ | 2026-12-16 |
| SP-04 | Nota no §2.3 do plano do EditorChecklist (`roleGuard` e 403) | ✅ | 2026-12-16 |

## B1 — Contratos e infra

| ID | Item | Status | Obs. |
|---|---|---|---|
| SP-05 | `app-routes.config.ts`: `forbidden`, `error` e títulos (`notFound` só título) + spec | ✅ | 2026-12-16. Rotas não registradas em `app.routes.ts`. |
| SP-06 | `ui-behavior.json`/`.config.ts`/spec: bloco `resilience` | ✅ | 2026-12-16. Updater não toca o bloco. |
| SP-07 | i18n `pages/status/{pt-BR,en-US,es-ES}.json` + `CompositeTranslateLoader` + spec | ✅ | 2026-12-16. Chaves planas `ui.status*`. |
| SP-08 | `SeoMetaService` (`setNoIndex`, `restoreRobots`, `applyNoIndex`) + spec + barrel | ✅ | 2026-12-16 |
| SP-09 | Validação do bloco (tsc app/spec, prettier, check:i18n, Jest afetados) | ✅ | 2026-12-16 |

## B2 — Mascote

| ID | Item | Status | Obs. |
|---|---|---|---|
| SP-10 | `app-mascot` 4+1 com 7 poses, fundo transparente, lazy | ✅ | 2026-12-17. 7 poses, SVG inline, import direto (fora do barrel). |
| SP-11 | Responsivo (Full HD ou maior e mobile) | ✅ | 2026-12-17. `clamp()` e ajuste Full HD+. |
| SP-12 | `aria-label` i18n e `prefers-reduced-motion` | ✅ | 2026-12-17. `ui.statusMascot*` nos 3 idiomas; animação off em reduced-motion. |
| SP-13 | Spec Jest | ✅ | 2026-12-17 |

## B3 — Página 404

| ID | Item | Status | Obs. |
|---|---|---|---|
| SP-14 | `not-found-page` 4+1 e rotas | ✅ | 2026-12-17 |
| SP-15 | `**` renderiza a página sem redirect | ✅ | 2026-12-17. Sem `redirectTo`; URL preservada. |
| SP-16 | noindex da 404 | ✅ | 2026-12-17. noindex via `data.seo` + listener do SEO (sem `applyNoIndex()`). |
| SP-17 | Specs | ✅ | 2026-12-17. Inclui teste de rota e paridade SEO. |

## B4 — Papéis e 403

| ID | Item | Status | Obs. |
|---|---|---|---|
| SP-18 | `AppRole`, `AuthUser.roles?` | ✅ | 2026-12-17. `AppRole` e `AuthUser.roles?` (barrel). |
| SP-19 | `AuthService.roles` e `hasAnyRole` | ✅ | 2026-12-17. `roles` computed e `hasAnyRole`. |
| SP-20 | `roleGuard` (`canActivate` + `data.roles`) | ✅ | 2026-12-17. `canActivate`; só UX, autorização real é do backend. |
| SP-21 | Página e rota `/forbidden` | ✅ | 2026-12-17. `/forbidden` com `NOINDEX_ROUTE_DATA`. |
| SP-22 | Specs | ✅ | 2026-12-17. Guard, AuthService, página, rota e paridade SEO. |

## B5 — Erro grave

| ID | Item | Status | Obs. |
|---|---|---|---|
| SP-23 | Página e rota `/error?code=KCM-...` | ✅ | 2026-12-17. `/error`; código validado por regex; `applyNoIndex()`. |
| SP-24 | Serviço de resiliência com contadores e trava anti-loop | ✅ | 2026-12-17. `ResilienceService` (janela deslizante, trava em sessão, Router lazy). |
| SP-25 | Integração com `TelemetryErrorHandler` (só fatais) | ✅ | 2026-12-17. Chunk error não chama o resilience. |
| SP-26 | Painel estático de bootstrap no `index.html` | ✅ | 2026-12-17. Painel pt-BR estático com `kcm-boot-loader--failed`. |
| SP-27 | Specs | ✅ | 2026-12-17. Specs da página, rota, serviço, handler e index.html. |

## B6 — Interceptor de rede/API

| ID | Item | Status | Obs. |
|---|---|---|---|
| SP-28 | Interceptor (status 0, 429, 503, 5xx) | ✅ | 2026-12-17. Interceptor `resilienceInterceptor` (só API; status 0, 429, 503, 5xx). |
| SP-29 | `network-status.service` com Signals | ✅ | 2026-12-17. `NetworkStatusService` com Signals e timers via `DestroyRef`. |
| SP-30 | `Retry-After` e cooldown limitado | ✅ | 2026-12-17. `Retry-After` em segundos ou data HTTP; teto `rateLimitMaxCooldownMs`. |
| SP-31 | Specs com `HttpTestingController` | ✅ | 2026-12-17. Specs do interceptor e do serviço. |

## B7 — Banner de status

| ID | Item | Status | Obs. |
|---|---|---|---|
| SP-32 | `app-status-banner` 4+1 no shell | ✅ | 2026-12-17. `app-status-banner` no shell, abaixo do header; `ui.statusBannerDismiss` nos 3 idiomas. |
| SP-33 | Contagem regressiva do 429 e CTA "Entrar" | ✅ | 2026-12-17. Contagem `{{seconds}}` e CTA Entrar com `returnUrl` e `reason=expired`. |
| SP-34 | Specs | ✅ | 2026-12-17. Spec do banner e do shell. |

## B8 — Sessão expirada

| ID | Item | Status | Obs. |
|---|---|---|---|
| SP-35 | Decisão por rota (login obrigatório vs pública) | ✅ | 2026-12-17. Expiração em `/profile` vai a `/signin`; rota pública só sinaliza; logout volta à landing. |
| SP-36 | Sanitização do `returnUrl` | ✅ | 2026-12-17. `sanitizeReturnUrl` em `core/utils`, usado por termos, guard e signin. |
| SP-37 | Signin com diabinho dormindo (`reason=expired`) | ✅ | 2026-12-17. `app-mascot` sleepy com `reason=expired`; retorno via `replaceUrl`. |
| SP-38 | Specs | ✅ | 2026-12-17. Specs de auth.service, interceptor, guard, signin e return-url. |

## B9 — Docs, E2E e fechamento

| ID | Item | Status | Obs. |
|---|---|---|---|
| SP-39 | Docs globais e `CHANGELOG` | ✅ | 2026-12-17. `ARCHITECTURE`, `README`, `README-TECNICO`, `PROJECT_GUIDELINES`, `frontend/README` e `CHANGELOG`. |
| SP-40 | E2E/QA (Android, iPhone, desktop) | ✅ | 2026-12-17. QA aprovado com ressalvas (Playwright no scratchpad, API mockada, 3 viewports). Alvo de toque do link de suporte da 403 corrigido. `returnUrl=//evil.com` coberto por spec, não por E2E. |
| SP-41 | Validação oficial (build, `test:ci`, `build:prod`, subida) | ✅ | 2026-12-17. tsc, prettier, check:i18n, test:ci (213/1416), coverage (90,9% stmts), build:prod sem warning de budget, `app-mascot` e páginas de status em chunks lazy, subida OK (`/`, 404, `/forbidden`, `/error`). |
| SP-42 | Revisão final | ✅ | 2026-12-17. APTO COM RESSALVAS, sem bloqueante. Ressalvas: `app-devil-figure` fica sempre no DOM do header e do footer (custo baixo); conferir no navegador o botão do ícone da página Sobre. |
| SP-43 | 404 HTTP real (SEO B7: SWA sem `navigationFallback` global, rotas explícitas, nginx com `error_page 404`) | ⏸️ futura | O SPA entrega o 404 visual com noindex; o host ainda responde 200 (soft 404). Depende do host SWA/nginx. Ver `SeoIndexacao` B7. |
