# Checklist de Implementação e Progresso — Ativação de Conta e Recuperação de Senha

**Projeto:** KinkConsentManager  
**Documento:** Orquestração por Ondas, Rastreamento de Tarefas, Testes e Critérios de Pronto (DoD)  
**Versão:** 1.1  
**Data:** 1 de Dezembro de 2026  
**Status Geral:** [/] Em Progresso (~85%)  
**SDK:** `SmartCoreHub.Core.SDK` **`20261202.1548.0`** (Notification Dispatch)  
**Documentos Relacionados:**  
- [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md)  
- [PLANO_IMPLEMENTACAO_BACKEND.md](./PLANO_IMPLEMENTACAO_BACKEND.md)  
- [PLANO_IMPLEMENTACAO_FRONTEND.md](./PLANO_IMPLEMENTACAO_FRONTEND.md)  
- Templates HTML: [`tamplateemail/`](../../../tamplateemail/README.md) (`kcm_UserRegisteredWelcome`, `kcm_UserPasswordRecovery`, `kcm_PasswordChangedConfirmation`)  

---

## 1. Visão das Ondas

```mermaid
flowchart LR
    subgraph BE ["Backend"]
        B0["B0 Options/DTOs"]
        B1["B1 Migration"]
        B2["B2 Email SDK"]
        B3["B3 Auth Rules"]
        B4["B4 API/Tests"]
        B5["B5 Ops"]
        B0 --> B1 --> B2 --> B3 --> B4 --> B5
    end
    subgraph FE ["Frontend"]
        F0["F0 Models/i18n"]
        F1["F1 AuthService"]
        F2["F2 Forms 4+1"]
        F3["F3 Pages"]
        F4["F4 QA"]
        F0 --> F1 --> F2 --> F3 --> F4
    end
    B4 -.->|"contratos HTTP estáveis"| F1
    B5 --> INT["INT E2E + Arquivo Feito/"]
    F4 --> INT
```

---

## 2. Painel de Progresso por Trilha

| Trilha | Escopo | Tarefas | Concluídas | Status Geral |
| :--- | :--- | :---: | :---: | :---: |
| **B0 — Options, DTOs & Localização** | appsettings, Options, MessageKeys, `.resx`, DTOs | 5 | 5 | ✅ Concluído |
| **B1 — Persistência** | `UserKink`, Fluent API, Migration, Repositório | 4 | 4 | ✅ Concluído |
| **B2 — Notification Dispatch** | DI SDK `20261202.1548.0`, dispatch, geradores | 4 | 4 | ✅ Concluído |
| **B3 — Domínio Auth** | Register/Login + Activate/Resend/Forgot/Reset + Validators + CQRS | 6 | 6 | ✅ Concluído |
| **B4 — API & Testes Backend** | `AuthController`, unit + integration NUnit (**315** Core + **48** API) | 4 | 4 | ✅ Concluído |
| **B5 — Operação Backend** | Templates SCH, App Settings, `ef database update` | 3 | 0 | ⬜ Pendente |
| **F0 — Models, Rotas & i18n** | TS models, `APP_ROUTE_*`, dicionários (`check:i18n` OK) | 3 | 3 | ✅ Concluído |
| **F1 — AuthService & Interceptor** | Métodos HTTP + allowlist pública | 3 | 3 | ✅ Concluído |
| **F2 — Formulários Dumb 4+1** | Forgot, Reset, Resend + links login/register | 4 | 4 | ✅ Concluído |
| **F3 — Pages & Integração UX** | Pages novas + signin/sign_up | 4 | 4 | ✅ Concluído |
| **F4 — QA Frontend** | Jest, check:i18n, tsc, build:prod | 4 | 1 | [/] Em Progresso |
| **INT — Integração Final** | E2E manual, guia vars, arquivamento `Feito/` | 3 | 0 | ⬜ Pendente |
| **TOTAL DA FEATURE** | Ativação + Recuperação por Senha Temporária | **47** | **38** | **~81%** |

*Legenda:* `[ ] Pendente` · `[/] Em Progresso` · `[x] Concluído` · `[!] Bloqueado`

---

## 3. Checklist Granular de Tarefas

### Backend — Onda B0: Options, DTOs & Localização

- [x] **AE-B0.1** — Criar `AccountActivationOptions`, `PasswordRecoveryOptions`, `ApplicationUrlsOptions` + binding DI
- [x] **AE-B0.2** — Inserir seções em `appsettings.json` e `appsettings.Development.json` (sem segredos reais)
- [x] **AE-B0.3** — Criar DTOs `Activate`, `ResendActivation`, `ForgotPassword`, `ResetPasswordWithTemporary`
- [x] **AE-B0.4** — Ampliar `AuthenticationMessageKeys` + `AuthMessages.resx` / `AuthMessages.pt-BR.resx`
- [x] **AE-B0.5** — Documentar variáveis novas em `GUIA_VARIAVEIS_APP_SERVICE.md`

### Backend — Onda B1: Persistência

- [x] **AE-B1.1** — Evoluir entidade `UserKink` (campos de ativação + senha temporária)
- [x] **AE-B1.2** — Atualizar `UserKinkConfiguration` (índice único filtrado do `ActivationTokenHash`; default `IsActive` sem forçar `true` no insert)
- [x] **AE-B1.3** — Gerar Migration `AddAccountActivationAndPasswordRecovery`
- [x] **AE-B1.4** — Evoluir `IUserKinkRepository` / `UserKinkRepository` (`GetByActivationTokenHashAsync`, `ActiveLoginExistsAsync`, `ActiveEmailExistsAsync`)

### Backend — Onda B2: SmartCoreHub Notification Dispatch

- [x] **AE-B2.1** — Registrar `AddSmartCoreHubNotificationDispatch` (SDK `20261202.1548.0`) + fallback `NullNotificationDispatchClient` sem `BaseUrl`/`ApiKey`; contorno DI dos 2 construtores do client (PR 176 com `[ActivatorUtilitiesConstructor]` e `ServiceEndpointUrl` aguarda publicação no NuGet)
- [x] **AE-B2.2** — Implementar `IAccountEmailDispatchService` / `AccountEmailDispatchService` (`EnqueueEmailAsync` com `kcm_UserRegisteredWelcome` / `kcm_UserPasswordRecovery` / `kcm_PasswordChangedConfirmation`)
- [x] **AE-B2.3** — Implementar gerador de token de ativação (Base64URL) + hash SHA-256
- [x] **AE-B2.4** — Implementar gerador de senha temporária compatível com `PasswordValidator`

### Backend — Onda B3: Domínio Auth

- [x] **AE-B3.1** — Alterar `RegisterAsync` → `IsActive=false` + token + e-mail + conflito pendente
- [x] **AE-B3.2** — Alterar `LoginAsync` → `403 AccountPendingActivation` após senha válida
- [x] **AE-B3.3** — Implementar `ActivateAccountAsync` e `ResendActivationAsync`
- [x] **AE-B3.4** — Implementar `ForgotPasswordAsync` e `ResetPasswordWithTemporaryAsync` (revoga refresh tokens e envia confirmação `kcm_PasswordChangedConfirmation`)
- [x] **AE-B3.5** — Criar/registrar FluentValidators dos novos DTOs (`IValidationMessageService`)
- [x] **AE-B3.6** — Criar Commands CQRS + handlers e estender `Authentication*Dependencies`

### Backend — Onda B4: API & Testes

- [x] **AE-B4.1** — Expor endpoints em `AuthController` (`activate`, `activate/resend`, `password/forgot`, `password/reset`)
- [x] **AE-B4.2** — Testes unitários Core (`AuthenticationServiceTests` + dispatch mockado) — **315** aprovados
- [x] **AE-B4.3** — Testes de controller (`AuthControllerTests`)
- [x] **AE-B4.4** — Testes de integração HTTP (`AuthApiIntegrationTests`) — **48** API aprovados

### Backend — Onda B5: Operação

- [ ] **AE-B5.1** — Garantir templates SmartCoreHub `kcm_UserRegisteredWelcome`, `kcm_UserPasswordRecovery` e `kcm_PasswordChangedConfirmation` (HTML em `tamplateemail/`) + ApiKey read/write
- [ ] **AE-B5.2** — Configurar App Settings / User Secrets (`SmartCoreHub__NotificationDispatch__*`, `ApplicationUrls__FrontendPublicBaseUrl`, TTLs)
- [ ] **AE-B5.3** — Aplicar Migration no Supabase (Direct Connection `5432`) e smoke API

### Frontend — Onda F0: Models, Rotas & i18n

- [x] **AE-F0.1** — Criar models TS e exportar no barrel `core/models`
- [x] **AE-F0.2** — Registrar `APP_ROUTE_*` para `/auth/forgot-password`, `/auth/reset-password`, `/auth/activate`
- [x] **AE-F0.3** — Adicionar chaves em `pt-BR.json` e `en-US.json` (`check:i18n` 156/156)

### Frontend — Onda F1: AuthService & Interceptor

- [x] **AE-F1.1** — Implementar `forgotPassword`, `resetPasswordWithTemporary`, `activateAccount`, `resendActivation`
- [x] **AE-F1.2** — Tratar outcomes de register/login pendentes sem persistir sessão (`RegisterOutcome` / `AuthApiError`)
- [x] **AE-F1.3** — Atualizar `authInterceptor` allowlist + specs

### Frontend — Onda F2: Formulários Dumb 4+1

- [x] **AE-F2.1** — `AuthForgotPasswordFormComponent` (4+1 + spec)
- [x] **AE-F2.2** — `AuthResetPasswordFormComponent` (4+1 + spec + política de senha)
- [x] **AE-F2.3** — `AuthResendActivationFormComponent` (4+1 + spec)
- [x] **AE-F2.4** — Links/CTAs em `AuthLoginFormComponent` / `AuthRegisterFormComponent`

### Frontend — Onda F3: Pages & UX

- [x] **AE-F3.1** — `ForgotPasswordPageComponent` + rota lazy
- [x] **AE-F3.2** — `ResetPasswordPageComponent` + rota lazy
- [x] **AE-F3.3** — `ActivateAccountPageComponent` (sucesso / expirado + resend)
- [x] **AE-F3.4** — Integrar pendência de ativação em `SignInPageComponent` e `SignUpPageComponent`

### Frontend — Onda F4: QA

- [x] **AE-F4.1** — `npm.cmd run check:i18n` (paridade OK)
- [ ] **AE-F4.2** — `npx.cmd tsc` app + spec sem erros *(pendente reexecução local se shell travar)*
- [ ] **AE-F4.3** — Jest (`auth.service`, interceptor, forms, pages) + `test:ci`
- [ ] **AE-F4.4** — `npm.cmd run build:prod`

### Integração Final

- [ ] **AE-INT.1** — E2E manual: cadastro → e-mail → ativação → login
- [ ] **AE-INT.2** — E2E manual: forgot → e-mail temporária → reset → e-mail de confirmação de senha alterada (`kcm_PasswordChangedConfirmation`) → login; validar expiração TTL appsettings
- [ ] **AE-INT.3** — Atualizar este checklist para 100% e mover pasta para `docs/Features/Feito/AtivacaoContaERecuperacaoSenha/` ao concluir

---

## 4. Definition of Done (DoD) da Feature

- [ ] Todos os itens BE/FE/INT acima marcados `[x]`
- [x] Contas novas nascem inativas e só autenticam após ativação *(código BE/FE)*
- [x] Reenvio disponível em: cadastro pendente, login pendente e link expirado *(código)*
- [x] Recuperação por senha temporária com TTL configurável e confirmação de nova senha *(código)*
- [x] E-mails via `INotificationDispatchClient` (sem SMTP local); zero plaintext de e-mail no banco
- [x] Anti-enumeração em forgot/resend respeitada *(testes BE)*
- [ ] Cobertura/testes e builds FE/BE verdes *(BE OK; FE Jest/build pendente)*
- [x] Variáveis App Service documentadas
- [x] Nenhuma operação Git autônoma (`R-GOV-GIT`)

---

## 5. Registro de Execução

| Data | Item | Observação |
| :--- | :--- | :--- |
| 2026-12-01 | Documentação criada | Levantamento + planos BE/FE + checklist (0% implementação) |
| 2026-12-01 | SDK atualizado | `SmartCoreHub.Core.SDK` `20261120.2351.0` → **`20261201.527.0`** |
| 2026-12-01 | Backend implementado | Ondas B0–B4; NUnit **257** + **48**; TemplateKeys `kcm_*`; workaround DI NotificationDispatchClient (2 construtores) |
| 2026-12-01 | Frontend implementado | Ondas F0–F3; rotas `/auth/*`; `check:i18n` OK; F4 tsc/jest/build pendentes |
| 2026-12-01 | Docs alinhados | TemplateKeys `tamplateemail/`; checklist ~81% |
| 2026-12-02 | SDK atualizado (`20261202.1548.0`) | `SmartCoreHub.Core.SDK` `20261201.527.0` → **`20261202.1548.0`** (PR 175); `BaseUrl` e contorno DI mantidos (PR 176 ainda não publicado no `nuget.org`); `GUIA_VARIAVEIS_APP_SERVICE.md` atualizado |
| 2026-12-03 | Confirmação de senha alterada | Envio do e-mail `kcm_PasswordChangedConfirmation` ao concluir `ResetPasswordWithTemporaryAsync` (`POST /api/v1/auth/password/reset`), propagando `RemoteIp`; NUnit **315** Core + **48** API aprovados |
