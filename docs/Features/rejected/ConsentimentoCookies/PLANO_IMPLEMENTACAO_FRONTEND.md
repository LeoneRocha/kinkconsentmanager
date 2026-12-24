# Plano de Implementação Frontend — ConsentimentoCookies

> 🗄️ **Arquivada em 17/12/2026 por decisão do PO.** Não será implementada. Motivo: o Google Analytics transfere ao Google o comportamento de acesso das pessoas, e o produto não quer capturar dados de uso (referência do PO: a FetLife não usa isso). Sem ferramenta de estatística com cookies, o aviso de cookies também não é necessário. Mantida só como registro; para reabrir, o PO precisa rever essa decisão.

**Referências:** [`LEVANTAMENTO_FUNCIONAL_TECNICO.md`](./LEVANTAMENTO_FUNCIONAL_TECNICO.md), [`CHECKLIST_IMPLEMENTACAO_PROGRESSO.md`](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md), [Guia do Google Analytics](../../../Improvements/GUIA_GOOGLE_ANALYTICS.md)

Escopo: só frontend (e docs). Backend intocado. Pré-requisito: decisões D-01 a D-08 do levantamento aprovadas pelo PO.

Fluxo de agentes: `arquiteto` revisa este plano → `implementador` executa bloco a bloco → `ux` (só com aprovação explícita do PO) no B3 → `auxiliar` valida → `qa` no B7 → `revisor` → commit manual.

Atualizar o [checklist de progresso](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) no início (🟨) e no fim (✅) de cada bloco.

## P0 — Aviso de cookies e consentimento

### B1 — Configuração
- `ui-behavior.json`: novo bloco `cookieConsent` com `policyVersion` (`"1"`) e `renewAfterDays` (`365`).
  - `ui-behavior.schema.json` com descrição de cada chave; tipo `AppCookieConsentConfig` em `ui-behavior.config.ts`.
  - `ui-behavior-config-updater.js`: override opcional `KCM_COOKIE_CONSENT_POLICY_VERSION` (string não vazia, até 20 caracteres, `[A-Za-z0-9._-]`).
  - README de `core/config/` atualizado.
- `environments/` (`environment.ts` e `environment.prod.ts`): bloco `analytics: { enabled: false, measurementId: '' }` e tipo `AppAnalyticsConfig`.
- `scripts/analytics-config-updater.js` (`KCM_GA_ENABLED`, `KCM_GA_MEASUREMENT_ID` com `^G-[A-Z0-9]{6,12}$`), chamado pelo `environment-build-orchestrator.js`. Inválido ou ausente mantém desligado.
- CI/CD: variáveis repassadas nos workflows do GitHub (`.github/workflows/` e o espelho `ci-cd/github/`), `Dockerfile` (`ARG`/`ENV`) e `--build-arg` dos builds Docker. Documentar em `ci-cd/github/GUIA_GITHUB_ACTIONS_AZURE.md`.
- Testes: schema e valores do JSON; updater (valores válidos, inválidos, ausentes); environment com padrão desligado.

### B2 — Estado do consentimento (`CookieConsentService`)
- `core/services/cookie-consent.service.ts`, estendendo `BaseStateService<CookieConsentState>`:
  - Estado: `status: 'unknown' | 'granted' | 'denied'`, `preferencesOpen: boolean`.
  - `hasOptionalTools`: `computed`, verdadeiro quando `analytics.enabled` com ID válido (D-01).
  - `bannerVisible`: `computed` = `hasOptionalTools && (status === 'unknown' || preferencesOpen)`.
  - `accept()`, `reject()`, `openPreferences()`, `closePreferences()`.
  - Leitura síncrona no construtor de `kcm:cookie-consent` via `StorageService.getLocal`; valida forma, `policyVersion` e validade (`renewAfterDays`). Inválido → `unknown`.
  - Relógio injetável (`COOKIE_CONSENT_CLOCK`, epoch ms) para testes.
  - Storage indisponível: a escolha vale só na memória da página (sem erro).
- Exportar no barrel `core/services/index.ts`.
- Testes: primeira visita, aceitar, recusar, persistência entre instâncias, versão mudou, expirou, valor corrompido, storage indisponível, `hasOptionalTools` falso esconde tudo.

### B3 — Aviso na tela (`CookieConsentBannerComponent`)
- `layouts/app-cookie-consent-banner/` (4+1, `OnPush`, sem template inline), incluído em `app.component.html` depois do `<app-footer />`.
- Conteúdo: texto curto, link "Política de privacidade" (`routerLink` para `/privacy`), botões "Recusar" e "Aceitar" de **mesmo tamanho e destaque** (estilo dos botões de formulário do projeto). Sem "x" (D-07); se o PO quiser "x", ele chama `reject()`.
- Acessibilidade: `<section role="region" [attr.aria-label]>`, título visualmente oculto, foco não aprisionado, ordem de tabulação natural, `title`/`aria-label` em i18n. Ao abrir pela preferência, o foco vai para o aviso; ao fechar, volta ao link que abriu.
- Layout:
  - Celular: barra fixa no rodapé, largura total, `padding-bottom: calc(… + env(safe-area-inset-bottom))`.
  - Telas largas: cartão fixo no canto inferior esquerdo, largura máxima ~420px (o toast fica à direita).
  - Tokens `--kcm-*` (funciona nos 4 temas e no alto contraste); animação de entrada curta, desligada com movimento reduzido.
  - Escondido enquanto o loading inicial, o easter egg ou um diálogo modal estão visíveis (RF-08).
  - Reservar espaço no fim da página (`padding-bottom` no shell) enquanto o aviso estiver visível, para não cobrir o último botão.
- i18n: novo módulo `assets/i18n/cookie-consent/{pt-BR,en-US,es-ES}.json`, registrado no `CompositeTranslateLoader` e no `scripts/check-i18n-keys.mjs`. Chaves: `cookieConsentTitle`, `cookieConsentMessage`, `cookieConsentAccept`, `cookieConsentReject`, `cookieConsentPolicyLink`, `cookieConsentRegionLabel`, `cookieConsentPreferences`, `cookieConsentCurrentGranted`, `cookieConsentCurrentDenied`.
- Testes: aparece só com `bannerVisible`; botões chamam o serviço; some depois da escolha; textos e ARIA traduzidos; escondido com loading/easter egg; foco ao abrir pelas preferências.

### B4 — Rodapé e política de privacidade
- Rodapé (`shell-footer.config.ts` / `app-footer`): item "Preferências de cookies" na coluna de Privacidade/Termos, visível só com `hasOptionalTools`. É um `<button>` (não link), que chama `openPreferences()`.
- Página `/privacy`: na seção 9, botão "Gerenciar cookies" com o mesmo comportamento.
- Textos da política nos 3 idiomas (`assets/i18n/pages/info/privacy/`), seção 9 reescrita:
  - Cookies necessários (sessão `HttpOnly`) e armazenamento local (preferências, rascunho cifrado).
  - Cookies de estatística opcionais: ferramenta (Google Analytics 4), operador (Google), finalidade, cookies (`_ga`, `_ga_<id>`), retenção configurada no GA4, sem anúncios e sem Google Signals.
  - Que respostas, notas e links compartilhados nunca são enviados.
  - Como aceitar, recusar e retirar o consentimento.
- Ajustar a data de atualização da política e, se a versão do texto de consentimento mudar, subir `policyVersion`.
- Testes: botão do rodapé visível/oculto conforme `hasOptionalTools`; clique reabre o aviso; botão da página de privacidade; `check:i18n`.

## P1 — Ferramentas condicionadas ao consentimento

### B5 — Google Analytics 4 (`AnalyticsService`)
Implementação descrita no [guia do GA4](../../../Improvements/GUIA_GOOGLE_ANALYTICS.md), seção 5. Resumo:
- `core/services/analytics.service.ts`: `effect` sobre `CookieConsentService.status`. Com `granted` e build ligado: cria `dataLayer`/`gtag` no bundle (sem script inline), Consent Mode v2 (`ad_*` sempre `denied`, `analytics_storage` `granted`), injeta `https://www.googletagmanager.com/gtag/js?id=<id>` uma única vez e configura `send_page_view: false`, `allow_google_signals: false`, `allow_ad_personalization_signals: false`.
- `page_view` em cada `NavigationEnd`, com caminho sanitizado e `page_title` da rota.
- Com `denied` depois de `granted`: `gtag('consent', 'update', { analytics_storage: 'denied' })` e apagar `_ga*` (utilitário de cookies).
- Iniciado por `provideAppInitializer` sem `await` em `app.config.ts`.
- CSP no `frontend/nginx.conf` (6 ocorrências): `script-src` + `https://www.googletagmanager.com`; `connect-src` + `https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com`; `img-src` + `https://*.google-analytics.com https://www.googletagmanager.com`.
- Testes: sem consentimento nenhum `<script>`; com consentimento um único `<script>`; `page_view` com `/checklist/shared/:token` mascarado e sem query; revogar apaga cookies e atualiza o consent; build com ID inválido não faz nada; spec do `nginx.conf` (se existir) com os domínios.

### B6 — Application Insights sem cookies e limpeza
- `TELEMETRY_SDK_LOADER`: `disableCookiesUsage: true` (D-03). Teste do config passado ao SDK.
- `core/utils/cookie-cleanup.helper.ts`: apaga cookies por prefixo (`_ga`, `ai_`) no domínio atual e no pai, com `path=/` e `max-age=0`. Sem regex com backtracking (Sonar S5852).
- `R-GOV-ACCOUNT-DELETION`: `DeleteAccountPanelComponent.onConfirmDelete` apaga os cookies de estatística (a escolha fica, D-06). Logout não mexe no consentimento.
- Testes do utilitário (vários cookies, domínio pai, nenhum cookie) e da exclusão de conta.

## P2 — Validação e documentação

### B7 — Validação ponta a ponta
- `auxiliar`: `tsc` (app e spec), Prettier, `check:i18n`, `test:ci`, `test:coverage`, `build:prod`.
- `qa` (aplicação local com `KCM_GA_ENABLED=true` e um ID de teste):
  - Primeira visita: aviso aparece; DevTools Network sem requisição ao Google.
  - Recusar: aviso some; F5 não volta a perguntar; sem requisição ao Google.
  - Aceitar: `gtag/js` carrega; GA4 Tempo real mostra as páginas; link compartilhado aparece como `/checklist/shared/:token`.
  - Preferências no rodapé: reabre; trocar para Recusar apaga `_ga*`.
  - Mudar `policyVersion`: aviso volta.
  - Celular (Android/iPhone/PWA): aviso não cobre o botão principal do checklist nem o toast; teclado e leitor de tela.

### B8 — Documentação
- `docs/README.md`: regra de negócio nova ("estatística só com consentimento") e jornada.
- `docs/ARCHITECTURE.md`: `CookieConsentService`, `AnalyticsService`, módulo i18n `cookie-consent/`, CSP.
- `docs/README-TECNICO.md`: variáveis `KCM_GA_*` e `KCM_COOKIE_CONSENT_POLICY_VERSION`; como testar.
- `docs/Improvements/GUIA_GOOGLE_ANALYTICS.md`: status "implementado" e links para esta feature.
- Mover esta pasta para `docs/Features/done/` ao concluir (se a feature for reaberta).

## Arquivos previstos

| Arquivo | Bloco | Ação |
|---|---|---|
| `frontend/src/app/core/config/ui-behavior.json`, `.schema.json`, `ui-behavior.config.ts`, `README.md` | B1 | alterar |
| `frontend/scripts/ui-behavior-config-updater.js`, `analytics-config-updater.js` (novo), `environment-build-orchestrator.js` | B1 | alterar/criar |
| `frontend/src/environments/environment.ts`, `environment.prod.ts` | B1 | alterar |
| `.github/workflows/*.yml`, `ci-cd/github/*.yml`, `frontend/Dockerfile`, `ci-cd/github/GUIA_GITHUB_ACTIONS_AZURE.md` | B1 | alterar |
| `frontend/src/app/core/services/cookie-consent.service.ts` (+ spec), `index.ts` | B2 | criar/alterar |
| `frontend/src/app/layouts/app-cookie-consent-banner/` (4+1) | B3 | criar |
| `frontend/src/app/app.component.html`, `.scss` | B3 | alterar |
| `frontend/src/assets/i18n/cookie-consent/{pt-BR,en-US,es-ES}.json`, `composite-translate.loader.ts`, `scripts/check-i18n-keys.mjs` | B3 | criar/alterar |
| `frontend/src/app/layouts/app-footer/`, `shell-footer.config.ts` | B4 | alterar |
| `frontend/src/app/features/info/pages/privacy-page/`, `assets/i18n/pages/info/privacy/*.json` | B4 | alterar |
| `frontend/src/app/core/services/analytics.service.ts` (+ spec), `app.config.ts`, `frontend/nginx.conf` | B5 | criar/alterar |
| `frontend/src/app/core/services/telemetry.service.ts`, `core/utils/cookie-cleanup.helper.ts` (+ spec), `delete-account-panel.component.ts` | B6 | alterar/criar |

## Critérios de aceite

1. Sem consentimento, nenhuma requisição a domínios do Google Analytics (verificado no Network e em teste).
2. "Aceitar" e "Recusar" com o mesmo destaque; recusar não volta a perguntar antes de `renewAfterDays`.
3. Retirar o consentimento apaga `_ga*` e para a coleta sem recarregar.
4. Nenhum token de link compartilhado, query string, resposta ou dado de perfil nas requisições ao Google.
5. Build sem `KCM_GA_ENABLED`/ID válido: sem aviso, sem link no rodapé, comportamento idêntico ao atual.
6. Aviso acessível (teclado, leitor de tela, alto contraste) e sem cobrir ações no celular.
7. Política de privacidade atualizada nos 3 idiomas; `check:i18n` limpo; suíte Jest e `build:prod` aprovados.
