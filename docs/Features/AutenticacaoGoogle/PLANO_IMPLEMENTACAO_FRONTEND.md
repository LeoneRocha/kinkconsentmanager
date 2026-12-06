# Plano de Implementação Frontend — Autenticação com Google sem Armazenamento de E-mail

**Projeto:** KinkConsentManager  
**Documento:** Plano Frontend (Angular 22 / Angular Material / ngx-translate)  
**Versão:** 1.0  
**Data:** 6 de Dezembro de 2026  
**Status:** ⬜ Não iniciado  
**Documento Funcional Vinculado:** [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md)  
**Plano Backend Vinculado:** [PLANO_IMPLEMENTACAO_BACKEND.md](./PLANO_IMPLEMENTACAO_BACKEND.md)  
**Checklist:** [CHECKLIST_IMPLEMENTACAO_PROGRESSO.md](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)

---

## 1. Diretrizes

1. **Sem e-mail na UI do fluxo Google:** nenhum campo de e-mail; o frontend **não decodifica** o `id_token` (não lê e-mail/nome/foto) — apenas o repassa ao backend.
2. **Feature flag por configuração:** `environment.googleClientId` vazio ⇒ botão e painéis Google ocultos.
3. **Carregamento sob demanda** do script GIS (`https://accounts.google.com/gsi/client`) apenas nas páginas que usam o botão; nada de `<script>` global no `index.html`.
4. **CSP mínima:** somente `https://accounts.google.com/gsi/*`.
5. **Reuso:** sessão via `AuthService.persistSessionState`; pós-login idêntico ao `handleLogin` do `signin-page`.
6. **Standalone components + signals**, seguindo o padrão do projeto; sem `innerHTML` cru.
7. **i18n completo** (pt-BR, en-US, es-ES) e `npm run check:i18n` obrigatório.
8. **Governança git** — não commit/push autônomo.

---

## 2. Ondas Frontend

```mermaid
flowchart LR
  F0["GA-F0 Env, models, i18n"] --> F1["GA-F1 GIS e AuthService"]
  F1 --> F2["GA-F2 Signin e Sign-up"]
  F1 --> F3["GA-F3 Perfil"]
  F2 --> F4["GA-F4 CSP"]
  F3 --> F4
  F4 --> F5["GA-F5 QA"]
```

| Onda | Trabalho | Dependência |
| :--- | :--- | :--- |
| GA-F0 | `googleClientId`, models (`hasPassword`, `hasEmail`, `linkedProviders`, `isNewAccount`), chaves i18n | — |
| GA-F1 | `GoogleIdentityService`, componente de botão, `AuthService.loginWithGoogle`, `AccountApiService` (link/unlink/login), interceptor | GA-F0 + backend GA-B3 |
| GA-F2 | Botão em `/signin` e `/sign_up`; nota em `/auth/forgot-password`; snackbar de conta nova | GA-F1 |
| GA-F3 | Perfil: contas vinculadas, alterar login, senha/exclusão condicionados | GA-F1 |
| GA-F4 | CSP em `nginx.conf` (todas as `location`) | GA-F2, GA-F3 |
| GA-F5 | Specs, `check:i18n`, `tsc`, `build:prod` | GA-F4 |

---

## 3. Arquivos-alvo

Raiz: `frontend/src/`.

| Área | Caminho |
| :--- | :--- |
| Environments | `environments/environment.ts`, `environments/environment.prod.ts` (interface `AppEnvironment` + `googleClientId`), `scripts/environment-build-orchestrator.js` (injeção por variável de build) |
| Models | `app/core/models/auth.model.ts` (`AuthUser` + `hasPassword`, `hasEmail`, `linkedProviders`; `LoginResponse` + `isNewAccount`; `GoogleLoginRequest`) |
| Tipos GIS | `app/core/models/google-identity.d.ts` (declarações mínimas de `google.accounts.id`) |
| Serviço GIS | `app/core/services/google-identity.service.ts` (novo) |
| Auth | `app/core/services/auth.service.ts` (`loginWithGoogle`, `buildAuthUrl` + `'google'`) |
| Conta | `app/core/services/account-api.service.ts` (`linkGoogle`, `unlinkGoogle`, `changeLogin`, `deleteAccount` com `googleIdToken?`) |
| Interceptor | `app/core/interceptors/auth.interceptor.ts` (`PUBLIC_AUTH_ENDPOINT_REGEX` + `google`) |
| Botão | `app/shared/components/google-sign-in-button/` (novo, standalone) |
| Páginas | `app/features/dashboard/pages/signin-page/`, `sign-up-page/`, `forgot-password-page/` |
| Perfil | `app/features/profile/components/linked-accounts-panel/` (novo), `change-login-panel/` (novo), `change-password-panel/`, `delete-account-panel/`, página de perfil (composição) |
| i18n | `assets/i18n/pages/auth/{pt-BR,en-US,es-ES}.json`, `assets/i18n/pages/profile/{pt-BR,en-US,es-ES}.json` |
| CSP | `frontend/nginx.conf` |

---

## 4. Detalhamento por onda

### GA-F0 — Environment, models, i18n

```ts
export interface AppEnvironment {
  // ...existentes
  googleClientId: string; // '' desabilita a feature
}
```

```ts
export interface AuthUser {
  id: number;
  login: string;
  hasPassword: boolean;
  hasEmail: boolean;
  linkedProviders: ExternalLoginProvider[];
}
export type ExternalLoginProvider = 'google';
```

Chaves i18n (prefixo `ui`, nomes sugeridos):

| Namespace | Chaves |
| :--- | :--- |
| `pages/auth` | `authGoogleDivider` ("ou"), `authGooglePrivacyNotice`, `authGoogleAccountCreated` (com `{{login}}`), `authGoogleUnavailable`, `authGoogleError`, `authForgotGoogleNote` |
| `pages/profile` | `profileLinkedAccountsTitle`, `profileLinkedAccountsDescription`, `profileGoogleLinked`, `profileGoogleNotLinked`, `profileGoogleLink`, `profileGoogleUnlink`, `profileGoogleUnlinkConfirm`, `profileGoogleUnlinkRequiresPassword`, `profileGoogleAlreadyLinkedOther`, `profileChangeLoginTitle`, `profileChangeLoginField`, `profileChangeLoginSubmit`, `profileChangeLoginSuccess`, `profileChangeLoginConflict`, `profilePasswordNotSetInfo`, `profileDeleteGoogleReauth` |

Mapear MessageKeys do backend (`Auth.Google*`, `Account.PasswordNotSet`, `Account.LoginChanged`) em `AUTH_MESSAGE_KEYS`.

**DoD:** `check:i18n` OK; `tsc` OK.

### GA-F1 — Serviço GIS, AuthService, AccountApi, interceptor

`GoogleIdentityService` (`providedIn: 'root'`):

- `isEnabled(): boolean` ⇒ `!!environment.googleClientId`.
- `load(): Promise<void>` — injeta `<script src="https://accounts.google.com/gsi/client" async>` uma única vez (`DOCUMENT`), com timeout e erro tratado (`authGoogleUnavailable`).
- `renderButton(host: HTMLElement, options, onCredential: (idToken: string) => void)` — chama `google.accounts.id.initialize({ client_id, callback, ux_mode: 'popup', use_fedcm_for_prompt: true, auto_select: false })` e `renderButton` com `locale` da cultura ativa.
- `cancel()` no destroy; **não** usar One Tap automático (`prompt()`) nesta fase.
- SSR/testes: guardas para `window` indefinido; mockável.

`GoogleSignInButtonComponent` (standalone):

- `@Input() mode: 'signin' | 'link' | 'reauth'`; `@Output() credential = new EventEmitter<string>()`.
- Renderiza via `GoogleIdentityService` em `afterNextRender`; estado de carregamento/erro com texto i18n.

`AuthService`:

```ts
loginWithGoogle(idToken: string): Observable<LoginResponse> {
  return this.http.post<ServiceResponse<LoginResponse>>(this.buildAuthUrl('google'), { idToken })
    .pipe(map(unwrap), tap(r => this.persistSessionState(r)));
}
```

- `buildAuthUrl`: incluir `'google'` na união de ações.
- `auth.interceptor.ts`: incluir `google` em `PUBLIC_AUTH_ENDPOINT_REGEX`.

`AccountApiService`: `linkGoogle(idToken)`, `unlinkGoogle()`, `changeLogin(login)`, `deleteAccount({ currentPassword?, googleIdToken?, confirmation })`; após `changeLogin`/`link`/`unlink`, atualizar o `AuthUser` na sessão (recarregar `me`).

**DoD:** specs dos serviços (script carregado uma vez; erro de load; payload correto; persistência de sessão; regex do interceptor).

### GA-F2 — Signin, Sign-up, Forgot

- `signin-page` e `sign-up-page`: divisor "ou" + `<app-google-sign-in-button mode="signin">` acima/abaixo do formulário (seguir layout atual); `@if (google.isEnabled())`.
- Handler: `loginWithGoogle` → se `isNewAccount`, snackbar `authGoogleAccountCreated` com o login e ação "Alterar" → `/profile`; depois o mesmo fluxo de `handleLogin` (autosave sync + navegação ao dashboard).
- Exibir `authGooglePrivacyNotice` próximo ao botão (não guardamos e-mail; perda da conta Google = perda de acesso).
- Erros: 401 ⇒ `authGoogleError`; 403 ⇒ mensagem de conta inativa existente; 503 ⇒ `authGoogleUnavailable`.
- `forgot-password-page`: nota `authForgotGoogleNote`.

**DoD:** specs das páginas (botão oculto sem clientId; sucesso; conta nova; erros).

### GA-F3 — Perfil

| Painel | Comportamento |
| :--- | :--- |
| `linked-accounts-panel` (novo) | Mostra Google vinculado/não vinculado. Não vinculado ⇒ botão GIS `mode="link"` → `linkGoogle`. Vinculado ⇒ "Desvincular" com diálogo de confirmação; desabilitado com `profileGoogleUnlinkRequiresPassword` se `!hasPassword`. 409 ⇒ `profileGoogleAlreadyLinkedOther`. |
| `change-login-panel` (novo) | Campo com validadores iguais ao cadastro (3–50, `^[a-zA-Z0-9_-]+$`); 409 ⇒ `profileChangeLoginConflict`; sucesso atualiza cabeçalho/sessão. |
| `change-password-panel` | `@if (user.hasPassword)`; senão `profilePasswordNotSetInfo`. |
| `delete-account-panel` | `hasPassword` ⇒ fluxo atual; senão botão GIS `mode="reauth"` captura novo `id_token` + campo `DELETE` → `deleteAccount({ googleIdToken, confirmation })`. 401 mismatch ⇒ mensagem específica. |

**DoD:** specs dos quatro painéis (estados com/sem senha, com/sem vínculo, erros).

### GA-F4 — CSP (`frontend/nginx.conf`)

Atualizar **todas** as diretivas `Content-Security-Policy` (há múltiplos blocos `location`):

| Diretiva | Acrescentar |
| :--- | :--- |
| `script-src` | `https://accounts.google.com/gsi/client` |
| `frame-src` | `https://accounts.google.com/gsi/` |
| `connect-src` | `https://accounts.google.com/gsi/` |
| `style-src` | `https://accounts.google.com/gsi/style` |

Se `Cross-Origin-Opener-Policy` estiver definido, usar `same-origin-allow-popups` nas páginas com o botão (exigência do popup GIS). Validar no navegador sem violações no console.

**DoD:** botão renderiza em container local com o nginx de produção; nenhuma outra origem liberada.

### GA-F5 — QA

- `npm run test:ci` (specs novos e existentes de auth/perfil).
- `npm run check:i18n`.
- `npx tsc -p tsconfig.app.json --noEmit`.
- `npm run build:prod`.
- Smoke manual com ClientId de desenvolvimento (origem `http://localhost:4200` cadastrada no Google Cloud Console).

---

## 5. Testes mínimos

| Alvo | Casos |
| :--- | :--- |
| `GoogleIdentityService` | carregamento único; timeout/erro; desabilitado sem clientId |
| `GoogleSignInButtonComponent` | emite `credential`; estado de erro |
| `AuthService` | `loginWithGoogle` payload + persistência; `buildAuthUrl('google')` |
| Interceptor | rota `auth/google` pública (sem Bearer, sem refresh) |
| `AccountApiService` | link/unlink/changeLogin/delete com token |
| Páginas | signin/sign-up/forgot conforme GA-F2 |
| Perfil | quatro painéis conforme GA-F3 |

---

## 6. Riscos e mitigações (Frontend)

| Risco | Mitigação |
| :--- | :--- |
| CSP bloqueia GIS ou libera demais | Liberar apenas `accounts.google.com/gsi/*`; validar em build de produção |
| Bloqueadores de terceiros / navegadores sem cookies de terceiros | `use_fedcm_for_prompt`; mensagem `authGoogleUnavailable`; login/senha continua disponível |
| Script GIS lento | Carregamento sob demanda com estado de loading |
| Usuário confunde conta Google com conta existente | Aviso de privacidade + painel de vínculo no perfil |
| Vazamento do `id_token` em logs do navegador/telemetria | Não logar; não enviar ao App Insights; não persistir em storage |

---

## 7. Sequência sugerida

1. GA-F0 assim que os contratos do backend (GA-B0) estiverem definidos.
2. GA-F1 com mocks; integrar quando GA-B3 estiver disponível.
3. GA-F2 e GA-F3 em paralelo.
4. GA-F4 antes do smoke em ambiente com nginx.
5. GA-F5 e INT.

---

## 8. Fora de escopo deste plano

- Google One Tap automático e `auto_select`.
- Outros provedores.
- Exibir avatar/nome vindos do Google (proibido por design).
- Definir senha para conta Google-only.
