# Checklist de Implementação e Progresso — Autenticação Externa (Google) sem Armazenamento de E-mail

**Projeto:** KinkConsentManager  
**Documento:** Orquestração por Ondas, Rastreamento de Tarefas, Testes e Critérios de Pronto (DoD)  
**Versão:** 1.1  
**Data:** 6 de Dezembro de 2026  
**Status Geral:** ⬜ Não iniciado (0%)  
**Documentos Relacionados:**  
- [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md)  
- [PLANO_IMPLEMENTACAO_BACKEND.md](./PLANO_IMPLEMENTACAO_BACKEND.md)  
- [PLANO_IMPLEMENTACAO_FRONTEND.md](./PLANO_IMPLEMENTACAO_FRONTEND.md)  
- [GUIA_CONFIGURACAO_GOOGLE_OIDC.md](./GUIA_CONFIGURACAO_GOOGLE_OIDC.md)  
- [SmartCoreHub — 04-CHECKLIST-ETAPAS-E-PROGRESSO.md](file:///C:/git/SmartCoreHub/Documentation/Features/Pendding/AUTENTICACAO%20EXTERNA%20GOOGLE%20-%20CORE.SDK/04-CHECKLIST-ETAPAS-E-PROGRESSO.md)

---

## 1. Visão das Ondas

```mermaid
flowchart LR
  subgraph BE ["Backend"]
    B0["GA-B0 Contratos e enum"]
    B1["GA-B1 Migration"]
    B2["GA-B2 Módulo ExternalIdentity"]
    B3["GA-B3 Serviços e rotas"]
    B4["GA-B4 Testes"]
    B5["GA-B5 SDK e troca"]
    B0 --> B1 --> B3
    B0 --> B2 --> B3
    B3 --> B4
  end
  subgraph FE ["Frontend"]
    F0["GA-F0 Env/Models/i18n"]
    F1["GA-F1 Clients/APIs"]
    F2["GA-F2 Signin/Sign-up"]
    F3["GA-F3 Perfil"]
    F4["GA-F4 nginx"]
    F5["GA-F5 QA"]
    F0 --> F1 --> F2 --> F4
    F1 --> F3 --> F4
    F4 --> F5
  end
  GC["GC Google Cloud"]
  B3 -.->|"HTTP estável"| F1
  GC --> INT["INT Smoke + DoD"]
  B4 --> INT
  F5 --> INT
  INT --> B5
```

---

## 2. Painel de Progresso por Trilha

| Trilha | Escopo | Tarefas | Concluídas | Status Geral |
| :--- | :--- | :---: | :---: | :---: |
| **GA-B0 — Contratos** | Enum, entidade, DTOs, options, MessageKeys/resx | 6 | 0 | ⬜ Pendente |
| **GA-B1 — Persistência** | Fluent, índice filtrado, check constraint, migration | 4 | 0 | ⬜ Pendente |
| **GA-B2 — Módulo ExternalIdentity** | Adapter base, Google, factory, facade, cache, builder | 7 | 0 | ⬜ Pendente |
| **GA-B3 — Serviços/Rotas** | Login externo, vínculo, desvínculo, login, exclusão, rate limit, legados | 9 | 0 | ⬜ Pendente |
| **GA-B4 — Testes BE** | Unit + integração + extensibilidade + Zero-PII | 6 | 0 | ⬜ Pendente |
| **GA-B5 — SDK** | Replicação, publicação, troca, remoção local | 5 | 0 | ⬜ Pendente |
| **GA-F0 — Env/Models/i18n** | `externalIdentity`, tipos, chaves | 3 | 0 | ⬜ Pendente |
| **GA-F1 — Clients/APIs** | Abstração, registry, Google client, botão, AuthService, AccountApi, interceptor | 6 | 0 | ⬜ Pendente |
| **GA-F2 — Signin/Sign-up** | Botões, conta nova, erros, nota forgot | 4 | 0 | ⬜ Pendente |
| **GA-F3 — Perfil** | Vinculadas, alterar login, senha, exclusão | 5 | 0 | ⬜ Pendente |
| **GA-F4 — nginx** | CSP + COOP | 3 | 0 | ⬜ Pendente |
| **GA-F5 — QA FE** | test:ci, check:i18n, tsc, build:prod | 4 | 0 | ⬜ Pendente |
| **GC — Google Cloud** | Projeto, branding, audience, clients, variáveis | 5 | 0 | ⬜ Pendente |
| **INT — Integração Final** | Smoke E2E CA-01..CA-14; publicação; arquivar `Feito/` | 4 | 0 | ⬜ Pendente |

**Total:** 0 / 71 · **0%**

---

## 3. Checklist detalhado

### GA-B0 — Contratos

- [ ] Enum `ExternalIdentityProvider : short` (`None=0`, `Google=1`, `Microsoft=2`, `Apple=3` reservados) + teste que fixa os valores
- [ ] `UserKinkExternalLogin` (`Provider` enum) + `UserKink` (`EmailHash?`, `PasswordHash?`, `ExternalLogins`, `HasPassword`, `HasEmail`, `HasAnySignInMethod`); usos revisados
- [ ] DTOs: `ExternalLoginRequestDto`, `ExternalLoginResponseDto`, `LinkExternalLoginRequestDto`, `ChangeLoginRequestDto`, `DeleteAccountRequestDto` (senha xor provedor+token), `UserKinkDto` (+3 campos)
- [ ] `ExternalIdentityOptions` (`Authentication:ExternalIdentity`) + `OidcProviderOptions`
- [ ] MessageKeys `Auth.External*`, `Account.PasswordNotSet`, `Account.LoginChanged`, `Auth.LoginAlreadyInUse`, `Account.DeleteRequiresCredential`
- [ ] Resx `AuthMessages` e `AccountMessages` (en / pt-BR / es-ES)

**DoD GA-B0:** build Core OK sem warnings de nullable novos.

### GA-B1 — Persistência

- [ ] `UserKinkConfiguration`: colunas opcionais + índice `EmailHash` filtrado + relação cascade
- [ ] `UserKinkExternalLoginConfiguration` (`HasConversion<short>()`, check `Provider > 0`, índices únicos) + `DbSet`
- [ ] Migration `AddExternalLoginsAndOptionalCredentials` (Up/Down revisados)
- [ ] Hard delete remove vínculos

**DoD GA-B1:** migration aplica em banco limpo e com dados; script SQL revisado.

### GA-B2 — Módulo ExternalIdentity (espelho do SDK)

- [ ] Contratos: `IExternalIdentityProviderAdapter`, `IExternalIdentityProviderFactory`, `IExternalIdentityService`, `ExternalIdentityPrincipal`, `ExternalIdentityValidationResult`, `ExternalIdentityFailureReason`
- [ ] `OidcIdTokenAdapterBase` (template method: disabled, tamanho, metadata, validação, retry em rotação, ganchos)
- [ ] `GoogleIdTokenAdapter` (somente `sub`)
- [ ] `ExternalIdentityProviderFactory` + `ExternalIdentityService` (facade, logs sanitizados)
- [ ] `OidcConfigurationManagerProvider` (cache por provedor, `IHttpClientFactory`)
- [ ] `ExternalIdentityBuilder` + `AddKcmExternalIdentity(...).AddGoogle()`; pacote `Microsoft.IdentityModel.Protocols.OpenIdConnect`
- [ ] `appsettings` com Google `Enabled=false` e `ClientIds` vazio

**DoD GA-B2:** testes do adapter/factory/builder com chaves locais verdes.

### GA-B3 — Serviços, rotas e rate limiting

- [ ] `POST auth/external/{provider}` (existente / nova / inativa / não suportado)
- [ ] Geração de login `user_xxxxxxxx` com retry e tratamento de corrida `23505`; `IssueSessionAsync` compartilhado
- [ ] `POST account/external-logins/{provider}` (vínculo + 409×2 + idempotência)
- [ ] `DELETE account/external-logins/{provider}` (bloqueia se for o único meio de acesso; revoga outras sessões)
- [ ] `PATCH account/login`
- [ ] `DELETE account` com senha **ou** reautenticação externa (mesmo `Subject`, `iat` ≤ 5 min)
- [ ] Rate limiting novo (`AddRateLimiter`, política `external-auth`, `UseRateLimiter`, `UseForwardedHeaders` verificado)
- [ ] Ajustes legados: login por senha sem senha ⇒ 401 tempo constante; alterar senha ⇒ 422; forgot/reset/resend sem e-mail
- [ ] `GET auth/me` com `hasPassword`, `hasEmail`, `linkedProviders`

**DoD GA-B3:** RN-EX-01..RN-EX-14 implementadas; Swagger atualizado.

### GA-B4 — Testes BE

- [ ] `GoogleIdTokenAdapterTests` (10 cenários, incluindo claim `email` ignorada)
- [ ] `ExternalIdentityProviderFactoryTests`, `ExternalIdentityServiceTests`, `ExternalIdentityBuilderTests`
- [ ] `ExternalAuthenticationServiceTests` + `ExternalLoginAccountServiceTests` + `AccountServiceTests`
- [ ] Regressão fluxos legados (`AuthenticationServiceTests`)
- [ ] `ExternalAuthApiIntegrationTests` (CA-01..CA-10, CA-12) + `ExternalProviderExtensibilityTests` (CA-14)
- [ ] Zero-PII (logs sem `id_token`/`Subject`; zero e-mails para contas sem e-mail)

**DoD GA-B4:** `dotnet test` verde (Core + API).

### GA-B5 — SDK e troca

- [ ] Módulo replicado no `SmartCoreHub.Core.SDK` (ver checklist do SDK)
- [ ] Nova versão do SDK publicada
- [ ] `Directory.Packages.props` atualizado
- [ ] KCM usando `AddSmartCoreHubExternalIdentity(...).AddGoogle()`
- [ ] Cópia local (`Domain/Security/ExternalIdentity`, `Infrastructure/Security/ExternalIdentity`) e testes duplicados removidos

**DoD GA-B5:** zero tipos duplicados; `dotnet test` verde; sem migration (enum com valores idênticos).

### GA-F0 — Env, models, i18n

- [ ] `externalIdentity.google.clientId` em `AppEnvironment` + orquestrador (`KCM_GOOGLE_CLIENT_ID`)
- [ ] `ExternalIdentityProvider`, `EXTERNAL_PROVIDER_ROUTE`, `AuthUser` (+3 campos), `ExternalLoginResponse`
- [ ] Chaves i18n `pages/auth` e `pages/profile` (3 culturas)

**DoD GA-F0:** `check:i18n` OK.

### GA-F1 — Clients e APIs

- [ ] `ExternalIdentityClient` + `EXTERNAL_IDENTITY_CLIENTS` + `ExternalIdentityRegistry` + `provideExternalIdentity(withGoogle())`
- [ ] `GoogleIdentityScriptLoader` + `GoogleIdentityClient` (popup, FedCM, locale)
- [ ] `ExternalSignInButtonComponent` (`signin` / `signup` / `link` / `reauth`)
- [ ] `AuthService.loginWithExternalProvider` + `buildAuthUrl('external', ...)`
- [ ] `AccountApiService`: link, unlink, changeLogin, delete com reauth
- [ ] `PUBLIC_AUTH_ENDPOINT_REGEX` + `external/[a-z]+`

**DoD GA-F1:** specs de serviços/registry verdes.

### GA-F2 — Signin, Sign-up, Forgot

- [ ] Botões por provedor habilitado + divisor + aviso de privacidade em `/signin`
- [ ] Idem em `/sign_up`
- [ ] Snackbar de conta nova + tratamento de 401/403/404/429/503
- [ ] Nota em `/auth/forgot-password`

**DoD GA-F2:** specs das páginas verdes.

### GA-F3 — Perfil

- [ ] `linked-accounts-panel` (bloqueio de desvínculo do único meio de acesso)
- [ ] `change-login-panel`
- [ ] `change-password-panel` condicionado a `hasPassword`
- [ ] `delete-account-panel` com modo reautenticação
- [ ] Sessão/cabeçalho atualizados após mudanças

**DoD GA-F3:** specs dos painéis verdes.

### GA-F4 — nginx

- [ ] CSP `script-src`, `frame-src`, `connect-src`, `style-src` em todas as `location`
- [ ] COOP `same-origin` → `same-origin-allow-popups` em todas as `location`
- [ ] Validação no container com nginx (popup devolve credencial; sem violações)

**DoD GA-F4:** botão funcional com nginx de produção.

### GA-F5 — QA Frontend

- [ ] `npm run test:ci`
- [ ] `npm run check:i18n`
- [ ] `npx tsc -p tsconfig.app.json --noEmit`
- [ ] `npm run build:prod`

**DoD GA-F5:** pipeline FE verde.

### GC — Google Cloud (ver [guia](./GUIA_CONFIGURACAO_GOOGLE_OIDC.md))

- [ ] Projeto criado/selecionado
- [ ] Branding (nome, suporte, home, privacidade, termos, domínios autorizados)
- [ ] Audience `External` + test users
- [ ] OAuth Client Web por ambiente (origens corretas, sem redirect URI, secret não utilizado)
- [ ] Variáveis backend (`Authentication__ExternalIdentity__Providers__Google__*`) e frontend (`KCM_GOOGLE_CLIENT_ID`) configuradas

**DoD GC:** `POST auth/external/google` com token inválido retorna 401 (provedor habilitado) em homologação.

### INT — Integração Final

- [ ] Smoke: primeiro login Google → conta nova → relogin mesma conta → troca de login; banco com apenas `Provider=1` + `ProviderSubject`
- [ ] Smoke: conta com senha → vincular → login por ambos → desvincular; conta sem senha → exclusão por reauth; rate limiting 429; logs sem PII
- [ ] Publicar app no Google (Audience → Publish app) e smoke em produção com conta não-test-user
- [ ] Atualizar status 100%, CHANGELOG/README/ARCHITECTURE, inventário LGPD e mover para `Feito/` quando produto autorizar

**DoD INT:** CA-01..CA-14 cobertos; documentação atualizada.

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
| 2026-12-06 | v1.0: levantamento, planos BE/FE e checklist criados. Decisões: só `sub` persistido; sem e-mail; conta Google separada com vínculo opcional no perfil; login gerado automaticamente (alterável); módulo nasce no Core local e é replicado no SmartCoreHub.Core.SDK. |
| 2026-12-06 | v1.1 (revisão): `Provider` passa a enum `ExternalIdentityProvider` (`smallint`); arquitetura genérica adapter/template method/factory/facade/builder (BE) e client/registry (FE); rotas `external/{provider}`; rate limiting identificado como inexistente e incluído como trabalho novo; COOP `same-origin-allow-popups` obrigatório; reauth com janela de 5 min; nova trilha GC + [GUIA_CONFIGURACAO_GOOGLE_OIDC.md](./GUIA_CONFIGURACAO_GOOGLE_OIDC.md). Implementação não iniciada. |
