# Checklist de Implementação e Progresso — Autenticação Externa (Google) sem Armazenamento de E-mail

**Projeto:** KinkConsentManager  
**Documento:** Orquestração por Ondas, Rastreamento de Tarefas, Testes e Critérios de Pronto (DoD)  
**Versão:** 1.3  
**Data:** 7 de Dezembro de 2026  
**Status Geral:** [/] Em progresso (86%) — código BE/FE e migração para o `SmartCoreHub.Core.SDK` (`20261207.303.0`, GA-B5) concluídos e testados; pendentes: Google Cloud (GC), validação nginx em container e integração final (INT)  
**Documentos Relacionados:**  
- [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md)  
- [PLANO_IMPLEMENTACAO_BACKEND.md](./PLANO_IMPLEMENTACAO_BACKEND.md)  
- [GUIA_CONFIGURACAO_AZURE_E_MIGRACAO_SDK.md](./GUIA_CONFIGURACAO_AZURE_E_MIGRACAO_SDK.md)  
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
| **GA-B0 — Contratos** | Enum, entidade, DTOs, options, MessageKeys/resx | 6 | 6 | ✅ Concluído |
| **GA-B1 — Persistência** | Fluent, índice filtrado, check constraint, migration | 4 | 4 | ✅ Concluído |
| **GA-B2 — Módulo ExternalIdentity** | Adapter base, Google, factory, facade, cache, builder | 7 | 7 | ✅ Concluído |
| **GA-B3 — Serviços/Rotas** | Login externo, vínculo, desvínculo, login, exclusão, rate limit, legados | 9 | 9 | ✅ Concluído |
| **GA-B4 — Testes BE** | Unit + integração + extensibilidade + Zero-PII | 6 | 6 | ✅ Concluído |
| **GA-B5 — SDK** | Replicação, publicação, troca, remoção local | 5 | 5 | ✅ Concluído |
| **GA-F0 — Env/Models/i18n** | `externalIdentity`, tipos, chaves | 3 | 3 | ✅ Concluído |
| **GA-F1 — Clients/APIs** | Abstração, registry, Google client, botão, AuthService, AccountApi, interceptor | 6 | 6 | ✅ Concluído |
| **GA-F2 — Signin/Sign-up** | Botões, conta nova, erros, nota forgot | 4 | 4 | ✅ Concluído |
| **GA-F3 — Perfil** | Vinculadas, alterar login, senha, exclusão | 5 | 5 | ✅ Concluído |
| **GA-F4 — nginx** | CSP + COOP | 3 | 2 | [/] Em progresso |
| **GA-F5 — QA FE** | test:ci, check:i18n, tsc, build:prod | 4 | 4 | ✅ Concluído |
| **GC — Google Cloud** | Projeto, branding, audience, clients, variáveis | 5 | 0 | ⬜ Pendente |
| **INT — Integração Final** | Smoke E2E CA-01..CA-14; publicação; arquivar `Feito/` | 4 | 0 | ⬜ Pendente |

**Total:** 61 / 71 · **86%**

---

## 3. Checklist detalhado

### GA-B0 — Contratos

- [x] Enum `ExternalIdentityProvider : short` (`None=0`, `Google=1`, `Microsoft=2`, `Apple=3` reservados) + teste que fixa os valores
- [x] `UserKinkExternalLogin` (`Provider` enum) + `UserKink` (`EmailHash?`, `PasswordHash?`, `ExternalLogins`, `HasPassword`, `HasEmail`, `HasAnySignInMethod`); usos revisados
- [x] DTOs: `ExternalLoginRequestDto`, `ExternalLoginResponseDto`, `LinkExternalLoginRequestDto`, `ChangeLoginRequestDto`, `DeleteAccountRequestDto` (senha xor provedor+token), `UserKinkDto` (+3 campos)
- [x] `ExternalIdentityOptions` (`Authentication:ExternalIdentity`) + `OidcProviderOptions`
- [x] MessageKeys `Auth.External*`, `Account.PasswordNotSet`, `Account.LoginChanged`, `Auth.LoginAlreadyExists` (chave existente reutilizada no lugar de `Auth.LoginAlreadyInUse`), `Account.DeleteRequiresCredential`
- [x] Resx `AuthMessages` e `AccountMessages` (en / pt-BR / es-ES)

**DoD GA-B0:** ✅ build Core OK sem warnings de nullable novos.

### GA-B1 — Persistência

- [x] `UserKinkConfiguration`: colunas opcionais + índice `EmailHash` filtrado + relação cascade
- [x] `UserKinkExternalLoginConfiguration` (`HasConversion<short>()`, check `Provider > 0`, índices únicos) + `DbSet`
- [x] Migration `20261207003233_AddExternalLoginsAndOptionalCredentials` (Up/Down revisados)
- [x] Hard delete remove vínculos (integração: exclusão por reauth sem resíduo)

**DoD GA-B1:** ✅ migration gerada e revisada; aplicação em banco de homologação fica no INT.

### GA-B2 — Módulo ExternalIdentity (espelho do SDK)

- [x] Contratos: `IExternalIdentityProviderAdapter`, `IExternalIdentityProviderFactory`, `IExternalIdentityService`, `ExternalIdentityPrincipal`, `ExternalIdentityValidationResult`, `ExternalIdentityFailureReason`
- [x] `OidcIdTokenAdapterBase` (template method: disabled, tamanho, metadata, validação, retry em rotação, ganchos)
- [x] `GoogleIdTokenAdapter` (somente `sub`)
- [x] `ExternalIdentityProviderFactory` + `ExternalIdentityService` (facade, logs sanitizados)
- [x] `OidcConfigurationManagerProvider` (cache por provedor, `IHttpClientFactory` com rotação de handler/DNS `PooledConnectionLifetime = 15m`)
- [x] `ExternalIdentityBuilder` + `AddKcmExternalIdentity(...).AddGoogle()` + `ExternalIdentityOptionsValidator` (`ValidateOnStart`); pacote `Microsoft.IdentityModel.Protocols.OpenIdConnect`
- [x] `appsettings` com Google `Enabled=false` e `ClientIds` vazio

**DoD GA-B2:** ✅ testes do adapter/factory/builder com chaves RSA locais verdes.

### GA-B3 — Serviços, rotas e rate limiting

- [x] `POST auth/external/{provider}` (existente / nova / inativa / não suportado antes da validação de body), `POST auth/external/{provider}/callback` (GIS `ux_mode: 'redirect'`) e `POST auth/external/exchange` (código de uso único com TTL 60s via `InMemoryExternalRedirectCodeStore`)
- [x] Geração de login neutro `name_<unix-timestamp>` (ex.: `name_1796661747`) com guarda monotônica thread-safe (`Interlocked`), retry e recuperação de corrida `23505` (`PostgresUniqueViolationHelper`); `UserSessionIssuer` compartilhado
- [x] `POST account/external-logins/{provider}` (vínculo + 409×2 + idempotência + distinção de constraint `23505`)
- [x] `DELETE account/external-logins/{provider}` (bloqueia se for o único meio de acesso; remove vínculo + revoga demais sessões em transação única; `.Trim()` em `refreshToken` preserva a sessão atual)
- [x] `PATCH account/login`
- [x] `DELETE account` com senha **ou** reautenticação externa (mesmo `Subject`, `iat` ≤ 5 min e rejeição de `iat` futuro, sem mistura de modos), com rate limiting `external-auth` e guarda 401 em `AccountsController`
- [x] Rate limiting novo (`AddRateLimiter`, política `external-auth` por IP normalizado IPv4/IPv6); `UseRateLimiter` já é chamado pelo pipeline do SDK (não duplicado)
- [x] Ajustes legados: login por senha sem senha ou usuário inexistente ⇒ 401 tempo constante (BCrypt dummy); alterar senha ⇒ 422; forgot/reset/resend sem e-mail
- [x] `GET auth/me`, `POST auth/login` e `POST auth/refresh` com `hasPassword`, `hasEmail`, `linkedProviders`

**DoD GA-B3:** ✅ RN-EX-01..RN-EX-14 implementadas.

### GA-B4 — Testes BE

- [x] `GoogleIdTokenAdapterTests` (válido, emissor sem esquema, aud/iss errados, expirado, chave desconhecida, rotação, `sub` ausente/longo, desabilitado, sem ClientIds, token vazio/grande, metadata indisponível, logs sem PII)
- [x] Factory/Service/Builder consolidados em `ExternalIdentityModuleTests` (enum, parser, factory, facade, DI, extensibilidade)
- [x] `ExternalAuthenticationServicesTests` (login/link/unlink/changeLogin) + validadores de conta
- [x] Regressão fluxos legados (suíte Core completa verde)
- [x] `ExternalAuthApiIntegrationTests` (CA-01..CA-10, CA-12, 429 em fixture dedicada) + extensibilidade (CA-14) via `AddProvider<MicrosoftFakeAdapter>`
- [x] Zero-PII (logs sem `id_token`/`Subject`; `ToString` mascarado; zero e-mails para contas sem e-mail)

**DoD GA-B4:** ✅ `dotnet test` verde — Core 475/475, API 80/80.

### GA-B5 — SDK e troca

- [x] Módulo replicado no `SmartCoreHub.Core.SDK` (namespaces `SmartCoreHub.Core.SDK.{Domain,Infrastructure}.Security.ExternalIdentity`, `AddSmartCoreHubExternalIdentity`, `ExternalIdentityOptionsValidator`, rotação DNS `SocketsHttpHandler`, 75 testes xUnit do módulo)
- [x] Cópia local marcada `[Obsolete]` (`KCMEXT001`, em `WarningsNotAsErrors`) apontando para o SDK — passo a passo em [GUIA_CONFIGURACAO_AZURE_E_MIGRACAO_SDK.md](./GUIA_CONFIGURACAO_AZURE_E_MIGRACAO_SDK.md) §9
- [x] Nova versão do SDK publicada (`20261207.303.0` no NuGet)
- [x] `Directory.Packages.props` atualizado (`20261207.303.0`) e referência direta a `Microsoft.IdentityModel.Protocols.OpenIdConnect` removida
- [x] KCM usando `AddSmartCoreHubExternalIdentity(...).AddGoogle()` e `using SmartCoreHub.Core.SDK.*.Security.ExternalIdentity`
- [x] Cópia local (`Domain/Security/ExternalIdentity`, `Infrastructure/Security/ExternalIdentity`), testes duplicados (`Core.Tests/Infrastructure/Security/ExternalIdentity`) e `KCMEXT001` removidos

**DoD GA-B5:** ✅ zero tipos duplicados; build 0 warnings/0 erros; `dotnet test` verde (Core 433/433 + API 80/80); sem migration (enum com valores idênticos).

### GA-F0 — Env, models, i18n

- [x] `externalIdentity.google.enabled` + `clientId` em `AppEnvironment` + orquestrador (`KCM_GOOGLE_ENABLED`, `KCM_GOOGLE_CLIENT_ID`, `scripts/external-identity-config-updater.js`)
- [x] `ExternalIdentityProvider`, `EXTERNAL_PROVIDER_ROUTE`, `AuthUser` (+3 campos opcionais), `ExternalLoginResponse`
- [x] Chaves i18n `pages/auth` e `pages/profile` (3 culturas)

**DoD GA-F0:** ✅ `check:i18n` OK.

### GA-F1 — Clients e APIs

- [x] `ExternalIdentityClient` + `EXTERNAL_IDENTITY_CLIENTS` + `ExternalIdentityRegistry` + `provideExternalIdentity(withGoogle())`
- [x] `GoogleIdentityScriptLoader` + `GoogleIdentityClient` (popup, FedCM, locale)
- [x] `ExternalSignInButtonComponent` (`signin` / `signup` / `link` / `reauth`)
- [x] `AuthService.loginWithExternalProvider` + `buildAuthUrl('external', ...)`
- [x] `AccountApiService`: link, unlink, changeLogin, delete com reauth, `refreshCurrentUser` (`GET auth/me`)
- [x] `PUBLIC_AUTH_ENDPOINT_REGEX` + `external/[a-z]+`; 401 de credencial rejeitada não dispara refresh

**DoD GA-F1:** ✅ specs de serviços/registry/client/loader/botão/interceptor verdes.

### GA-F2 — Signin, Sign-up, Forgot

- [x] Botões por provedor habilitado + divisor + aviso de privacidade em `/signin` (componente compartilhado `app-auth-external-section`)
- [x] Idem em `/sign_up`
- [x] Snackbar de conta nova + tratamento de 401/403/404/429/503
- [x] Nota em `/auth/forgot-password`

**DoD GA-F2:** ✅ specs das páginas e da seção externa verdes.

### GA-F3 — Perfil

- [x] `linked-accounts-panel` (bloqueio de desvínculo do único meio de acesso)
- [x] `change-login-panel`
- [x] `change-password-panel` condicionado a `hasPassword`
- [x] `delete-account-panel` com modo reautenticação
- [x] Sessão/cabeçalho atualizados após mudanças (`AuthService.updateCurrentUser`)

**DoD GA-F3:** ✅ specs dos painéis verdes.

### GA-F4 — nginx

- [x] CSP `script-src`, `frame-src`, `connect-src`, `style-src` em todas as `location`
- [x] COOP `same-origin` → `same-origin-allow-popups` em todas as `location`
- [ ] Validação no container com nginx (popup devolve credencial; sem violações) — depende de Client ID (GC)

**DoD GA-F4:** botão funcional com nginx de produção.

### GA-F5 — QA Frontend

- [x] `npm run test:ci` — 132 suítes / 571 testes; cobertura 88,73% statements
- [x] `npm run check:i18n` — 702 chaves sincronizadas nas 3 culturas
- [x] `npx tsc -p tsconfig.app.json --noEmit` (e `tsconfig.spec.json`)
- [x] `npm run build:prod` — sem alteração indevida dos arquivos `environment*.ts`

**DoD GA-F5:** ✅ pipeline FE verde.

### GC — Google Cloud (ver [guia](./GUIA_CONFIGURACAO_GOOGLE_OIDC.md))

- [ ] Projeto criado/selecionado
- [ ] Branding (nome, suporte, home, privacidade, termos, domínios autorizados)
- [ ] Audience `External` + test users
- [ ] OAuth Client Web por ambiente (origens JavaScript autorizadas ex.: `https://kinkconsentmanager.com`, `www`, SWA / `localhost`, + **Authorized redirect URIs** apontando para `/api/v1/auth/external/google/callback`; secret não utilizado)
- [ ] Variáveis backend (`Authentication__ExternalIdentity__Providers__Google__*`, `ApplicationUrls__FrontendPublicBaseUrl="https://kinkconsentmanager.com"`) e frontend (`KCM_GOOGLE_ENABLED`, `KCM_GOOGLE_CLIENT_ID`) configuradas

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

## 5. Desvios em relação aos planos

| Área | Plano | Implementado | Motivo |
| :--- | :--- | :--- | :--- |
| Ganchos do adapter base | `ValidateIssuer`, `ValidateProviderClaims(IDictionary)`, `ExtractSubject` | `BuildValidationParameters` (onde se define `IssuerValidator`), `ValidateProviderSpecific(JsonWebToken, options)`, `ExtractSubject(ClaimsIdentity, options)`, `ValidAlgorithms` | Acesso tipado ao token validado |
| MessageKeys | `Auth.LoginAlreadyInUse` | `Auth.LoginAlreadyExists` (existente) | Evitar chave duplicada com a mesma semântica do cadastro |
| Validação de conta | 400 | 422 (`Account.*`) | Mantém o padrão já usado pelo `AccountController` |
| Rate limiting | `UseRateLimiter` no host | Apenas `AddRateLimiter` + política `external-auth` | O pipeline do SDK já chama `UseRateLimiter` |
| Desvínculo | `DELETE` sem corpo | Corpo `{ refreshToken }` | Revogar as demais sessões preservando a atual |
| i18n perfil | Chaves planas `profile*` | Aninhadas `profile.account.{linkedAccounts,changeLogin,…}` | Padrão existente de `pages/profile` |
| i18n auth | Lista do plano | + `authExternalAccountInactive`, `authExternalTooManyAttempts`, `authExternalLoading`, `authExternalRetry` | Estados de erro/carregamento do botão |
| FE signin/sign-up | Lógica em cada página | Componente compartilhado `app-auth-external-section` | Pós-login idêntico nas duas páginas |
| `AuthUser` | Campos obrigatórios | `hasPassword?`, `hasEmail?`, `linkedProviders?` (ausente ⇒ conta com senha) | Compatível com sessões persistidas antes da feature |
| `GET auth/me` | No `AuthService` | `AccountApiService.refreshCurrentUser` (chamado pelo painel de contas vinculadas) | Evita requisição extra fora do perfil |
| GIS | Vários botões por tela | No máximo um botão por provedor por tela + cancelamento por `AbortSignal`; suporte a `ux_mode: 'redirect'` padrão (com dropdown para `popup`), tema reativo (`filled_black`/`outline`) + `color-scheme: light` no host | GIS mantém um único callback global por página; evita overwrite tardio após destroy e borda branca em tema escuro |
| Segurança headers | `Referrer-Policy: no-referrer` | `strict-origin-when-cross-origin` em `index.html`, `nginx.conf` e `staticwebapp.config.json` (+ COOP `same-origin-allow-popups` no SWA) | Evita rejeição de origem pelo GIS |
| Rate limit `DELETE account` | Apenas em `auth/external` e `external-logins` | Também aplicado em `DELETE api/v1/account` | Endpoint executa validação OIDC/JWKS na reautenticação |

---

## 6. Notas de acompanhamento

| Data | Nota |
| :--- | :--- |
| 2026-12-06 | v1.0: levantamento, planos BE/FE e checklist criados. Decisões: só `sub` persistido; sem e-mail; conta Google separada com vínculo opcional no perfil; login gerado automaticamente (alterável); módulo nasce no Core local e é replicado no SmartCoreHub.Core.SDK. |
| 2026-12-06 | v1.1 (revisão): `Provider` passa a enum `ExternalIdentityProvider` (`smallint`); arquitetura genérica adapter/template method/factory/facade/builder (BE) e client/registry (FE); rotas `external/{provider}`; rate limiting identificado como inexistente e incluído como trabalho novo; COOP `same-origin-allow-popups` obrigatório; reauth com janela de 5 min; nova trilha GC + [GUIA_CONFIGURACAO_GOOGLE_OIDC.md](./GUIA_CONFIGURACAO_GOOGLE_OIDC.md). Implementação não iniciada. |
| 2026-12-06 | v1.2: GA-B0..B4 e GA-F0..F5 implementados (Google `Enabled=false`, sem Client ID — testes com fakes/chaves locais). Gates: BE Core 463/463 + API 78/78; FE test:ci 558/558, check:i18n, tsc, build:prod verdes; nginx CSP/COOP ajustados. Módulo + 41 testes xUnit replicados no SmartCoreHub.Core.SDK (build multi-TFM e suíte SDK 2616/2616 verdes). Pendentes: GC, validação nginx em container, INT e GA-B5 (publicação/troca do SDK). |
| 2026-12-06 | Deploy/migração: criado [GUIA_CONFIGURACAO_AZURE_E_MIGRACAO_SDK.md](./GUIA_CONFIGURACAO_AZURE_E_MIGRACAO_SDK.md) (Static Web App, App Service, mapa KCM→SDK). Achado: o workflow da Static Web App roda `npm run build` (orquestrador sem `--prod`) e não recebe env, então `KCM_GOOGLE_CLIENT_ID` não chega ao bundle de produção — requer `app_build_command: "npm run build:prod"` + `env`. 19 tipos + `AddKcmExternalIdentity`/`AddGoogle`/`AddProvider` marcados `[Obsolete]` (`KCMEXT001`, 31 arquivos de uso); build 0 erros, Core 463/463 + API 78/78. |
| 2026-12-07 | v1.3 (UX + redirect + SDK publicado): migração concluída para `SmartCoreHub.Core.SDK` `20261207.303.0` + flag `externalIdentity.google.enabled`; layout unificado de login/cadastro com bloco social dentro do card, botão reativo a tema/largura e `color-scheme: light`; login temporário neutro `name_<unix-timestamp>` (segundos Unix monotônicos); fluxo padrão na mesma aba (`ux_mode: 'redirect'` via `POST auth/external/{provider}/callback` + `POST auth/external/exchange` + `#ext_code`) com dropdown para alternar para `popup`; `<meta name="referrer" content="strict-origin-when-cross-origin">` em `index.html`; novo texto de privacidade (`authExternalPrivacyNotice`); docs atualizados para domínio `https://kinkconsentmanager.com`. Gates: BE Core 434/434 + API 82/82; FE 132 suítes / 571 testes, `check:i18n` 702 chaves, `tsc` e `build:prod` verdes. |
| 2026-12-07 | v1.3 (revisão pós-commit `430d52d`): corrigidos `LinkedProviders` ausente em `auth/login` e `auth/refresh`, corrida `23505` no primeiro login/vínculo/troca de login, transação atômica + `.Trim()` no desvínculo, BCrypt dummy para usuário inexistente, validação de provedor antes do body, guarda 401 + rate limit em `AccountsController`, validação de `iat` futuro e payload misto na exclusão, rotação DNS do `HttpClient` OIDC e `ExternalIdentityOptionsValidator` (`ValidateOnStart`). No FE: `AbortSignal` contra overwrite tardio do GIS, `replaceChildren` no retry, `inert` quando desabilitado, re-render em troca de idioma, seleção de provedor habilitado na exclusão, fiação de `KCM_GOOGLE_CLIENT_ID` em `Dockerfile`/workflows e `Referrer-Policy: strict-origin-when-cross-origin` + COOP no SWA. Melhorias de `ExternalIdentity` replicadas no `SmartCoreHub.Core.SDK` (build multi-TFM 0 erros, 75 testes do módulo verdes). Gates KCM: Core 475/475, API 80/80, FE 132 suítes / 562 testes, `check:i18n` 697 chaves, `tsc` e `build:prod` verdes. |
| 2026-12-07 | Migração GA-B5 concluída: `SmartCoreHub.Core.SDK` atualizado para `20261207.303.0`, `AddSmartCoreHubExternalIdentity(...).AddGoogle()` adotado, cópia local + testes unitários duplicados + referência direta `Microsoft.IdentityModel.Protocols.OpenIdConnect` + `KCMEXT001` removidos. Build 0 warnings/0 erros; `dotnet test` verde (Core 433/433 + API 80/80). |
