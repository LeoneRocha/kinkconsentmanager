# Plano de Implementação Frontend — Autenticação Externa (Google) sem Armazenamento de E-mail

**Projeto:** KinkConsentManager  
**Documento:** Plano Frontend (Angular 22 / Angular Material / ngx-translate)  
**Versão:** 1.2  
**Data:** 7 de Dezembro de 2026  
**Status:** [/] Implementado e revisado (GA-F0..GA-F5 concluídos; pendente smoke nginx/produção com Client ID)  
**Documento Funcional Vinculado:** [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md)  
**Plano Backend Vinculado:** [PLANO_IMPLEMENTACAO_BACKEND.md](./PLANO_IMPLEMENTACAO_BACKEND.md)  
**Checklist:** [CHECKLIST_IMPLEMENTACAO_PROGRESSO.md](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)  
**Guia de configuração:** [GUIA_CONFIGURACAO_GOOGLE_OIDC.md](./GUIA_CONFIGURACAO_GOOGLE_OIDC.md)

---

## 1. Diretrizes

1. **Sem e-mail na UI do fluxo externo:** nenhum campo de e-mail; o frontend **não decodifica** o `id_token` (não lê e-mail/nome/foto) — apenas o repassa ao backend.
2. **Genérico por provedor:** páginas e painéis conhecem apenas `ExternalIdentityProvider` e a abstração `ExternalIdentityClient`; o que é específico do Google (GIS) vive somente em `GoogleIdentityClient`.
3. **Feature flag por configuração:** `environment.externalIdentity.google.enabled === true` **e** `clientId` preenchido ⇒ provedor visível (`enabled: false` mantém o botão/fluxo oculto mesmo com `clientId` preenchido).
4. **Carregamento sob demanda** do SDK do provedor (GIS: `https://accounts.google.com/gsi/client`); nada de `<script>` global no `index.html`.
5. **CSP mínima + COOP compatível com popup.**
6. **Reuso:** sessão via `AuthService.persistSessionState`; pós-login idêntico ao `handleLogin` do `signin-page`.
7. **Standalone components + signals**, seguindo o padrão do projeto; sem `innerHTML` cru.
8. **`id_token` efêmero:** nunca em storage, logs, App Insights ou estado global.
9. **i18n completo** (pt-BR, en-US, es-ES) e `npm run check:i18n` obrigatório.
10. **Governança git** — não commit/push autônomo.

---

## 2. Ondas Frontend

```mermaid
flowchart LR
  F0["GA-F0 Env, models, i18n"] --> F1["GA-F1 Clients e APIs"]
  F1 --> F2["GA-F2 Signin e Sign-up"]
  F1 --> F3["GA-F3 Perfil"]
  F2 --> F4["GA-F4 nginx CSP e COOP"]
  F3 --> F4
  F4 --> F5["GA-F5 QA"]
```

| Onda | Trabalho | Dependência |
| :--- | :--- | :--- |
| GA-F0 | `externalIdentity` no environment, models (`ExternalIdentityProvider`, `hasPassword`, `hasEmail`, `linkedProviders`, `isNewAccount`), chaves i18n | — |
| GA-F1 | `ExternalIdentityClient` + `GoogleIdentityClient` + registro; `ExternalSignInButtonComponent`; `AuthService.loginWithExternalProvider`; `AccountApiService`; interceptor | GA-F0 + backend GA-B3 |
| GA-F2 | Botão em `/signin` e `/sign_up`; nota em `/auth/forgot-password`; snackbar de conta nova | GA-F1 |
| GA-F3 | Perfil: contas vinculadas, alterar login, senha/exclusão condicionados | GA-F1 |
| GA-F4 | `nginx.conf`: CSP e COOP em todas as `location` | GA-F2, GA-F3 |
| GA-F5 | Specs, `check:i18n`, `tsc`, `build:prod` | GA-F4 |

---

## 3. Arquivos-alvo

Raiz: `frontend/src/`.

| Área | Caminho |
| :--- | :--- |
| Environments | `environments/environment.ts`, `environments/environment.prod.ts` (interface `AppEnvironment` + `externalIdentity`), `scripts/environment-build-orchestrator.js` (injeção por variável de build `KCM_GOOGLE_CLIENT_ID`) |
| Models | `app/core/models/auth.model.ts` (`AuthUser` + `hasPassword`, `hasEmail`, `linkedProviders`; `ExternalLoginResponse`), `app/core/models/external-identity.model.ts` (novo: `ExternalIdentityProvider`, rota ↔ enum) |
| Tipos GIS | `app/core/external-identity/google/google-identity.d.ts` (declarações mínimas de `google.accounts.id`) |
| Abstração | `app/core/external-identity/external-identity-client.ts` (interface + `EXTERNAL_IDENTITY_CLIENTS` InjectionToken multi), `external-identity-registry.service.ts` (factory: resolve client por provedor, lista habilitados) |
| Google | `app/core/external-identity/google/google-identity.client.ts`, `google-identity-script-loader.service.ts` |
| Providers | `app/core/external-identity/provide-external-identity.ts` (`provideExternalIdentity(withGoogle())`) usado em `app.config.ts` |
| Auth | `app/core/services/auth.service.ts` (`loginWithExternalProvider`, `buildAuthUrl` + ação `external`) |
| Conta | `app/core/services/account-api.service.ts` (`linkExternalProvider`, `unlinkExternalProvider`, `changeLogin`, `deleteAccount` com reauth) |
| Interceptor | `app/core/interceptors/auth.interceptor.ts` (`PUBLIC_AUTH_ENDPOINT_REGEX` + `external/[a-z]+`) |
| Botão | `app/shared/components/external-sign-in-button/` (novo, standalone) |
| Páginas | `app/features/dashboard/pages/signin-page/`, `sign-up-page/`, `forgot-password-page/` |
| Perfil | `app/features/profile/components/linked-accounts-panel/` (novo), `change-login-panel/` (novo), `change-password-panel/`, `delete-account-panel/`, página de perfil (composição) |
| i18n | `assets/i18n/pages/auth/{pt-BR,en-US,es-ES}.json`, `assets/i18n/pages/profile/{pt-BR,en-US,es-ES}.json` |
| nginx | `frontend/nginx.conf` |

---

## 4. Detalhamento por onda

### GA-F0 — Environment, models, i18n

```ts
export interface AppEnvironment {
  // ...existentes
  externalIdentity: {
    google: { enabled: boolean; clientId: string }; // enabled: false ou clientId '' desabilita o provedor
  };
}
```

```ts
/** Espelha o enum do backend (serializado como string). */
export type ExternalIdentityProvider = 'Google' | 'Microsoft' | 'Apple';

/** Segmento de rota da API para cada provedor. */
export const EXTERNAL_PROVIDER_ROUTE: Readonly<Record<ExternalIdentityProvider, string>> = {
  Google: 'google',
  Microsoft: 'microsoft',
  Apple: 'apple',
};

export interface AuthUser {
  readonly id: number;
  readonly login: string;
  readonly isActive: boolean;
  readonly createdAt: string;
  readonly lastLoginAt?: string | null;
  readonly hasPassword: boolean;
  readonly hasEmail: boolean;
  readonly linkedProviders: readonly ExternalIdentityProvider[];
}

export interface ExternalLoginResponse extends LoginResponse {
  readonly isNewAccount: boolean;
}
```

Chaves i18n (prefixo `ui`; mensagens genéricas recebem `{{provider}}`):

| Namespace | Chaves |
| :--- | :--- |
| `pages/auth` | `authExternalDivider` ("ou"), `authExternalContinueWith` ("Continuar com {{provider}}"), `authExternalPrivacyNotice`, `authExternalAccountCreated` (`{{login}}`), `authExternalUnavailable`, `authExternalError`, `authExternalNotSupported`, `authForgotExternalNote`, `authProviderNameGoogle` |
| `pages/profile` | `profileLinkedAccountsTitle`, `profileLinkedAccountsDescription`, `profileExternalLinked`, `profileExternalNotLinked`, `profileExternalLink`, `profileExternalUnlink`, `profileExternalUnlinkConfirm`, `profileExternalUnlinkWouldLock`, `profileExternalAlreadyLinkedOther`, `profileChangeLoginTitle`, `profileChangeLoginField`, `profileChangeLoginSubmit`, `profileChangeLoginSuccess`, `profileChangeLoginConflict`, `profilePasswordNotSetInfo`, `profileDeleteExternalReauth`, `profileDeleteExternalReauthExpired` |

Mapear MessageKeys do backend (`Auth.External*`, `Account.PasswordNotSet`, `Account.LoginChanged`, `Auth.LoginAlreadyInUse`) em `AUTH_MESSAGE_KEYS`.

**DoD:** `check:i18n` OK; `tsc` OK.

### GA-F1 — Clients por provedor, APIs, interceptor

**Abstração (Strategy + Factory):**

```ts
export interface ExternalIdentityClient {
  readonly provider: ExternalIdentityProvider;
  isEnabled(): boolean;
  /** Renderiza o botão oficial do provedor e emite o id_token por callback. */
  renderButton(host: HTMLElement, options: ExternalButtonOptions, onIdToken: (idToken: string) => void): Promise<void>;
  dispose(): void;
}

export const EXTERNAL_IDENTITY_CLIENTS = new InjectionToken<readonly ExternalIdentityClient[]>('EXTERNAL_IDENTITY_CLIENTS');

@Injectable({ providedIn: 'root' })
export class ExternalIdentityRegistry {
  private readonly clients = inject(EXTERNAL_IDENTITY_CLIENTS, { optional: true }) ?? [];
  enabledProviders(): ExternalIdentityProvider[] { /* clients.filter(isEnabled) */ }
  get(provider: ExternalIdentityProvider): ExternalIdentityClient | undefined { /* ... */ }
}

export function provideExternalIdentity(...features: EnvironmentProviders[]): EnvironmentProviders;
export function withGoogle(): EnvironmentProviders; // registra GoogleIdentityClient no token multi
```

Adicionar Microsoft no futuro = `MicrosoftIdentityClient` (MSAL) + `withMicrosoft()`; páginas e painéis não mudam.

**`GoogleIdentityClient`:**

- `isEnabled()` ⇒ `GOOGLE_IDENTITY_ENABLED === true && !!clientId`.
- `GoogleIdentityScriptLoader.load()` — injeta `<script src="https://accounts.google.com/gsi/client" async defer>` uma única vez (`DOCUMENT`), timeout de 10 s, erro tratado.
- `renderButton` — quando `uxMode === 'redirect'` (padrão na UI em `signin`/`signup`), inicializa com `ux_mode: 'redirect'`, `login_uri: <API_BASE_URL>/api/v1/auth/external/google/callback`, `use_fedcm_for_button: false`; quando `uxMode === 'popup'` (ou `link`/`reauth`), inicializa com `ux_mode: 'popup'`, `callback`, `use_fedcm_for_button: true`. Renderiza com `type: 'standard'`, `theme: 'filled_black'` (escuro) ou `'outline'` (claro), `shape: 'rectangular'`, `logo_alignment` (`'left'` no escuro / `'center'` no claro), `width` responsivo (`200..400px`) e `locale` da cultura ativa (`pt-BR`, `en`, `es`). Host CSS define `color-scheme: light` para evitar borda branca do `<iframe>` no tema escuro.
- `dispose()` ⇒ `google.accounts.id.cancel()`.
- Sem One Tap (`prompt()`) nesta fase.
- Guardas para `window` indefinido; totalmente mockável nos testes.

**`ExternalSignInButtonComponent`** (standalone):

- Inputs (signals): `provider: ExternalIdentityProvider`, `mode: 'signin' | 'signup' | 'link' | 'reauth'`.
- Output: `idToken = output<string>()`.
- Resolve o client no `ExternalIdentityRegistry`; renderiza em `afterNextRender`; estados `loading` / `error` com textos i18n; não renderiza se o provedor estiver desabilitado.

**`AuthService`:**

```ts
loginWithExternalProvider(provider: ExternalIdentityProvider, idToken: string): Observable<ExternalLoginResponse> {
  return this.http
    .post<ServiceResponse<ExternalLoginResponse>>(this.buildAuthUrl('external', EXTERNAL_PROVIDER_ROUTE[provider]), { idToken })
    .pipe(map(unwrap), tap(r => this.persistSessionState(r)));
}
```

- `buildAuthUrl`: incluir a ação `'external'` (com segmento de provedor) na união tipada.
- `auth.interceptor.ts`: incluir `external/[a-z]+` em `PUBLIC_AUTH_ENDPOINT_REGEX` (sem Bearer, sem refresh automático).

**`AccountApiService`:** `linkExternalProvider(provider, idToken)`, `unlinkExternalProvider(provider)`, `changeLogin(login)`, `deleteAccount({ currentPassword?, externalProvider?, externalIdToken?, confirmation })`; após `changeLogin`/`link`/`unlink`, atualizar o `AuthUser` da sessão com o `UserKinkDto` retornado.

**DoD:** specs (script carregado uma vez; erro/timeout; registry com 0/1/N clients; payload e URL corretos; persistência de sessão; regex do interceptor).

### GA-F2 — Signin, Sign-up, Forgot

- `signin-page` e `sign-up-page`: `@for (provider of registry.enabledProviders(); track provider)` → divisor "ou" + `<app-external-sign-in-button [provider]="provider" mode="signin|signup">`; bloco inteiro oculto se a lista estiver vazia.
- Handler: `loginWithExternalProvider` → se `isNewAccount`, snackbar `authExternalAccountCreated` com o login e ação "Alterar" → `/profile`; depois o mesmo fluxo de `handleLogin` (autosave sync + navegação ao dashboard).
- `authExternalPrivacyNotice` próximo aos botões (não guardamos e-mail; perda da conta Google = perda de acesso).
- Erros: 401 ⇒ `authExternalError`; 403 ⇒ mensagem existente de conta inativa; 404 ⇒ `authExternalNotSupported`; 429 ⇒ mensagem genérica de muitas tentativas existente (ou nova chave); 503 ⇒ `authExternalUnavailable`.
- `forgot-password-page`: nota `authForgotExternalNote`.

**DoD:** specs das páginas (sem provedores ⇒ nada renderizado; sucesso; conta nova; cada erro).

### GA-F3 — Perfil

| Painel | Comportamento |
| :--- | :--- |
| `linked-accounts-panel` (novo) | Lista `registry.enabledProviders()`. Não vinculado ⇒ botão `mode="link"` → `linkExternalProvider`. Vinculado ⇒ "Desvincular" com diálogo de confirmação; desabilitado com `profileExternalUnlinkWouldLock` quando for o único meio de acesso (`!hasPassword && linkedProviders.length === 1`). 409 ⇒ `profileExternalAlreadyLinkedOther`. |
| `change-login-panel` (novo) | Validadores iguais ao cadastro (3–50, `^[a-zA-Z0-9_-]+$`); 409 ⇒ `profileChangeLoginConflict`; sucesso atualiza cabeçalho/sessão. |
| `change-password-panel` | `@if (user.hasPassword)`; senão `profilePasswordNotSetInfo`. |
| `delete-account-panel` | `hasPassword` ⇒ fluxo atual; senão botão `mode="reauth"` do provedor vinculado captura novo `id_token` (usar imediatamente — validade de reauth 5 min no backend) + campo `DELETE` → `deleteAccount({ externalProvider, externalIdToken, confirmation })`. 401 ⇒ `profileDeleteExternalReauth` / `profileDeleteExternalReauthExpired`. |

**DoD:** specs dos quatro painéis (com/sem senha, com/sem vínculo, único meio de acesso, erros).

### GA-F4 — nginx (`frontend/nginx.conf`)

Atualizar **todas** as ocorrências (há múltiplos blocos `location` repetindo os cabeçalhos):

| Cabeçalho / diretiva | Alteração |
| :--- | :--- |
| CSP `script-src` | + `https://accounts.google.com/gsi/client` |
| CSP `frame-src` | + `https://accounts.google.com/gsi/` |
| CSP `connect-src` | + `https://accounts.google.com/gsi/` |
| CSP `style-src` | + `https://accounts.google.com/gsi/style` |
| `Cross-Origin-Opener-Policy` | **Obrigatório:** `"same-origin"` → `"same-origin-allow-popups"` (com `same-origin` o popup do Google não consegue devolver a credencial) |

Validar no navegador sem violações de CSP no console e com o popup retornando a credencial.

**DoD:** botão funcional em container local com o nginx de produção; nenhuma outra origem liberada.

### GA-F5 — QA

- `npm run test:ci` (specs novos e existentes de auth/perfil).
- `npm run check:i18n`.
- `npx tsc -p tsconfig.app.json --noEmit`.
- `npm run build:prod`.
- Smoke manual com ClientId de desenvolvimento (origens `http://localhost` e `http://localhost:4200` cadastradas — ver [guia](./GUIA_CONFIGURACAO_GOOGLE_OIDC.md)).

---

## 5. Testes mínimos

| Alvo | Casos |
| :--- | :--- |
| `GoogleIdentityScriptLoader` | carregamento único; timeout/erro |
| `GoogleIdentityClient` | desabilitado sem clientId; `initialize` com opções corretas; callback emite token |
| `ExternalIdentityRegistry` | 0, 1 e N clients; filtragem por `isEnabled` |
| `ExternalSignInButtonComponent` | emite `idToken`; oculto se desabilitado; estado de erro |
| `AuthService` | `loginWithExternalProvider` URL `auth/external/google` + payload + persistência |
| Interceptor | rota `auth/external/google` pública (sem Bearer, sem refresh) |
| `AccountApiService` | link/unlink/changeLogin/delete com reauth |
| Páginas | signin/sign-up/forgot conforme GA-F2 |
| Perfil | quatro painéis conforme GA-F3 |

---

## 6. Riscos e mitigações (Frontend)

| Risco | Mitigação |
| :--- | :--- |
| COOP `same-origin` bloqueia o popup | Alteração obrigatória no GA-F4 + smoke com nginx de produção |
| CSP bloqueia GIS ou libera demais | Liberar apenas `accounts.google.com/gsi/*` |
| Bloqueio de cookies de terceiros / FedCM | `use_fedcm_for_button`; mensagem `authExternalUnavailable`; login/senha continua disponível |
| Script GIS lento | Carregamento sob demanda com estado de loading |
| Usuário confunde conta Google com conta existente | Aviso de privacidade + painel de vínculo no perfil |
| Vazamento do `id_token` | Não logar; não enviar ao App Insights; não persistir |
| Acoplamento ao Google nas páginas | Abstração `ExternalIdentityClient` + registry; páginas iteram provedores habilitados |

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
- Clients de outros provedores (a abstração os habilita).
- Exibir avatar/nome vindos do provedor (proibido por design).
- Definir senha para conta sem e-mail.

---

## 9. Histórico de revisões

| Versão | Data | Alteração |
| :--- | :--- | :--- |
| 1.0 | 2026-12-06 | Versão inicial. |
| 1.1 | 2026-12-06 | Abstração `ExternalIdentityClient` + registry (factory) + `provideExternalIdentity(withGoogle())`; rotas `auth/external/{provider}`; `AuthUser` alinhado ao modelo real; COOP `same-origin-allow-popups` obrigatório; reauth com janela de 5 min; chaves i18n genéricas. |
| 1.2 | 2026-12-07 | Revisão pós-commit `430d52d`: `AbortSignal` para evitar overwrite tardio do callback GIS após destroy; `replaceChildren` no retry; `[attr.inert]` quando desabilitado; re-render na troca de idioma; seleção de provedor habilitado em `delete-account-panel`; fiação de `KCM_GOOGLE_CLIENT_ID` em `Dockerfile` e workflows; `Referrer-Policy: strict-origin-when-cross-origin` em `nginx.conf` e `staticwebapp.config.json` (+ COOP no SWA). FE 132 suítes / 562 testes, `check:i18n` 697 chaves, `tsc` e `build:prod` verdes. |
| 1.3 | 2026-12-07 | Flag `externalIdentity.google.enabled` + `KCM_GOOGLE_ENABLED`; layout unificado de login/cadastro com bloco externo dentro do card; botão Google reativo a tema (`filled_black`/`outline`) e largura, sem borda branca em dark mode (`color-scheme: light`); modo padrão `redirect` com dropdown para `popup` e troca de `#ext_code` em `SigninPageComponent`/`AuthService.exchangeExternalRedirectCode`; `<meta name="referrer" content="strict-origin-when-cross-origin">` em `index.html`; atualização do aviso `authExternalPrivacyNotice`. FE 132 suítes / 571 testes, `check:i18n` 702 chaves, `tsc` e `build:prod` verdes. |
