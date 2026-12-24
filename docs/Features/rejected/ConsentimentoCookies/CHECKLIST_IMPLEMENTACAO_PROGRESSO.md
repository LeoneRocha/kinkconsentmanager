# Checklist de Implementação e Progresso — ConsentimentoCookies

**Projeto:** KinkConsentManager · **Feature:** `ConsentimentoCookies`
**Referências:** `LEVANTAMENTO_FUNCIONAL_TECNICO.md`, `PLANO_IMPLEMENTACAO_FRONTEND.md`
**Legenda:** ⬜ Pendente · 🟨 Em andamento · ✅ Concluído · ⛔ Bloqueado · 🗄️ Arquivado
**Atualizado em:** 17/12/2026 (DOCS concluído; feature arquivada pelo PO)

## Decisões do PO registradas

- **17/12/2026 — Feature arquivada.** O PO decidiu não usar Google Analytics: ele transfere ao Google o comportamento de acesso das pessoas, e o produto não quer capturar dados de uso (referência: a FetLife não usa). Sem estatística com cookies, o aviso de cookies não é necessário. B1 a B8 não serão feitos.

## Visão geral

| Bloco | Tema | Prioridade | Status |
|---|---|---|---|
| DOCS | Docs da feature | P0 | ✅ |
| B1 | Configuração (`cookieConsent`, `analytics`, env de build, CI/CD) | P0 | 🗄️ Arquivado |
| B2 | Estado do consentimento (`CookieConsentService`) | P0 | 🗄️ Arquivado |
| B3 | Aviso na tela (`CookieConsentBannerComponent` + i18n) | P0 | 🗄️ Arquivado |
| B4 | Rodapé e política de privacidade | P0 | 🗄️ Arquivado |
| B5 | Google Analytics 4 (`AnalyticsService` + CSP) | P1 | 🗄️ Arquivado |
| B6 | Application Insights sem cookies e limpeza de cookies | P1 | 🗄️ Arquivado |
| B7 | Validação ponta a ponta | P2 | 🗄️ Arquivado |
| B8 | Documentação geral e arquivamento | P2 | 🗄️ Arquivado |

## DOCS

| ID | Item | Status | Obs. |
|---|---|---|---|
| CK-01 | `LEVANTAMENTO_FUNCIONAL_TECNICO.md` | ✅ | 2026-12-17 |
| CK-02 | `PLANO_IMPLEMENTACAO_FRONTEND.md` | ✅ | 2026-12-17 |
| CK-03 | `CHECKLIST_IMPLEMENTACAO_PROGRESSO.md` | ✅ | 2026-12-17 |
| CK-04 | Aprovação das decisões D-01 a D-08 pelo PO | ⛔ | Feature arquivada em 17/12/2026 |

## B1 — Configuração

| ID | Item | Status | Obs. |
|---|---|---|---|
| CK-05 | Bloco `cookieConsent` (`policyVersion`, `renewAfterDays`) no JSON, schema, tipo e README da config | ⬜ | |
| CK-06 | Override `KCM_COOKIE_CONSENT_POLICY_VERSION` no `ui-behavior-config-updater.js` | ⬜ | |
| CK-07 | `analytics` nos environments + `analytics-config-updater.js` no orquestrador | ⬜ | ID validado por `^G-[A-Z0-9]{6,12}$` |
| CK-08 | `KCM_GA_ENABLED` / `KCM_GA_MEASUREMENT_ID` nos workflows, espelho `ci-cd/github/`, `Dockerfile` e guia do GitHub Actions | ⬜ | |
| CK-09 | Specs do JSON, schema e updaters | ⬜ | |

## B2 — Estado do consentimento

| ID | Item | Status | Obs. |
|---|---|---|---|
| CK-10 | `CookieConsentService` (`BaseStateService`, `status`, `bannerVisible`, `hasOptionalTools`, `accept`, `reject`, `openPreferences`) | ⬜ | |
| CK-11 | Persistência `kcm:cookie-consent` via `StorageService` (versão, validade, valor corrompido, storage indisponível) | ⬜ | |
| CK-12 | Spec do serviço (AAA, relógio injetável) | ⬜ | |

## B3 — Aviso na tela

| ID | Item | Status | Obs. |
|---|---|---|---|
| CK-13 | `layouts/app-cookie-consent-banner/` (4+1, `OnPush`) incluído no shell | ⬜ | |
| CK-14 | Layout celular (safe-area) e desktop (cartão no canto), 4 temas e alto contraste, movimento reduzido | ⬜ | |
| CK-15 | Oculto com loading inicial, easter egg e diálogos; espaço reservado no fim da página | ⬜ | |
| CK-16 | Módulo i18n `cookie-consent/` nos 3 idiomas, loader e `check-i18n-keys.mjs` | ⬜ | |
| CK-17 | Spec do componente (visibilidade, botões, ARIA, foco) | ⬜ | |
| CK-18 | Revisão `ux` (só com aprovação explícita do PO) | ⬜ | |

## B4 — Rodapé e política

| ID | Item | Status | Obs. |
|---|---|---|---|
| CK-19 | Botão "Preferências de cookies" no rodapé (só com `hasOptionalTools`) | ⬜ | |
| CK-20 | Botão "Gerenciar cookies" na seção 9 de `/privacy` | ⬜ | |
| CK-21 | Seção 9 da política reescrita nos 3 idiomas | ⬜ | |
| CK-22 | Specs do rodapé e da página de privacidade; `check:i18n` | ⬜ | |

## B5 — Google Analytics 4

| ID | Item | Status | Obs. |
|---|---|---|---|
| CK-23 | `AnalyticsService` (carrega só com `granted`, Consent Mode v2, sem script inline) | ⬜ | |
| CK-24 | `page_view` em `NavigationEnd` com caminho sanitizado (`/checklist/shared/:token`, sem query) | ⬜ | |
| CK-25 | Revogação: `consent update` + limpeza de `_ga*` | ⬜ | |
| CK-26 | Inicialização em `app.config.ts` sem bloquear o bootstrap | ⬜ | |
| CK-27 | CSP do `nginx.conf` (6 ocorrências) | ⬜ | |
| CK-28 | Spec do serviço (sem consentimento = nenhum script; token mascarado; revogação) | ⬜ | |

## B6 — Application Insights e limpeza

| ID | Item | Status | Obs. |
|---|---|---|---|
| CK-29 | `disableCookiesUsage: true` no `TELEMETRY_SDK_LOADER` | ⬜ | D-03 |
| CK-30 | `core/utils/cookie-cleanup.helper.ts` (sem regex com backtracking) + spec | ⬜ | |
| CK-31 | Exclusão de conta apaga cookies de estatística (`R-GOV-ACCOUNT-DELETION`) + spec | ⬜ | Consentimento fica (D-06) |

## B7 — Validação

| ID | Item | Status | Obs. |
|---|---|---|---|
| CK-32 | `auxiliar`: tsc, Prettier, `check:i18n`, `test:ci`, `test:coverage`, `build:prod` | ⬜ | |
| CK-33 | `qa`: roteiro do plano (B7), incluindo Network sem Google antes do consentimento | ⬜ | |
| CK-34 | `revisor`: `git diff` e `git status` | ⬜ | |

## B8 — Documentação

| ID | Item | Status | Obs. |
|---|---|---|---|
| CK-35 | `docs/README.md`, `ARCHITECTURE.md`, `README-TECNICO.md` | ⬜ | |
| CK-36 | Guia do GA4 com status "implementado" | ⬜ | |
| CK-37 | Mover a pasta para `docs/Features/done/` | ⬜ | |
