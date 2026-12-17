# Checklist de Implementação e Progresso — StatusPages

**Projeto:** KinkConsentManager · **Feature:** `StatusPages`
**Referências:** `LEVANTAMENTO_FUNCIONAL_TECNICO.md`, `PLANO_IMPLEMENTACAO_FRONTEND.md`
**Legenda:** ⬜ Pendente · 🟨 Em andamento · ✅ Concluído · ⛔ Bloqueado
**Atualizado em:** 16/12/2026 (B0 e B1 concluídos)

> ⏸️ **Pausado em 16/12/2026 por decisão do PO.** B2 a B9 ficam para uma etapa futura. O código de B1 (segmentos `forbidden`/`error`, bloco `resilience`, i18n `pages/status` e `SeoMetaService`) permanece no repositório sem uso nas rotas. A rota `**` continua com `redirectTo: ''`. Ao retomar, revisar o plano junto com a feature de SEO/indexação, que altera 404, rotas e meta.

## Visão geral

| Bloco | Tema | Itens | % | Status |
|---|---|---|---|---|
| B0 | Docs da feature | 4/4 | 100 | ✅ |
| B1 | Contratos e infra | 5/5 | 100 | ✅ |
| B2 | Mascote | 0/4 | 0 | ⬜ |
| B3 | Página 404 | 0/4 | 0 | ⬜ |
| B4 | Papéis e 403 | 0/5 | 0 | ⬜ |
| B5 | Erro grave | 0/5 | 0 | ⬜ |
| B6 | Interceptor de rede/API | 0/4 | 0 | ⬜ |
| B7 | Banner de status | 0/3 | 0 | ⬜ |
| B8 | Sessão expirada | 0/4 | 0 | ⬜ |
| B9 | Docs, E2E e fechamento | 0/4 | 0 | ⬜ |
| **Total** | — | **9/42** | **21** | **🟨** |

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
| SP-10 | `app-mascot` 4+1 com 7 poses, fundo transparente, lazy | ⬜ | |
| SP-11 | Responsivo (Full HD ou maior e mobile) | ⬜ | |
| SP-12 | `aria-label` i18n e `prefers-reduced-motion` | ⬜ | |
| SP-13 | Spec Jest | ⬜ | |

## B3 — Página 404

| ID | Item | Status | Obs. |
|---|---|---|---|
| SP-14 | `not-found-page` 4+1 e rotas | ⬜ | |
| SP-15 | `**` renderiza a página sem redirect | ⬜ | |
| SP-16 | `applyNoIndex()` no construtor | ⬜ | |
| SP-17 | Specs | ⬜ | |

## B4 — Papéis e 403

| ID | Item | Status | Obs. |
|---|---|---|---|
| SP-18 | `AppRole`, `AuthUser.roles?` | ⬜ | |
| SP-19 | `AuthService.roles` e `hasAnyRole` | ⬜ | |
| SP-20 | `roleGuard` (`canActivate` + `data.roles`) | ⬜ | |
| SP-21 | Página e rota `/forbidden` | ⬜ | |
| SP-22 | Specs | ⬜ | |

## B5 — Erro grave

| ID | Item | Status | Obs. |
|---|---|---|---|
| SP-23 | Página e rota `/error?code=KCM-...` | ⬜ | |
| SP-24 | Serviço de resiliência com contadores e trava anti-loop | ⬜ | |
| SP-25 | Integração com `TelemetryErrorHandler` (só fatais) | ⬜ | |
| SP-26 | Painel estático de bootstrap no `index.html` | ⬜ | |
| SP-27 | Specs | ⬜ | |

## B6 — Interceptor de rede/API

| ID | Item | Status | Obs. |
|---|---|---|---|
| SP-28 | Interceptor (status 0, 429, 503, 5xx) | ⬜ | |
| SP-29 | `network-status.service` com Signals | ⬜ | |
| SP-30 | `Retry-After` e cooldown limitado | ⬜ | |
| SP-31 | Specs com `HttpTestingController` | ⬜ | |

## B7 — Banner de status

| ID | Item | Status | Obs. |
|---|---|---|---|
| SP-32 | `app-status-banner` 4+1 no shell | ⬜ | |
| SP-33 | Contagem regressiva do 429 e CTA "Entrar" | ⬜ | |
| SP-34 | Specs | ⬜ | |

## B8 — Sessão expirada

| ID | Item | Status | Obs. |
|---|---|---|---|
| SP-35 | Decisão por rota (login obrigatório vs pública) | ⬜ | |
| SP-36 | Sanitização do `returnUrl` | ⬜ | |
| SP-37 | Signin com diabinho dormindo (`reason=expired`) | ⬜ | |
| SP-38 | Specs | ⬜ | |

## B9 — Docs, E2E e fechamento

| ID | Item | Status | Obs. |
|---|---|---|---|
| SP-39 | Docs globais e `CHANGELOG` | ⬜ | |
| SP-40 | E2E/QA (Android, iPhone, desktop) | ⬜ | |
| SP-41 | Validação oficial (build, `test:ci`, `build:prod`, subida) | ⬜ | |
| SP-42 | Revisão final | ⬜ | |
