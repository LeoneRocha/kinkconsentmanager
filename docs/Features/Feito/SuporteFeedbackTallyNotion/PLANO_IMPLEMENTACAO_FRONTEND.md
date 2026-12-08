# Plano de Implementação Frontend — Suporte: Sugestões e Reportes (Tally + Notion)

**Projeto:** KinkConsentManager  
**Documento:** Plano técnico Frontend (Angular 22) — ondas SF-F0–SF-F4  
**Versão:** 1.0  
**Data:** 7 de Dezembro de 2026  
**Status:** ✅ Implementado no working directory (SF-F0–SF-F4; validar Jest/tsc/build localmente se o shell CI falhar)  
**Documento Funcional Vinculado:** [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md)  
**Índice:** [PLANO_IMPLEMENTACAO.md](./PLANO_IMPLEMENTACAO.md)

---

## 1. Diretrizes

1. **Configuração só via `environment`:** senha esperada, flags de habilitar e URLs/IDs Tally vivem em `environment.supportFeedback` (dev + prod). Nada hardcoded em templates.
2. **Feature flag:** `supportFeedback.enabled !== true` ⇒ link some do footer e a rota não entrega a página útil (404 amigável / redirect `/help` — escolher um e manter nos testes).
3. **Gate no cliente:** comparar a senha digitada com `invitePassword` (trim; comparação timing-safe opcional no F0). Sem chamada à API.
4. **Embeds sob demanda:** iframes Tally **só** após unlock bem-sucedido — não montar `src` no DOM enquanto bloqueado.
5. **Sessão de unlock:** `sessionStorage` (chave versionada, ex. `kcm_support_feedback_unlock_v1`) para não pedir senha a cada refresh na mesma aba; limpar no “Bloquear novamente” ou quando a senha do `environment` mudar (guardar hash/versão curta junto do flag).
6. **Standalone + OnPush + signals**, padrão 4+1 do projeto; i18n completo (`pt-BR` / `en-US` / `es-ES`); `npm.cmd run check:i18n`.
7. **CSP:** allowlist `https://tally.so` (e hosts de asset do embed, se o smoke exigir) em `frontend/nginx.conf`.
8. **Governança git** — não commit/push autônomo neste plano.

---

## 2. Ondas Frontend

```mermaid
flowchart LR
  F0["SF-F0 Env, rotas, i18n"] --> F1["SF-F1 Gate"]
  F1 --> F2["SF-F2 Página + Tally"]
  F2 --> F3["SF-F3 Footer + CSP"]
  F3 --> F4["SF-F4 QA"]
```

| Onda | Trabalho | Dependência |
| :--- | :--- | :--- |
| **SF-F0** | `AppSupportFeedbackConfig` no environment; rotas; módulo i18n `pages/support` | — |
| **SF-F1** | Componente/serviço de gate; validação local; sessionStorage | SF-F0 |
| **SF-F2** | Página `/support/feedback`; abas; iframes condicionais | SF-F1 + URLs Tally |
| **SF-F3** | Footer Suporte; CSP nginx; inject de build (opcional) | SF-F2 |
| **SF-F4** | Specs, check:i18n, tsc, build:prod, smoke | SF-F3 |

---

## 3. Configuração no `environment` (contrato fechado)

### 3.1. Interface

Estender `AppEnvironment` em `frontend/src/environments/environment.ts` (e espelho tipado/prod):

```ts
/** Canal de feedback convidado (Tally embeds + gate por senha local). */
export interface AppSupportFeedbackConfig {
  /** Master switch: false esconde footer link e desativa a página. */
  readonly enabled: boolean;
  /**
   * Senha de convite esperada (comparada no cliente).
   * Vazia + enabled=true ⇒ gate nunca libera (fail-closed).
   */
  readonly invitePassword: string;
  /** Formulário A — sugestão de melhoria. */
  readonly suggestion: {
    readonly enabled: boolean;
    /** URL de embed Tally (Standard), ex.: https://tally.so/embed/xxxx?... */
    readonly embedUrl: string;
  };
  /** Formulário B — reporte de erro. */
  readonly bugReport: {
    readonly enabled: boolean;
    readonly embedUrl: string;
  };
}

export interface AppEnvironment {
  // ...existentes
  readonly supportFeedback: AppSupportFeedbackConfig;
}
```

### 3.2. Valores iniciais (dev)

```ts
supportFeedback: {
  enabled: false,
  invitePassword: '',
  suggestion: { enabled: true, embedUrl: '' },
  bugReport: { enabled: true, embedUrl: '' },
},
```

Em **local**, para testar: `enabled: true`, `invitePassword` de desenvolvimento (não usar a senha de produção), e `embedUrl` dos forms de sandbox Tally.

### 3.3. Produção

`environment.prod.ts` parte com `enabled: false` e strings vazias até o pipeline injetar valores.

### 3.4. Injeção em build (recomendado, espelhar Google)

Estender o orchestrator / novo script (padrão `external-identity-config-updater.js`):

| Variável de pipeline | Campo |
| :--- | :--- |
| `KCM_SUPPORT_FEEDBACK_ENABLED` | `supportFeedback.enabled` (`true`/`false`) |
| `KCM_SUPPORT_FEEDBACK_INVITE_PASSWORD` | `supportFeedback.invitePassword` |
| `KCM_SUPPORT_FEEDBACK_SUGGESTION_ENABLED` | `supportFeedback.suggestion.enabled` |
| `KCM_SUPPORT_FEEDBACK_SUGGESTION_EMBED_URL` | `supportFeedback.suggestion.embedUrl` |
| `KCM_SUPPORT_FEEDBACK_BUG_REPORT_ENABLED` | `supportFeedback.bugReport.enabled` |
| `KCM_SUPPORT_FEEDBACK_BUG_REPORT_EMBED_URL` | `supportFeedback.bugReport.embedUrl` |

Documentar no guia de variáveis CI/App Settings quando a onda SF-F3 for executada (`ci-cd/azure-devops/...`).

### 3.5. Regras de habilitação efetiva

| Condição | Resultado |
| :--- | :--- |
| `enabled !== true` | Feature off (footer + rota) |
| `enabled` e `invitePassword.trim() === ''` | Gate visível, mas **nunca** libera (fail-closed) |
| `suggestion.enabled !== true` ou `embedUrl` vazio | Aba/card Sugestão oculto após unlock |
| `bugReport.enabled !== true` ou `embedUrl` vazio | Aba/card Reporte oculto após unlock |
| Ambos forms off com feature on | Página liberada mostra aviso i18n “formulários indisponíveis” |

---

## 4. Arquivos-alvo

Raiz: `frontend/src/`.

| Área | Caminho |
| :--- | :--- |
| Environments | `environments/environment.ts`, `environments/environment.prod.ts` |
| Build inject | `scripts/support-feedback-config-updater.js` (novo) + chamada em `environment-build-orchestrator.js` |
| Rotas | `app/core/routes/app-routes.config.ts` (`supportFeedback` segment/url/command/title) |
| App routes | `app/app.routes.ts` (lazy `support`) |
| Feature | `app/features/support/` (ou `feedback/`) — `pages/support-feedback-page/` |
| Gate | componente `support-feedback-gate/` e/ou serviço `support-feedback-unlock.service.ts` |
| Embed | componente dumb `support-tally-embed/` (recebe `embedUrl`, sandbox attrs) |
| Footer | `app/layouts/shell-footer.config.ts` + i18n `footerFeedbackLink` (ou equivalente) |
| i18n | `assets/i18n/pages/support/{pt-BR,en-US,es-ES}.json` (+ chave do footer em `common/`) |
| nginx | `frontend/nginx.conf` (`frame-src` / CSP) |
| Specs | page, gate, unlock service, footer visibility, routes |

---

## 5. Detalhamento por onda

### SF-F0 — Environment, rotas, i18n

1. Adicionar `AppSupportFeedbackConfig` + campo em `AppEnvironment`.
2. Defaults fail-closed em `environment.ts` / `environment.prod.ts`.
3. Rotas:

| Constante | Valor sugerido |
| :--- | :--- |
| Segment | `support/feedback` **ou** segmentos aninhados `support` + `feedback` |
| URL | `/support/feedback` |
| Title | i18n / `APP_ROUTE_TITLES.supportFeedback` |

4. Lazy route apontando para a page feature.
5. Namespace i18n `pages/support` — chaves mínimas:

| Chave | Uso (pt-BR exemplo) |
| :--- | :--- |
| `supportFeedbackTitle` | Sugestões e reportes |
| `supportFeedbackSubtitle` | Canal para convidados… |
| `supportFeedbackPasswordLabel` | Senha de convite |
| `supportFeedbackPasswordPlaceholder` | Digite a senha |
| `supportFeedbackUnlockCta` | Liberar acesso |
| `supportFeedbackUnlockError` | Não foi possível liberar o acesso. |
| `supportFeedbackLockCta` | Bloquear novamente |
| `supportFeedbackTabSuggestion` | Sugestão de melhoria |
| `supportFeedbackTabBug` | Reportar erro |
| `supportFeedbackUnavailable` | Formulários indisponíveis no momento. |
| `supportFeedbackDisabledRedirect` | (se usar mensagem em redirect) |
| `footerFeedbackLink` | Feedback (em `common`) |

6. Spec de rotas atualizado (`app-routes.config.spec.ts`).

### SF-F1 — Gate de senha

1. `SupportFeedbackUnlockService` (ou lógica na page):
   - `isFeatureEnabled()` ← `environment.supportFeedback.enabled`
   - `tryUnlock(password: string): boolean` ← compara com `invitePassword`
   - `isUnlocked` signal; persiste em `sessionStorage` só o flag (+ fingerprint curto da senha config, ex. length+simple hash, para invalidar se a config mudar no rebuild)
   - `lock()` limpa storage e signal
2. UI do gate: input password, submit, erro genérico, `title`/`aria-*` via i18n.
3. **Não** logar a senha digitada nem a do environment.
4. Specs: unlock OK/FAIL; fail-closed com senha vazia; restore de sessionStorage; lock.

### SF-F2 — Página + embeds Tally

1. `SupportFeedbackPageComponent`:
   - Se feature off → comportamento acordado (404 component / navigate help).
   - Se locked → só gate.
   - Se unlocked → tabs/cards conforme `suggestion` / `bugReport` efetivos.
2. `SupportTallyEmbedComponent`: `<iframe [src]="safeUrl" …>` com `DomSanitizer.bypassSecurityTrustResourceUrl` **somente** para URLs allowlisted (`https://tally.so/...`); rejeitar outros hosts.
3. Atributos iframe sugeridos: `title` i18n, `loading="lazy"`, `frameborder="0"`, largura 100%, altura mínima (~500px), permitir clipboard se Tally exigir.
4. Botão “Bloquear novamente” no header da página liberada.
5. Specs: sem iframe no DOM quando locked; iframe só com URL válida; aba oculta se form disabled.

### SF-F3 — Footer + CSP + inject

1. `SHELL_FOOTER_COLUMNS` → coluna `support`: novo link com `authVisibility: 'always'`, visibilidade adicional filtrada por `environment.supportFeedback.enabled` (helper no footer ou config factory).
2. `nginx.conf`: incluir `https://tally.so` (e, se necessário após smoke, `https://*.tally.so`) em `frame-src` / política CSP existente.
3. Script de inject de build + variáveis `KCM_SUPPORT_FEEDBACK_*`; documentar no guia CI.
4. Spec footer: link presente só com `enabled: true`.

### SF-F4 — QA

| Check | Comando / ação |
| :--- | :--- |
| i18n | `npm.cmd run check:i18n` |
| Unit | Jest da feature + footer + routes |
| Tipos | `npx.cmd tsc -p tsconfig.app.json --noEmit` (ou fluxo do repo) |
| Build | `npm.cmd run build:prod` |
| Smoke | `enabled=true`, senha de teste, enviar 1 sugestão + 1 bug; confirmar linhas no Notion |
| CSP | Embed carrega sem violação no console em build docker/nginx |

---

## 6. Jornada técnica (F0)

```mermaid
sequenceDiagram
  actor Guest as Convidado
  participant FE as /support/feedback
  participant Env as environment.supportFeedback
  participant Tally as Tally embed
  participant Notion as Notion DB

  Guest->>FE: Abre página
  FE->>Env: enabled?
  alt enabled=false
    FE-->>Guest: Feature off
  else enabled=true
    FE-->>Guest: Gate de senha
    Guest->>FE: Digita senha
    FE->>Env: password === invitePassword
    alt inválida
      FE-->>Guest: Erro genérico
    else válida
      FE-->>Guest: Abas + iframes (embedUrl)
      Guest->>Tally: Envia formulário
      Tally->>Notion: Sync nativa
    end
  end
```

---

## 7. Ops paralelo (não é código KCM, mas bloqueia SF-F2 smoke)

- [ ] Criar forms Tally A (sugestão) e B (reporte) com campos do levantamento §6
- [ ] Databases Notion + integração nativa Tally → Notion
- [ ] Copiar URLs Standard embed para config / pipeline
- [ ] Definir senha de convite de **produção** (só no secret do pipeline — não no git)
- [ ] Senha de **dev** distinta, pode ficar no `environment.ts` local se necessário

---

## 8. Critérios de aceite (espelho CA-SF-* do levantamento, ajustados ao F0 FE)

| ID | Critério |
| :--- | :--- |
| **CA-SF-01** | Com gate locked, nenhum `iframe` Tally no DOM |
| **CA-SF-02** | Senha correta (environment) libera embeds configurados e enabled |
| **CA-SF-03** | Envio Tally aparece no Notion (smoke ops) |
| **CA-SF-04** | `enabled: false` remove link do footer e impede uso da página |
| **CA-SF-05** | `invitePassword` vazio ⇒ unlock nunca sucede |
| **CA-SF-06** | Form `enabled: false` ou `embedUrl` vazio ⇒ aba/card oculto |
| **CA-SF-07** | i18n paritário + specs verdes + build prod OK |

> **Nota:** rate-limit de API (CA antigo do levantamento) **não se aplica** no F0 FE-only.

---

## 9. Riscos aceitos no F0

| Risco | Mitigação |
| :--- | :--- |
| Senha legível no bundle | Aceito; rotacionar via pipeline; não reutilizar senhas de contas reais |
| URL Tally descoberta após unlock / DevTools | Forms Tally podem ter proteção própria limitada; Notion só recebe spam se a URL vazar — rotacionar embed / fechar form no Tally se abuso |
| sessionStorage forgeável | Atacante local já tem o bundle; impacto baixo |

---

## 10. Histórico

| Versão | Data | Nota |
| :--- | :--- | :--- |
| 1.0 | 2026-12-07 | Plano FE inicial: gate e flags 100% no `environment`; sem backend F0 |
