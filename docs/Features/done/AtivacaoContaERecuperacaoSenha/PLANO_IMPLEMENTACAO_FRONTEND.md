# Plano de Implementação Frontend — Ativação de Conta e Recuperação de Senha

**Projeto:** KinkConsentManager  
**Documento:** Plano Técnico Frontend (Angular 22 + Material 22.3 + Jest 30)  
**Versão:** 1.1  
**Data:** 1 de Dezembro de 2026  
**Status:** Frontend F0–F3 implementado; F4 (Jest/`tsc`/`build:prod`) pendente de validação local  
**Documento Funcional Vinculado:** [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md)  
**Plano Backend Vinculado:** [PLANO_IMPLEMENTACAO_BACKEND.md](./PLANO_IMPLEMENTACAO_BACKEND.md)  
**Diretrizes:** [PROJECT_GUIDELINES.md](../../PROJECT_GUIDELINES.md) · [ARCHITECTURE.md](../../ARCHITECTURE.md)  

---

## 1. Diretrizes Arquiteturais e Regras Inegociáveis

1. **Regra 4+1 + OnPush:** todo componente novo em pasta própria (`.ts`, `.html`, `.scss`, `.spec.ts`, `index.ts`); `standalone: true`; `ChangeDetectionStrategy.OnPush`; **proibido** `template:` inline.
2. **Smart vs Dumb:** formulários reutilizáveis em `features/dashboard/components/` (ou `features/auth/components/` se extrair feature) permanecem orientados a `input()` / `output()`; pages orquestram `AuthService` + `Router` + feedback.
3. **Zero strings hardcoded:** UI, `aria-label`, `[attr.title]`, botões e alertas via `SchemaTranslatePipe` / `I18nService.translateUi` em `pt-BR.json` e `en-US.json`; `npm.cmd run check:i18n` zerado.
4. **HTTP auth público:** novas rotas de API entram na allowlist do `authInterceptor` (não anexar Bearer nem disparar refresh).
5. **Feedback:** pages chamam apenas `UiFeedbackHostService` (nunca SweetAlert/Toast acoplados direto).
6. **Tipagem estrita:** zero `any`; modelos em `core/models`; `AuthService` estende `BaseStateService`.
7. **Governança:** `R-GOV-GUIDELINES` + `R-GOV-GIT` (sem commit/push/PR autônomos).

---

## 2. Topologia em Ondas (Frontend)

```mermaid
flowchart TD
    W0["Onda 0: Models TS + i18n + APP_ROUTE_*"]
    W0 --> W1["Onda 1: AuthService + authInterceptor + specs"]
    W1 --> W2["Onda 2: Formulários Dumb 4+1"]
    W2 --> W3["Onda 3: Pages + rotas + integração signin/sign_up"]
    W3 --> W4["Onda 4: Jest, check:i18n, tsc, build:prod"]
```

### Matriz de Propriedade de Arquivos

| Onda | Arquivos | Verificação |
| :--- | :--- | :--- |
| **0 — Contratos & rotas** | `core/models` (forgot/reset/activate/resend)<br>`core/routes/app-routes.config.ts` (+ titles)<br>`assets/i18n/{pt-BR,en-US}.json` | `check:i18n` |
| **1 — Serviço** | `core/services/auth.service.ts` + `.spec.ts`<br>`core/interceptors/auth.interceptor.ts` + `.spec.ts` | Jest core/auth |
| **2 — Componentes** | `auth-forgot-password-form/`<br>`auth-reset-password-form/`<br>`auth-activate-panel/` (ou page-only)<br>`auth-resend-activation-form/`<br>Evolução `auth-login-form` / `auth-register-form` (links) | Jest por pasta |
| **3 — Pages & rotas** | `forgot-password-page`, `reset-password-page`, `activate-account-page`<br>`dashboard.routes.ts` / `app.routes.ts`<br>`signin-page` / `sign-up-page` (estados pendentes) | Jest pages + navegação |
| **4 — QA** | Specs + Prettier + `tsc` + `test:ci` + `build:prod` | Pipeline local Windows (`npm.cmd`) |

---

## 3. Rotas Oficiais

| Segmento | URL | Página | Descrição |
| :--- | :--- | :--- | :--- |
| `signin` | `/signin` | existente | + link “Esqueci a senha” + tratamento `AccountPendingActivation` |
| `sign_up` | `/sign_up` | existente | + painel de reenvio quando `409` pendente |
| `auth/forgot-password` | `/auth/forgot-password` | nova | Informa e-mail de acesso |
| `auth/reset-password` | `/auth/reset-password` | nova | Temporária + nova + confirmação (e-mail pré-preenchível via query) |
| `auth/activate` | `/auth/activate?token=` | nova | Consome token do e-mail; CTA reenvio se expirado |

Registrar em `APP_ROUTE_SEGMENTS` / `APP_ROUTE_URLS` / `APP_ROUTE_COMMANDS` / `APP_ROUTE_TITLES` **sem** importar componentes no config (lazy nas `*.routes.ts`).

---

## 4. Especificação por Onda

### 4.1. Onda 0 — Models e i18n

**Models** (exportar no barrel `core/models`):

```typescript
export interface ForgotPasswordRequest { readonly email: string; }
export interface ResetPasswordWithTemporaryRequest {
  readonly email: string;
  readonly temporaryPassword: string;
  readonly newPassword: string;
  readonly confirmPassword: string;
}
export interface ActivateAccountRequest { readonly token: string; }
export interface ResendActivationRequest { readonly email: string; }
```

**Chaves i18n sugeridas (espelhar em `pt-BR` e `en-US`):**

| Chave | Uso |
| :--- | :--- |
| `authForgotPasswordTitle` | Título da página forgot |
| `authForgotPasswordSubmit` | Botão enviar |
| `authForgotPasswordSuccess` | Feedback genérico pós-envio |
| `authResetPasswordTitle` | Título reset |
| `authTemporaryPasswordLabel` | Campo senha temporária |
| `authNewPasswordLabel` / `authConfirmPasswordLabel` | Nova senha |
| `authResetPasswordSuccess` | Sucesso e CTA para `/signin` |
| `authActivateTitle` / `authActivateSuccess` / `authActivateExpired` | Ativação |
| `authResendActivationTitle` / `authResendActivationSubmit` / `authResendActivationSuccess` | Reenvio |
| `authAccountPendingActivation` | Mensagem login/cadastro pendente |
| `authLinkForgotPassword` | Link no formulário de login |
| `authErrorTemporaryPasswordExpired` | Erro mapeado do MessageKey |

### 4.2. Onda 1 — `AuthService` e Interceptor

Novos métodos (HTTP via `HttpBackend` como hoje, para evitar ciclo do interceptor):

| Método | Endpoint |
| :--- | :--- |
| `forgotPassword(payload)` | `POST api/v1/auth/password/forgot` |
| `resetPasswordWithTemporary(payload)` | `POST api/v1/auth/password/reset` |
| `activateAccount(payload)` | `POST api/v1/auth/activate` |
| `resendActivation(payload)` | `POST api/v1/auth/activate/resend` |

Evoluções:

- `register`: mapear `409` + `Auth.AccountPendingActivation` para erro tipado/consumível pela `sign-up-page` (ex.: código em `error.cause` ou Observable de resultado discriminado — preferir tipo `RegisterOutcome = { kind: 'created' } | { kind: 'pendingActivation'; email: string }`).
- `login`: detectar `403` + `Auth.AccountPendingActivation` e expor estado para a page mostrar resend (sem persistir sessão).

**Interceptor:** incluir regex/paths:

- `/api/v1/auth/activate`
- `/api/v1/auth/activate/resend`
- `/api/v1/auth/password/forgot`
- `/api/v1/auth/password/reset`

(além de `register`/`login`/`refresh` já públicos).

### 4.3. Onda 2 — Componentes Dumb 4+1

1. **`AuthForgotPasswordFormComponent`**
   - Inputs: `isLoading`, `errorMessage`, `successMessage`
   - Outputs: `submitted(ForgotPasswordRequest)`, `backRequested`, `goToSignIn`
2. **`AuthResetPasswordFormComponent`**
   - Inputs: `isLoading`, `errorMessage`, `initialEmail`
   - Outputs: `submitted(ResetPasswordWithTemporaryRequest)`, `goToForgot`, `goToSignIn`
   - Reutilizar validadores de política de senha e match (extrair helpers compartilhados se já duplicados em register).
3. **`AuthResendActivationFormComponent`**
   - Inputs: `isLoading`, `errorMessage`, `successMessage`, `initialEmail`
   - Outputs: `submitted(ResendActivationRequest)`, `goToSignIn`
4. **Ajustes em formulários existentes**
   - Login: link para forgot-password; eventualmente output `activationRequired`.
   - Register: após pendência, page troca para painel de resend (pode ser o mesmo componente de resend).

### 4.4. Onda 3 — Pages e UX

1. **`ForgotPasswordPageComponent`:** orquestra form + `AuthService.forgotPassword` + toast/alert de sucesso genérico + navegação para reset (opcional, com e-mail em query `?email=`).
2. **`ResetPasswordPageComponent`:** lê `email` da query se presente; sucesso → redireciona `/signin`.
3. **`ActivateAccountPageComponent`:**
   - No `ngOnInit` / `input` de query param `token`, chama `activateAccount`.
   - Estados: loading, success (CTA Entrar), expired/invalid (mensagem + `<app-auth-resend-activation-form>`).
4. **`SignInPageComponent`:**
   - Se login retornar pendência: mensagem `authAccountPendingActivation` + formulário/atalho de reenvio (se `loginOrEmail` parecer e-mail, pré-preenche; senão pede e-mail).
5. **`SignUpPageComponent`:**
   - Em `pendingActivation`: não navegar para signin imediatamente; mostrar painel de reenvio com o e-mail digitado.

**Padrão visual:** seguir botões já padronizados (verde habilitado / cinza desabilitado em submit; vazado em navegação), tipografia/temas existentes — **sem** inventar novo design system.

### 4.5. Onda 4 — Testes e Qualidade

Comandos (PowerShell / `npm.cmd`):

```powershell
Set-Location "c:\git\kinkconsentmanager\frontend"
npm.cmd run check:i18n
npx.cmd tsc -p tsconfig.app.json --noEmit
npx.cmd tsc -p tsconfig.spec.json --noEmit
npx.cmd prettier --check "src/**/*.{ts,html,scss,json}"
npx.cmd jest src/app/core/services/auth.service.spec.ts
npx.cmd jest src/app/features/dashboard
npm.cmd run test:ci
npm.cmd run build:prod
```

**Specs mínimos:**

| Suíte | Foco |
| :--- | :--- |
| `auth.service.spec.ts` | forgot/reset/activate/resend; mapeamento 403/409 pendente; sem persistir sessão nesses fluxos |
| `auth.interceptor.spec.ts` | endpoints públicos sem Bearer |
| Forms specs | validação, emit de `submitted`, a11y titles presentes |
| Pages specs | happy path HTTP mock; token expirado mostra resend; register pendente mostra painel |

Convenção Jest: `describe`/`it` em inglês; comentários `// Cenário:` / `// Objetivo:` em português; AAA.

---

## 5. Mapeamento MessageKey → UI

| MessageKey (API) | Comportamento FE |
| :--- | :--- |
| `Auth.UserRegisteredPendingActivation` | Sucesso + painel “verifique seu e-mail” / resend |
| `Auth.AccountPendingActivation` | Bloqueia sessão; mostra resend |
| `Auth.AccountActivated` | Sucesso + CTA `/signin` |
| `Auth.ActivationTokenExpired` | Painel expirado + resend |
| `Auth.ActivationTokenInvalid` | Erro + resend opcional |
| `Auth.ActivationResendAccepted` | Toast genérico |
| `Auth.PasswordRecoveryAccepted` | Toast genérico (sempre) |
| `Auth.TemporaryPasswordExpired` | Erro + link forgot |
| `Auth.TemporaryPasswordInvalid` | Erro de campo/formulário |
| `Auth.PasswordResetSuccessful` | Sucesso + `/signin` |

---

## 6. Critérios de Pronto (DoD Frontend)

- [ ] Rotas lazy registradas e títulos i18n/SEO internos atualizados.
- [ ] Fluxos forgot → reset → signin e activate/resend navegáveis em desktop e mobile.
- [ ] `check:i18n` 0 pendências; Prettier/tsc limpos.
- [ ] Jest dos novos arquivos + regressão auth/dashboard passando.
- [ ] `build:prod` OK.
- [ ] Nenhuma string de UI hardcoded; nenhum `[innerHTML]` bruto.
- [ ] Interceptor não anexa token nas rotas públicas novas.
