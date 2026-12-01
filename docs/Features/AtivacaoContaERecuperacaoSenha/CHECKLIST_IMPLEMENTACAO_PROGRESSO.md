# Checklist de Implementação e Progresso — Ativação de Conta e Recuperação de Senha

**Projeto:** KinkConsentManager  
**Documento:** Orquestração por Ondas, Rastreamento de Tarefas, Testes e Critérios de Pronto (DoD)  
**Versão:** 1.0  
**Data:** 1 de Dezembro de 2026  
**Status Geral:** ⬜ Não Iniciado (0%)  
**Documentos Relacionados:**  
- [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md)  
- [PLANO_IMPLEMENTACAO_BACKEND.md](./PLANO_IMPLEMENTACAO_BACKEND.md)  
- [PLANO_IMPLEMENTACAO_FRONTEND.md](./PLANO_IMPLEMENTACAO_FRONTEND.md)  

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
| **B0 — Options, DTOs & Localização** | appsettings, Options, MessageKeys, `.resx`, DTOs | 5 | 0 | ⬜ Pendente |
| **B1 — Persistência** | `UserKink`, Fluent API, Migration, Repositório | 4 | 0 | ⬜ Pendente |
| **B2 — Notification Dispatch** | DI SDK, `AccountEmailDispatchService`, geradores | 4 | 0 | ⬜ Pendente |
| **B3 — Domínio Auth** | Register/Login + Activate/Resend/Forgot/Reset + Validators + CQRS | 6 | 0 | ⬜ Pendente |
| **B4 — API & Testes Backend** | `AuthController`, unit + integration NUnit | 4 | 0 | ⬜ Pendente |
| **B5 — Operação Backend** | Templates SCH, App Settings, `ef database update` | 3 | 0 | ⬜ Pendente |
| **F0 — Models, Rotas & i18n** | TS models, `APP_ROUTE_*`, dicionários | 3 | 0 | ⬜ Pendente |
| **F1 — AuthService & Interceptor** | Métodos HTTP + allowlist pública | 3 | 0 | ⬜ Pendente |
| **F2 — Formulários Dumb 4+1** | Forgot, Reset, Resend + links login/register | 4 | 0 | ⬜ Pendente |
| **F3 — Pages & Integração UX** | Pages novas + signin/sign_up | 4 | 0 | ⬜ Pendente |
| **F4 — QA Frontend** | Jest, check:i18n, tsc, build:prod | 4 | 0 | ⬜ Pendente |
| **INT — Integração Final** | E2E manual, guia vars, arquivamento `Feito/` | 3 | 0 | ⬜ Pendente |
| **TOTAL DA FEATURE** | Ativação + Recuperação por Senha Temporária | **47** | **0** | **0%** |

*Legenda:* `[ ] Pendente` · `[/] Em Progresso` · `[x] Concluído` · `[!] Bloqueado`

---

## 3. Checklist Granular de Tarefas

### Backend — Onda B0: Options, DTOs & Localização

- [ ] **AE-B0.1** — Criar `AccountActivationOptions`, `PasswordRecoveryOptions`, `ApplicationUrlsOptions` + binding DI
- [ ] **AE-B0.2** — Inserir seções em `appsettings.json` e `appsettings.Development.json` (sem segredos reais)
- [ ] **AE-B0.3** — Criar DTOs `Activate`, `ResendActivation`, `ForgotPassword`, `ResetPasswordWithTemporary`
- [ ] **AE-B0.4** — Ampliar `AuthenticationMessageKeys` + `AuthMessages.resx` / `AuthMessages.pt-BR.resx`
- [ ] **AE-B0.5** — Documentar variáveis novas em `GUIA_VARIAVEIS_APP_SERVICE.md`

### Backend — Onda B1: Persistência

- [ ] **AE-B1.1** — Evoluir entidade `UserKink` (campos de ativação + senha temporária)
- [ ] **AE-B1.2** — Atualizar `UserKinkConfiguration` (índice único filtrado do `ActivationTokenHash`)
- [ ] **AE-B1.3** — Gerar Migration `AddAccountActivationAndPasswordRecovery`
- [ ] **AE-B1.4** — Evoluir `IUserKinkRepository` / `UserKinkRepository` (`GetByActivationTokenHashAsync`, busca por e-mail hash se necessário)

### Backend — Onda B2: SmartCoreHub Notification Dispatch

- [ ] **AE-B2.1** — Registrar `AddSmartCoreHubNotificationDispatch` na composição DI da API
- [ ] **AE-B2.2** — Implementar `IAccountEmailDispatchService` / `AccountEmailDispatchService` (`EnqueueEmailAsync`)
- [ ] **AE-B2.3** — Implementar gerador de token de ativação (Base64URL) + hash SHA-256
- [ ] **AE-B2.4** — Implementar gerador de senha temporária compatível com `PasswordValidator`

### Backend — Onda B3: Domínio Auth

- [ ] **AE-B3.1** — Alterar `RegisterAsync` → `IsActive=false` + token + e-mail + conflito pendente
- [ ] **AE-B3.2** — Alterar `LoginAsync` → `403 AccountPendingActivation` após senha válida
- [ ] **AE-B3.3** — Implementar `ActivateAccountAsync` e `ResendActivationAsync`
- [ ] **AE-B3.4** — Implementar `ForgotPasswordAsync` e `ResetPasswordWithTemporaryAsync` (revoga refresh tokens)
- [ ] **AE-B3.5** — Criar/registrar FluentValidators dos novos DTOs (`IValidationMessageService`)
- [ ] **AE-B3.6** — Criar Commands CQRS + handlers e estender `Authentication*Dependencies`

### Backend — Onda B4: API & Testes

- [ ] **AE-B4.1** — Expor endpoints em `AuthController` (`activate`, `activate/resend`, `password/forgot`, `password/reset`)
- [ ] **AE-B4.2** — Testes unitários Core (`AuthenticationServiceTests` + dispatch mockado)
- [ ] **AE-B4.3** — Testes de controller (`AuthControllerTests`)
- [ ] **AE-B4.4** — Testes de integração HTTP (`AuthApiIntegrationTests`) cobrindo anti-enumeração e expiração

### Backend — Onda B5: Operação

- [ ] **AE-B5.1** — Garantir templates SmartCoreHub `AccountActivation` e `PasswordTemporaryReset` + ApiKey read/write
- [ ] **AE-B5.2** — Configurar App Settings / User Secrets (`SmartCoreHub__NotificationDispatch__*`, URLs, TTLs)
- [ ] **AE-B5.3** — Aplicar Migration no Supabase (Direct Connection `5432`) e smoke API

### Frontend — Onda F0: Models, Rotas & i18n

- [ ] **AE-F0.1** — Criar models TS e exportar no barrel `core/models`
- [ ] **AE-F0.2** — Registrar `APP_ROUTE_*` para `/auth/forgot-password`, `/auth/reset-password`, `/auth/activate`
- [ ] **AE-F0.3** — Adicionar chaves em `pt-BR.json` e `en-US.json` (paridade `check:i18n`)

### Frontend — Onda F1: AuthService & Interceptor

- [ ] **AE-F1.1** — Implementar `forgotPassword`, `resetPasswordWithTemporary`, `activateAccount`, `resendActivation`
- [ ] **AE-F1.2** — Tratar outcomes de register/login pendentes sem persistir sessão
- [ ] **AE-F1.3** — Atualizar `authInterceptor` allowlist + specs

### Frontend — Onda F2: Formulários Dumb 4+1

- [ ] **AE-F2.1** — `AuthForgotPasswordFormComponent` (4+1 + spec)
- [ ] **AE-F2.2** — `AuthResetPasswordFormComponent` (4+1 + spec + política de senha)
- [ ] **AE-F2.3** — `AuthResendActivationFormComponent` (4+1 + spec)
- [ ] **AE-F2.4** — Links/CTAs em `AuthLoginFormComponent` / `AuthRegisterFormComponent`

### Frontend — Onda F3: Pages & UX

- [ ] **AE-F3.1** — `ForgotPasswordPageComponent` + rota lazy
- [ ] **AE-F3.2** — `ResetPasswordPageComponent` + rota lazy
- [ ] **AE-F3.3** — `ActivateAccountPageComponent` (sucesso / expirado + resend)
- [ ] **AE-F3.4** — Integrar pendência de ativação em `SignInPageComponent` e `SignUpPageComponent`

### Frontend — Onda F4: QA

- [ ] **AE-F4.1** — `npm.cmd run check:i18n` + Prettier check
- [ ] **AE-F4.2** — `npx.cmd tsc` app + spec sem erros
- [ ] **AE-F4.3** — Jest (`auth.service`, interceptor, forms, pages) + `test:ci`
- [ ] **AE-F4.4** — `npm.cmd run build:prod`

### Integração Final

- [ ] **AE-INT.1** — E2E manual: cadastro → e-mail → ativação → login
- [ ] **AE-INT.2** — E2E manual: forgot → e-mail temporária → reset → login; validar expiração TTL appsettings
- [ ] **AE-INT.3** — Atualizar este checklist para 100% e mover pasta para `docs/Features/Feito/AtivacaoContaERecuperacaoSenha/` ao concluir

---

## 4. Definition of Done (DoD) da Feature

- [ ] Todos os itens BE/FE/INT acima marcados `[x]`
- [ ] Contas novas nascem inativas e só autenticam após ativação
- [ ] Reenvio disponível em: cadastro pendente, login pendente e link expirado
- [ ] Recuperação por senha temporária com TTL configurável e confirmação de nova senha
- [ ] E-mails via `INotificationDispatchClient` (sem SMTP local); zero plaintext de e-mail no banco
- [ ] Anti-enumeração em forgot/resend respeitada
- [ ] Cobertura/testes e builds FE/BE verdes
- [ ] Variáveis App Service documentadas
- [ ] Nenhuma operação Git autônoma (`R-GOV-GIT`)

---

## 5. Registro de Execução

| Data | Item | Observação |
| :--- | :--- | :--- |
| 2026-12-01 | Documentação criada | Levantamento + planos BE/FE + checklist (0% implementação) |
