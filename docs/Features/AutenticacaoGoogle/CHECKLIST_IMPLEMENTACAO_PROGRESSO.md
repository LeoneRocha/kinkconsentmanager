# Checklist de Implementação e Progresso — Autenticação com Google sem Armazenamento de E-mail

**Projeto:** KinkConsentManager  
**Documento:** Orquestração por Ondas, Rastreamento de Tarefas, Testes e Critérios de Pronto (DoD)  
**Versão:** 1.0  
**Data:** 6 de Dezembro de 2026  
**Status Geral:** ⬜ Não iniciado (0%)  
**Documentos Relacionados:**  
- [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md)  
- [PLANO_IMPLEMENTACAO_BACKEND.md](./PLANO_IMPLEMENTACAO_BACKEND.md)  
- [PLANO_IMPLEMENTACAO_FRONTEND.md](./PLANO_IMPLEMENTACAO_FRONTEND.md)  
- [SmartCoreHub — 04-CHECKLIST-ETAPAS-E-PROGRESSO.md](file:///C:/git/SmartCoreHub/Documentation/Features/Pendding/AUTENTICACAO%20EXTERNA%20GOOGLE%20-%20CORE.SDK/04-CHECKLIST-ETAPAS-E-PROGRESSO.md)

---

## 1. Visão das Ondas

```mermaid
flowchart LR
  subgraph BE ["Backend"]
    B0["GA-B0 Contratos"]
    B1["GA-B1 Migration"]
    B2["GA-B2 Validador local"]
    B3["GA-B3 Serviços"]
    B4["GA-B4 Testes"]
    B5["GA-B5 SDK e troca"]
    B0 --> B1 --> B3
    B0 --> B2 --> B3
    B3 --> B4 --> B5
  end
  subgraph FE ["Frontend"]
    F0["GA-F0 Env/Models/i18n"]
    F1["GA-F1 GIS/AuthService"]
    F2["GA-F2 Signin/Sign-up"]
    F3["GA-F3 Perfil"]
    F4["GA-F4 CSP"]
    F5["GA-F5 QA"]
    F0 --> F1 --> F2 --> F4
    F1 --> F3 --> F4
    F4 --> F5
  end
  B3 -.->|"HTTP estável"| F1
  B4 --> INT["INT Smoke + DoD"]
  F5 --> INT
  INT --> B5
```

---

## 2. Painel de Progresso por Trilha

| Trilha | Escopo | Tarefas | Concluídas | Status Geral |
| :--- | :--- | :---: | :---: | :---: |
| **GA-B0 — Contratos** | Entidade, DTOs, settings, MessageKeys/resx | 6 | 0 | ⬜ Pendente |
| **GA-B1 — Persistência** | Fluent, índice filtrado, migration | 4 | 0 | ⬜ Pendente |
| **GA-B2 — Validador local** | OIDC Google, DI, appsettings | 5 | 0 | ⬜ Pendente |
| **GA-B3 — Serviços/CQRS** | Login Google, vínculo, desvínculo, login, exclusão, legados | 8 | 0 | ⬜ Pendente |
| **GA-B4 — Testes BE** | Unit + integração + Zero-PII | 5 | 0 | ⬜ Pendente |
| **GA-B5 — SDK** | Replicação, publicação, troca, remoção local | 5 | 0 | ⬜ Pendente |
| **GA-F0 — Env/Models/i18n** | `googleClientId`, tipos, chaves | 3 | 0 | ⬜ Pendente |
| **GA-F1 — GIS/APIs** | Serviço GIS, botão, AuthService, AccountApi, interceptor | 5 | 0 | ⬜ Pendente |
| **GA-F2 — Signin/Sign-up** | Botão, conta nova, nota forgot | 4 | 0 | ⬜ Pendente |
| **GA-F3 — Perfil** | Vinculadas, alterar login, senha, exclusão | 5 | 0 | ⬜ Pendente |
| **GA-F4 — CSP** | nginx | 2 | 0 | ⬜ Pendente |
| **GA-F5 — QA FE** | test:ci, check:i18n, tsc, build:prod | 4 | 0 | ⬜ Pendente |
| **INT — Integração Final** | Smoke E2E CA-01..CA-12; arquivar `Feito/` | 4 | 0 | ⬜ Pendente |

**Total:** 0 / 60 · **0%**

---

## 3. Checklist detalhado

### GA-B0 — Contratos

- [ ] `UserKinkExternalLogin` + constante `ExternalLoginProviders.Google`
- [ ] `UserKink`: `EmailHash?`, `PasswordHash?`, `ExternalLogins`, `HasPassword`, `HasEmail`; usos revisados
- [ ] DTOs: `GoogleLoginRequestDto`, `LinkExternalLoginRequestDto`, `ChangeLoginRequestDto`, `DeleteAccountRequestDto.GoogleIdToken`, `UserKinkDto` (+3 campos), `LoginResponseDto.IsNewAccount`
- [ ] `GoogleIdentitySettings` (`Authentication:Google`)
- [ ] MessageKeys `Auth.Google*`, `Account.PasswordNotSet`, `Account.LoginChanged`, `Auth.LoginAlreadyInUse`, `Account.DeleteRequiresCredential`
- [ ] Resx pt-BR / en-US / es-ES

**DoD GA-B0:** build Core OK sem warnings de nullable novos.

### GA-B1 — Persistência

- [ ] `UserKinkConfiguration`: colunas opcionais + índice `EmailHash` filtrado + relação cascade
- [ ] `UserKinkExternalLoginConfiguration` + `DbSet`
- [ ] Migration `AddExternalLoginsAndOptionalCredentials` (Up/Down revisados)
- [ ] Hard delete remove vínculos

**DoD GA-B1:** migration aplica em banco limpo e com dados; script SQL revisado.

### GA-B2 — Validador local

- [ ] Contratos `IExternalIdentityTokenValidator`, `ExternalIdentityPrincipal`, `ExternalIdentityValidationResult`
- [ ] `GoogleIdTokenValidator` (JWKS cache, `iss`, `aud`, lifetime, assinatura, retry em rotação, só `sub`)
- [ ] `AddKcmGoogleIdentity` + resolver por provedor
- [ ] Pacote `Microsoft.IdentityModel.Protocols.OpenIdConnect` em `Directory.Packages.props`
- [ ] `appsettings` com `Enabled=false` e `ClientIds` vazio

**DoD GA-B2:** testes do validador com chaves locais verdes.

### GA-B3 — Serviços e CQRS

- [ ] `POST auth/google` (conta existente / nova / inativa) com rate limiting
- [ ] Geração de login `user_xxxxxxxx` com retry e tratamento de corrida `23505`
- [ ] `POST account/external-logins/google` (vínculo + 409)
- [ ] `DELETE account/external-logins/google` (exige senha; revoga outras sessões)
- [ ] `PATCH account/login`
- [ ] `DELETE account` com senha **ou** reautenticação Google
- [ ] Ajustes legados: login por senha sem senha ⇒ 401 tempo constante; alterar senha ⇒ 422; forgot/reset/resend sem e-mail
- [ ] `GET auth/me` com `hasPassword`, `hasEmail`, `linkedProviders`

**DoD GA-B3:** RN-GA-01..RN-GA-13 implementadas; Swagger atualizado.

### GA-B4 — Testes BE

- [ ] `GoogleIdTokenValidatorTests` (9 cenários)
- [ ] `ExternalAuthenticationServiceTests` + `AccountServiceTests` (vínculo/desvínculo/login/exclusão)
- [ ] Regressão fluxos legados (`AuthenticationServiceTests`)
- [ ] `GoogleAuthApiIntegrationTests` com validador fake (CA-01..CA-10)
- [ ] Teste Zero-PII (logs sem `id_token`/`sub`; zero e-mails para contas Google-only)

**DoD GA-B4:** `dotnet test` verde (Core + API).

### GA-B5 — SDK e troca

- [ ] Módulo replicado no `SmartCoreHub.Core.SDK` (ver checklist do SDK)
- [ ] Nova versão do SDK publicada
- [ ] `Directory.Packages.props` atualizado
- [ ] KCM usando `AddSmartCoreHubGoogleIdentity`
- [ ] Cópia local `Infrastructure/Security/ExternalIdentity` e testes duplicados removidos

**DoD GA-B5:** zero tipos duplicados; `dotnet test` verde.

### GA-F0 — Env, models, i18n

- [ ] `googleClientId` em `AppEnvironment` + orquestrador de build
- [ ] `AuthUser` / `LoginResponse` / `ExternalLoginProvider`
- [ ] Chaves i18n `pages/auth` e `pages/profile` (3 culturas)

**DoD GA-F0:** `check:i18n` OK.

### GA-F1 — GIS e APIs

- [ ] `GoogleIdentityService` (load único, timeout, desabilitado sem clientId)
- [ ] `GoogleSignInButtonComponent` (`signin` / `link` / `reauth`)
- [ ] `AuthService.loginWithGoogle` + `buildAuthUrl('google')`
- [ ] `AccountApiService`: link, unlink, changeLogin, delete com token
- [ ] `PUBLIC_AUTH_ENDPOINT_REGEX` + `google`

**DoD GA-F1:** specs de serviços verdes.

### GA-F2 — Signin, Sign-up, Forgot

- [ ] Botão + divisor + aviso de privacidade em `/signin`
- [ ] Botão + divisor + aviso de privacidade em `/sign_up`
- [ ] Snackbar de conta nova com login gerado e atalho ao perfil
- [ ] Nota em `/auth/forgot-password`

**DoD GA-F2:** specs das páginas verdes.

### GA-F3 — Perfil

- [ ] `linked-accounts-panel`
- [ ] `change-login-panel`
- [ ] `change-password-panel` condicionado a `hasPassword`
- [ ] `delete-account-panel` com modo reautenticação Google
- [ ] Sessão/cabeçalho atualizados após mudanças

**DoD GA-F3:** specs dos painéis verdes.

### GA-F4 — CSP

- [ ] `script-src`, `frame-src`, `connect-src`, `style-src` em todas as `location` do `nginx.conf`
- [ ] Validação no navegador sem violações (e COOP compatível com popup)

**DoD GA-F4:** botão funcional com nginx de produção.

### GA-F5 — QA Frontend

- [ ] `npm run test:ci`
- [ ] `npm run check:i18n`
- [ ] `npx tsc -p tsconfig.app.json --noEmit`
- [ ] `npm run build:prod`

**DoD GA-F5:** pipeline FE verde.

### INT — Integração Final

- [ ] Configurar OAuth Client (Web) no Google Cloud Console: origens `http://localhost:4200` e domínio de produção; ClientId em variáveis de ambiente (backend + build FE)
- [ ] Smoke: primeiro login Google → conta nova → segundo login mesma conta → troca de login
- [ ] Smoke: conta com senha → vincular → login por ambos → desvincular; conta Google-only → exclusão por reauth; verificação no banco (somente `Provider` + `ProviderSubject`)
- [ ] Atualizar status 100%, CHANGELOG/README/ARCHITECTURE e mover para `Feito/` quando produto autorizar

**DoD INT:** CA-01..CA-12 cobertos; documentação atualizada.

---

## 4. Legenda

| Símbolo | Significado |
| :--- | :--- |
| ⬜ | Pendente |
| [/] | Em progresso |
| ✅ | Concluído |

---

## 5. Notas de acompanhamento

| Data | Nota |
| :--- | :--- |
| 2026-12-06 | Levantamento v1.0, planos BE/FE e checklist criados. Decisões: só `sub` persistido; sem e-mail; conta Google separada com vínculo opcional no perfil; login gerado automaticamente (alterável); validador nasce no Core local e é replicado no SmartCoreHub.Core.SDK. Implementação não iniciada. |
