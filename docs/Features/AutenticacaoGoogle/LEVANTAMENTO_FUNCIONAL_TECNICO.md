# Levantamento Funcional e Técnico — Autenticação com Google sem Armazenamento de E-mail

**Projeto:** KinkConsentManager — Plataforma de Checklists de Limites, Consentimento e Práticas Consensuais  
**Documento:** Login social "Entrar com Google" (OIDC) persistindo **apenas** o identificador imutável `sub` do Google — sem e-mail, nome ou foto  
**Versão:** 1.0  
**Data:** 6 de Dezembro de 2026  
**Status:** ⬜ Planejado (implementação não iniciada)  
**Planos:** [Backend](./PLANO_IMPLEMENTACAO_BACKEND.md) · [Frontend](./PLANO_IMPLEMENTACAO_FRONTEND.md) · [CHECKLIST_IMPLEMENTACAO_PROGRESSO.md](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)  
**Dependências:**  
- [Ativação de Conta e Recuperação de Senha](../Feito/AtivacaoContaERecuperacaoSenha/LEVANTAMENTO_FUNCIONAL_TECNICO.md) (fluxos por e-mail que **não** se aplicam a contas Google-only)  
- [Alterar Senha e Exclusão de Conta](../Feito/ALTERAR_SENHA_E_EXCLUSAO_CONTA/) (exclusão passa a aceitar reautenticação Google)  
- Migration `20261127220440_ReplaceEmailWithEmailHashLgpd` (e-mail já persistido apenas como hash SHA-256)  
- Building block reutilizável no SmartCoreHub.Core.SDK: [`C:\git\SmartCoreHub\Documentation\Features\Pendding\AUTENTICACAO EXTERNA GOOGLE - CORE.SDK\`](file:///C:/git/SmartCoreHub/Documentation/Features/Pendding/AUTENTICACAO%20EXTERNA%20GOOGLE%20-%20CORE.SDK/01-LEVANTAMENTO-FUNCIONAL-E-TECNICO.md)

---

## Sumário

1. [Visão Geral e Motivação](#1-visão-geral-e-motivação)
2. [Estado Atual](#2-estado-atual)
3. [Decisões de Produto](#3-decisões-de-produto)
4. [Modelo de Dados](#4-modelo-de-dados)
5. [Identidade Externa (Zero-PII)](#5-identidade-externa-zero-pii)
6. [Regras de Negócio](#6-regras-de-negócio)
7. [Requisitos Funcionais](#7-requisitos-funcionais)
8. [Requisitos Não-Funcionais e LGPD](#8-requisitos-não-funcionais-e-lgpd)
9. [Contratos de API](#9-contratos-de-api)
10. [Frontend](#10-frontend)
11. [Estratégia de Reuso (Core local → SmartCoreHub.Core.SDK)](#11-estratégia-de-reuso-core-local--smartcorehubcoresdk)
12. [Critérios de Aceite](#12-critérios-de-aceite)
13. [Fora de Escopo](#13-fora-de-escopo)
14. [Ondas sugeridas (índice)](#14-ondas-sugeridas-índice)

---

## 1. Visão Geral e Motivação

Hoje o cadastro exige **login + e-mail + senha**. O e-mail já é armazenado apenas como hash SHA-256 (`UserKink.EmailHash`), mas ainda é **solicitado** ao usuário e trafega em memória para envio de ativação e recuperação.

A nova capacidade oferece **"Entrar com Google"** com uma garantia mais forte de privacidade:

| Objetivo | Como |
| :--- | :--- |
| Não pedir e-mail | O fluxo Google não tem campo de e-mail; o usuário apenas autoriza no Google |
| Não gravar e-mail (nem hash) | O backend **não lê** as claims `email`, `email_verified`, `name`, `picture`, `given_name`, `family_name`, `locale` |
| Identidade estável | Persistir somente o par (`Provider = "google"`, `ProviderSubject = sub`) — `sub` é o identificador **imutável** e único da conta Google |
| Fricção mínima | Conta criada já ativa, com login gerado automaticamente (alterável depois) |

**Consequência aceita pelo produto:** sem e-mail armazenado, **não há** recuperação de senha, ativação ou qualquer envio de e-mail para contas Google-only. A recuperação de acesso depende exclusivamente do acesso do usuário à própria conta Google.

```mermaid
flowchart TD
  signin["/signin ou /sign_up"]
  gis["Google Identity Services"]
  api["POST api/v1/auth/google"]
  validator["ExternalIdentityTokenValidator"]
  lookup{"ExternalLogin existe?"}
  existing["Sessão da conta vinculada"]
  create["Cria UserKink ativo + login user_xxxxxxxx"]
  session["JWT + refresh token"]

  signin --> gis
  gis -->|"id_token"| api
  api --> validator
  validator -->|"Provider + Subject apenas"| lookup
  lookup -->|"sim"| existing
  lookup -->|"não"| create
  existing --> session
  create --> session
```

---

## 2. Estado Atual

| Área | Situação | Referência |
| :--- | :--- | :--- |
| Entidade de usuário | `UserKink : LongEntityBase` com `Login`, `NormalizedLogin`, `EmailHash` (**obrigatório**, único), `PasswordHash` (**obrigatório**) | `backend/Core/KinkConsentManager.Core/Domain/Entities/UserKink.cs` |
| Configuração EF | `EmailHash.IsRequired()`, `PasswordHash.IsRequired()`; índices únicos `IX_UserKinks_EmailHash`, `IX_UserKinks_NormalizedLogin`, `IX_UserKinks_Login`; índice único filtrado em `ActivationTokenHash` | `Infrastructure/Data/Configurations/UserKinkConfiguration.cs` |
| Login | `POST api/v1/auth/login` com `LoginOrEmail` + `Password` (BCrypt via SDK) | `API/Controllers/V1/AuthController.cs`, `Service/Services/AuthenticationService.cs` |
| Sessão | JWT HS512 (sem claim de e-mail) + refresh token rotativo armazenado como hash | `Service/Security/JwtTokenService.cs` |
| Recuperação | Ativação, reenvio, forgot/reset dependem do e-mail informado na requisição | `AuthenticationService.AccountRecovery.cs` |
| Conta | Alterar senha e excluir conta exigem `CurrentPassword` | `Service/Services/AccountService.cs` |
| Login externo | **Inexistente** (nenhum pacote OIDC/Google no `Directory.Packages.props`) | — |
| SDK | `SmartCoreHub.Core.SDK` **não** possui building block de identidade externa | — |
| Frontend | `AuthService` com `buildAuthUrl` tipado; `PUBLIC_AUTH_ENDPOINT_REGEX` no interceptor; CSP do nginx bloqueia `accounts.google.com` | `frontend/src/app/core/services/auth.service.ts`, `core/interceptors/auth.interceptor.ts`, `frontend/nginx.conf` |

---

## 3. Decisões de Produto

| Decisão | Escolha fechada |
| :--- | :--- |
| Provedor | Google via OpenID Connect (Google Identity Services no frontend; validação do `id_token` no backend) |
| Dado persistido do Google | **Somente** `sub` (em `UserKinkExternalLogins.ProviderSubject`) |
| E-mail | **Nunca** solicitado, lido, persistido, hasheado ou logado no fluxo Google |
| Relação com contas existentes | Login Google sempre resolve para a conta dona daquele `sub`; se não houver, **cria nova conta**. Não há vínculo automático por e-mail (impossível por design) |
| Vínculo manual | Usuário autenticado (login/senha) pode **vincular** e **desvincular** Google no `/profile` |
| Desvínculo | Permitido apenas se a conta possuir senha (evita conta sem nenhum meio de acesso) |
| Login inicial | Gerado automaticamente: `user_` + 8 caracteres `[a-z0-9]`, com nova tentativa em colisão |
| Troca de login | Novo endpoint `PATCH api/v1/account/login` (vale para qualquer conta) |
| Ativação | Conta Google nasce `IsActive = true` (sem e-mail de ativação) |
| Fluxos por e-mail | Indisponíveis para contas sem `EmailHash` |
| Exclusão de conta Google-only | Reautenticação Google (novo `id_token` com o mesmo `sub`) + digitar `DELETE` |
| Biblioteca de validação | `Microsoft.IdentityModel.Protocols.OpenIdConnect` (OIDC genérico, mesma família 8.23.0 já usada) — preferida a `Google.Apis.Auth` para permitir outros provedores no futuro |
| Reuso | Validador implementado primeiro no Core local e replicado no `SmartCoreHub.Core.SDK` (§11) |

---

## 4. Modelo de Dados

### 4.1 Alterações em `UserKink`

| Campo | Antes | Depois | Observação |
| :--- | :--- | :--- | :--- |
| `EmailHash` | `string`, obrigatório | `string?`, opcional | `null` para contas Google-only |
| `PasswordHash` | `string`, obrigatório | `string?`, opcional | `null` para contas Google-only |
| Índice `IX_UserKinks_EmailHash` | único | único **filtrado** `WHERE "EmailHash" IS NOT NULL` | Mesmo padrão de `ActivationTokenHash` |
| Navegação | — | `ExternalLogins : ICollection<UserKinkExternalLogin>` | Cascade delete |

Propriedades derivadas de domínio (não persistidas): `HasPassword => !string.IsNullOrEmpty(PasswordHash)`, `HasEmail => !string.IsNullOrEmpty(EmailHash)`.

### 4.2 Nova entidade `UserKinkExternalLogin`

Tabela `kink_consent."UserKinkExternalLogins"`:

| Coluna | Tipo | Regra |
| :--- | :--- | :--- |
| `Id` | `bigint` (`LongEntityBase`) | PK |
| `UserKinkId` | `bigint` | FK → `UserKinks.Id`, `ON DELETE CASCADE` |
| `Provider` | `varchar(32)` | Valor canônico minúsculo: `google` |
| `ProviderSubject` | `varchar(255)` | Claim `sub` exatamente como emitida (string opaca, case-sensitive) |
| `LinkedAtUtc` | `timestamptz` | Momento do vínculo |
| `LastUsedAtUtc` | `timestamptz?` | Atualizado a cada login Google bem-sucedido |
| `CreatedAt` / `UpdatedAt` / `IsActive` | herdados | — |

Índices:

- `UX_UserKinkExternalLogins_Provider_ProviderSubject` — **único** (um `sub` pertence a uma única conta).
- `UX_UserKinkExternalLogins_UserKinkId_Provider` — **único** (no máximo um vínculo Google por conta).

### 4.3 Migration

`AddExternalLoginsAndOptionalCredentials`:

1. `ALTER COLUMN "EmailHash" DROP NOT NULL`; `ALTER COLUMN "PasswordHash" DROP NOT NULL`.
2. Recriar `IX_UserKinks_EmailHash` com filtro `"EmailHash" IS NOT NULL`.
3. Criar `UserKinkExternalLogins` + índices.
4. `Down`: remover tabela; restaurar `NOT NULL` (falha se existir conta Google-only — documentar que o rollback exige remover essas contas antes).

```mermaid
erDiagram
  UserKinks ||--o{ UserKinkExternalLogins : "possui"
  UserKinks ||--o{ UserKinkRefreshTokens : "sessões"
  UserKinks {
    bigint Id
    string Login
    string NormalizedLogin
    string EmailHash "nullable"
    string PasswordHash "nullable"
  }
  UserKinkExternalLogins {
    bigint Id
    bigint UserKinkId
    string Provider
    string ProviderSubject
    datetime LinkedAtUtc
    datetime LastUsedAtUtc
  }
```

---

## 5. Identidade Externa (Zero-PII)

O validador devolve **apenas**:

```csharp
public sealed record ExternalIdentityPrincipal(string Provider, string Subject);
```

| Claim do `id_token` | Uso |
| :--- | :--- |
| `iss` | Validada (`accounts.google.com` ou `https://accounts.google.com`) |
| `aud` | Validada contra `Authentication:Google:ClientIds` |
| `exp` / `iat` / `nbf` | Validadas (clock skew máx. 2 min) |
| assinatura | Validada com JWKS do documento de descoberta do Google (cache) |
| `sub` | **Única claim extraída e persistida** |
| `email`, `email_verified`, `name`, `picture`, `given_name`, `family_name`, `locale`, `hd` | **Ignoradas** — nunca lidas, mapeadas, logadas ou persistidas |

O `id_token` cru nunca é logado nem persistido; é descartado após a validação.

---

## 6. Regras de Negócio

| ID | Regra |
| :--- | :--- |
| RN-GA-01 | `POST auth/google` com `id_token` válido e `sub` já vinculado → emite sessão para a conta vinculada e atualiza `LastLoginAt` e `LastUsedAtUtc`. |
| RN-GA-02 | `sub` não vinculado → cria `UserKink` com `IsActive = true`, `AccountKind = General`, `PlanTier = Free`, `EmailHash = null`, `PasswordHash = null`, login gerado (RN-GA-03), e o vínculo externo, numa **única transação**. |
| RN-GA-03 | Login gerado: `user_` + 8 caracteres aleatórios `[a-z0-9]` (RNG criptográfico); até 5 tentativas em colisão de `NormalizedLogin`, depois erro 500 controlado (`Auth.GoogleLoginGenerationFailed`). |
| RN-GA-04 | Conta vinculada inativa (`IsActive = false` por qualquer motivo administrativo) → 403 `Auth.AccountInactive`; nenhuma conta nova é criada. |
| RN-GA-05 | `id_token` inválido, expirado, com `aud`/`iss` incorretos ou assinatura inválida → 401 `Auth.GoogleTokenInvalid` (mensagem genérica; detalhe só em log técnico sem o token). |
| RN-GA-06 | Vínculo (`POST account/external-logins/google`, autenticado): se o `sub` pertence a **outra** conta → 409 `Auth.GoogleAlreadyLinkedToAnotherAccount`; se a conta atual já tem Google vinculado → 409 `Auth.GoogleAlreadyLinked`; se o mesmo `sub` já está na própria conta → 200 idempotente. |
| RN-GA-07 | Desvínculo (`DELETE account/external-logins/google`): permitido apenas se `HasPassword`; caso contrário 422 `Auth.GoogleUnlinkRequiresPassword`. Ao desvincular, revoga todos os refresh tokens **exceto** o da sessão atual. |
| RN-GA-08 | Contas sem `EmailHash`: `password/forgot`, `password/reset`, `activate/resend` nunca as encontram (a busca é por hash de e-mail) — resposta permanece genérica (anti-enumeração), nenhum e-mail é enviado. |
| RN-GA-09 | Contas sem `PasswordHash`: `POST auth/login` com o login delas → 401 `Auth.InvalidCredentials` (mesmo tempo de resposta; BCrypt dummy). `POST account/password` → 422 `Account.PasswordNotSet`. |
| RN-GA-10 | Exclusão de conta: se `HasPassword` → exige `CurrentPassword` (comportamento atual); se não → exige `GoogleIdToken` válido cujo `sub` seja o vinculado à conta (401 `Auth.GoogleReauthMismatch` se divergir) + confirmação `DELETE`. Cascade remove `UserKinkExternalLogins`. |
| RN-GA-11 | Troca de login (`PATCH account/login`): aplica os validadores de registro (3–50, `^[a-zA-Z0-9_-]+$`, único entre ativos); 409 `Auth.LoginAlreadyInUse` em conflito. Não exige senha (a sessão autenticada basta). |
| RN-GA-12 | Nenhum log, métrica, trace ou mensagem de erro contém `id_token`, `sub`, e-mail ou nome vindos do Google. |
| RN-GA-13 | O JWT emitido para contas Google é idêntico ao de contas tradicionais (claims `nameid` + `login`), sem claim de provedor externo nem `sub` do Google. |

---

## 7. Requisitos Funcionais

| ID | Requisito |
| :--- | :--- |
| RF-GA-01 | Botão "Entrar com Google" nas páginas `/signin` e `/sign_up`. |
| RF-GA-02 | Primeiro login Google cria conta e entra direto no dashboard, exibindo aviso não bloqueante com o login gerado e atalho para alterá-lo no perfil. |
| RF-GA-03 | `/profile` exibe painel "Contas vinculadas" com estado do Google (vinculado/não vinculado) e ações vincular/desvincular. |
| RF-GA-04 | `/profile` exibe painel "Alterar login". |
| RF-GA-05 | Painel "Alterar senha" oculto para contas sem senha, com texto explicativo. |
| RF-GA-06 | Painel "Excluir conta" pede senha **ou** reautenticação Google conforme `hasPassword`. |
| RF-GA-07 | Página "Esqueci a senha" exibe nota: contas criadas com Google não possuem recuperação por e-mail. |
| RF-GA-08 | Aviso de privacidade no fluxo Google: "Não armazenamos seu e-mail. Se perder acesso à sua conta Google, não será possível recuperar esta conta." |
| RF-GA-09 | `GET auth/me` retorna `hasPassword`, `hasEmail` e `linkedProviders` (ex.: `["google"]`). |

---

## 8. Requisitos Não-Funcionais e LGPD

| ID | Requisito |
| :--- | :--- |
| RNF-GA-01 | **Minimização (LGPD art. 6º, III):** apenas `sub` é tratado; demais claims descartadas na validação. |
| RNF-GA-02 | O `sub` é dado pessoal pseudonimizado: tratado como segredo operacional (não exposto em DTO, JWT, logs ou telemetria). |
| RNF-GA-03 | Cache das chaves JWKS/descoberta (`ConfigurationManager<OpenIdConnectConfiguration>`, refresh automático, rotação de chaves suportada). |
| RNF-GA-04 | Rate limiting no `POST auth/google` reutilizando a política de autenticação existente. |
| RNF-GA-05 | Latência p95 < 500 ms (excluindo o primeiro fetch de JWKS). |
| RNF-GA-06 | CSP do nginx liberando somente `https://accounts.google.com/gsi/` (script, frame, connect, style). |
| RNF-GA-07 | Exclusão da conta remove o vínculo (direito de eliminação). |
| RNF-GA-08 | Mensagens de erro localizadas (pt-BR, en-US, es-ES) via MessageKeys/resx. |
| RNF-GA-09 | Cobertura de testes alinhada às diretrizes de [docs/Backend/COVERAGE AND TEST](../../Backend/COVERAGE%20AND%20TEST/). |

---

## 9. Contratos de API

### 9.1 Autenticação (público)

`POST api/v1/auth/google`

```json
{ "idToken": "<JWT emitido pelo Google Identity Services>" }
```

Resposta 200: mesmo `ServiceResponse<LoginResponseDto>` do `POST auth/login`, acrescido de `isNewAccount: boolean`.

| Status | Caso |
| :--- | :--- |
| 200 | Sessão emitida (conta existente ou nova) |
| 400 | `idToken` ausente/vazio |
| 401 | `Auth.GoogleTokenInvalid` |
| 403 | `Auth.AccountInactive` |
| 429 | Rate limit |
| 503 | `Auth.GoogleProviderUnavailable` (falha ao obter JWKS) |

### 9.2 Conta (autenticado)

| Método e rota | Corpo | Sucesso | Erros |
| :--- | :--- | :--- | :--- |
| `POST api/v1/account/external-logins/google` | `{ "idToken": "..." }` | 200 | 401, 409 |
| `DELETE api/v1/account/external-logins/google` | — | 200 | 404 (sem vínculo), 422 |
| `PATCH api/v1/account/login` | `{ "login": "novo_login" }` | 200 com `UserKinkDto` | 400, 409 |
| `DELETE api/v1/account` (alterado) | `{ "currentPassword"?: "...", "googleIdToken"?: "...", "confirmation": "DELETE" }` | 200 | 400, 401, 422 |

`GET api/v1/auth/me` (alterado):

```json
{
  "id": 123,
  "login": "user_k3x9a2qp",
  "hasPassword": false,
  "hasEmail": false,
  "linkedProviders": ["google"]
}
```

### 9.3 MessageKeys sugeridos

| Chave | Uso |
| :--- | :--- |
| `Auth.GoogleTokenInvalid` | Token inválido/expirado |
| `Auth.GoogleProviderUnavailable` | JWKS indisponível |
| `Auth.GoogleLoginSucceeded` | Login Google OK |
| `Auth.GoogleAccountCreated` | Conta nova criada |
| `Auth.GoogleLoginGenerationFailed` | Falha ao gerar login único |
| `Auth.GoogleAlreadyLinked` | Conta já tem Google |
| `Auth.GoogleAlreadyLinkedToAnotherAccount` | `sub` em outra conta |
| `Auth.GoogleLinked` / `Auth.GoogleUnlinked` | Sucesso vínculo/desvínculo |
| `Auth.GoogleUnlinkRequiresPassword` | Desvínculo bloqueado |
| `Auth.GoogleNotLinked` | Desvínculo sem vínculo |
| `Auth.GoogleReauthMismatch` | Reautenticação com outra conta Google |
| `Account.PasswordNotSet` | Alterar senha sem senha |
| `Account.LoginChanged` / `Auth.LoginAlreadyInUse` | Troca de login |
| `Account.DeleteRequiresCredential` | Exclusão sem senha nem token |

Recursos: `Infrastructure/Localization/Resources/AuthMessages{,.pt-BR,.es-ES}.resx` (+ `AccountMessages` se existente).

---

## 10. Frontend

### 10.1 Login e cadastro

- Componente standalone `google-sign-in-button` renderizando o botão oficial GIS (`google.accounts.id.renderButton`), carregado sob demanda por `GoogleIdentityService`.
- Callback recebe `credential` (`id_token`) → `AuthService.loginWithGoogle(idToken)` → `persistSessionState` → mesmo pós-login do `handleLogin` (autosave sync + navegação).
- `isNewAccount = true` → snackbar com o login gerado e link para `/profile`.

### 10.2 Perfil

- `linked-accounts-panel` (vincular via GIS / desvincular com confirmação).
- `change-login-panel`.
- `change-password-panel` condicionado a `hasPassword`.
- `delete-account-panel` com modo senha ou modo reautenticação Google.

### 10.3 Configuração

- `environment*.ts`: `googleClientId: string` (vazio ⇒ botão oculto, feature desligada).
- `nginx.conf`: CSP com `https://accounts.google.com/gsi/client` (script), `https://accounts.google.com/gsi/` (frame/connect), `https://accounts.google.com/gsi/style` (style).

### 10.4 i18n

Novas chaves em `src/assets/i18n/pages/auth/*.json` e `pages/profile/*.json` (pt-BR, en-US, es-ES); `npm run check:i18n` obrigatório.

---

## 11. Estratégia de Reuso (Core local → SmartCoreHub.Core.SDK)

> "Se pode ser reutilizado por outro produto, deve nascer no SmartCoreHub.Core.SDK." — nesta feature o validador **nasce no Core local** para destravar o produto e é **replicado** no SDK na sequência, seguindo a regra de Zero Duplicação do [PROJECT_GUIDELINES.md](../../PROJECT_GUIDELINES.md).

| Componente | Core local (passo 1) | SDK (passo 2) | Fica no app |
| :--- | :--- | :--- | :--- |
| `IExternalIdentityTokenValidator` | ✅ | ✅ `Domain/Security/ExternalIdentity` | — |
| `ExternalIdentityPrincipal` | ✅ | ✅ | — |
| `GoogleIdTokenValidator` | ✅ | ✅ `Infrastructure/Security/ExternalIdentity` | — |
| `GoogleIdentitySettings` (`Authentication:Google`) | ✅ | ✅ | — |
| DI `AddKcmGoogleIdentity` → `AddSmartCoreHubGoogleIdentity` | ✅ | ✅ | — |
| `UserKinkExternalLogin`, vínculo, criação de conta | — | — (SDK não tem entidade de usuário) | ✅ |

Passo 3: publicar o SDK, atualizar `SmartCoreHub.Core.SDK` em `backend/Directory.Packages.props`, trocar o registro de DI e **remover** a cópia local.

---

## 12. Critérios de Aceite

| ID | Critério |
| :--- | :--- |
| CA-01 | Primeiro login Google cria conta ativa, sem `EmailHash`/`PasswordHash`, com login `user_xxxxxxxx`, e entra no dashboard. |
| CA-02 | Segundo login com a mesma conta Google entra na mesma conta (sem duplicar). |
| CA-03 | Banco contém apenas `Provider` + `ProviderSubject` do Google; nenhuma coluna/tabela/log contém e-mail ou nome do Google. |
| CA-04 | Token com `aud` de outro client, expirado ou adulterado → 401. |
| CA-05 | Usuário com login/senha vincula Google no perfil e passa a entrar por ambos. |
| CA-06 | Vincular `sub` já pertencente a outra conta → 409; nenhuma alteração. |
| CA-07 | Conta Google-only não consegue desvincular (422); conta com senha desvincula e o login Google seguinte cria conta **nova**. |
| CA-08 | Forgot/reset/resend não enviam e-mail nem revelam a existência de contas Google-only. |
| CA-09 | Conta Google-only exclui a conta via reautenticação Google; reautenticação com outra conta Google → 401. |
| CA-10 | Troca de login funciona e respeita unicidade. |
| CA-11 | CSP permite o botão Google e nenhum outro domínio novo. |
| CA-12 | Validador replicado no SDK com testes e catálogo de API; KCM consome o SDK e a cópia local é removida. |

---

## 13. Fora de Escopo

- Outros provedores (Microsoft, Apple, GitHub) — o desenho OIDC genérico os habilita futuramente.
- Armazenar e-mail, nome ou foto do Google (inclusive hash).
- Vínculo automático por e-mail entre contas existentes e Google.
- Definir senha para conta Google-only (sem e-mail não há recuperação; reavaliar depois).
- MFA, alertas de novo dispositivo.
- Login Google em apps nativos (One Tap Android/iOS).
- Fluxo OAuth authorization code com backend (usaremos ID token via GIS).

---

## 14. Ondas sugeridas (índice)

| Onda | Escopo | Plano |
| :--- | :--- | :--- |
| GA-B0 | Contratos, settings, MessageKeys/resx | [Backend](./PLANO_IMPLEMENTACAO_BACKEND.md) |
| GA-B1 | Migration (colunas opcionais, índice filtrado, `UserKinkExternalLogins`) | Backend |
| GA-B2 | Validador local `ExternalIdentity` + DI | Backend |
| GA-B3 | Serviços/CQRS: login Google, vínculo, desvínculo, troca de login, exclusão por reauth; ajustes de recuperação/senha | Backend |
| GA-B4 | Testes unitários e de integração | Backend |
| GA-B5 | Replicação no SmartCoreHub.Core.SDK e migração do KCM para o SDK | Backend |
| GA-F0 | Environment, models, i18n | [Frontend](./PLANO_IMPLEMENTACAO_FRONTEND.md) |
| GA-F1 | `GoogleIdentityService`, `AuthService.loginWithGoogle`, interceptor | Frontend |
| GA-F2 | Botão em signin/sign-up; nota em forgot-password | Frontend |
| GA-F3 | Perfil: contas vinculadas, alterar login, senha/exclusão adaptados | Frontend |
| GA-F4 | CSP nginx | Frontend |
| GA-F5 | QA: specs, `check:i18n`, `tsc`, `build:prod` | Frontend |
| INT | Smoke E2E CA-01..CA-12 | [Checklist](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) |

---

## Referências rápidas

- Google Identity Services — [Verify the Google ID token on your server side](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token)
- Documento de descoberta OIDC: `https://accounts.google.com/.well-known/openid-configuration`
- Claim `sub`: "An identifier for the user, unique among all Google accounts and never reused."
