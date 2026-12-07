# Levantamento Funcional e Técnico — Autenticação Externa (Google) sem Armazenamento de E-mail

**Projeto:** KinkConsentManager — Plataforma de Checklists de Limites, Consentimento e Práticas Consensuais  
**Documento:** Login social "Entrar com Google" (OIDC) persistindo **apenas** o identificador imutável `sub` — sem e-mail, nome ou foto — sobre uma arquitetura de **identidade externa genérica** (adapter + factory) extensível a outros provedores (Microsoft, Apple…)  
**Versão:** 1.2  
**Data:** 7 de Dezembro de 2026  
**Status:** [/] Implementado e revisado (pendente Google Cloud, smoke INT e troca para o SDK publicado)  
**Planos:** [Backend](./PLANO_IMPLEMENTACAO_BACKEND.md) · [Frontend](./PLANO_IMPLEMENTACAO_FRONTEND.md) · [CHECKLIST_IMPLEMENTACAO_PROGRESSO.md](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) · [GUIA_CONFIGURACAO_GOOGLE_OIDC.md](./GUIA_CONFIGURACAO_GOOGLE_OIDC.md)  
**Dependências:**  
- [Ativação de Conta e Recuperação de Senha](../Feito/AtivacaoContaERecuperacaoSenha/LEVANTAMENTO_FUNCIONAL_TECNICO.md) (fluxos por e-mail que **não** se aplicam a contas sem e-mail)  
- [Alterar Senha e Exclusão de Conta](../Feito/ALTERAR_SENHA_E_EXCLUSAO_CONTA/) (exclusão passa a aceitar reautenticação externa)  
- Migration `20261127220440_ReplaceEmailWithEmailHashLgpd` (e-mail já persistido apenas como hash SHA-256)  
- Building block reutilizável no SmartCoreHub.Core.SDK: [`AUTENTICACAO EXTERNA GOOGLE - CORE.SDK`](file:///C:/git/SmartCoreHub/Documentation/Features/Pendding/AUTENTICACAO%20EXTERNA%20GOOGLE%20-%20CORE.SDK/01-LEVANTAMENTO-FUNCIONAL-E-TECNICO.md)

---

## Sumário

1. [Visão Geral e Motivação](#1-visão-geral-e-motivação)
2. [Estado Atual](#2-estado-atual)
3. [Decisões de Produto e Arquitetura](#3-decisões-de-produto-e-arquitetura)
4. [Modelo de Dados](#4-modelo-de-dados)
5. [Identidade Externa (Zero-PII)](#5-identidade-externa-zero-pii)
6. [Arquitetura Extensível de Provedores](#6-arquitetura-extensível-de-provedores)
7. [Regras de Negócio](#7-regras-de-negócio)
8. [Requisitos Funcionais](#8-requisitos-funcionais)
9. [Requisitos Não-Funcionais e LGPD](#9-requisitos-não-funcionais-e-lgpd)
10. [Contratos de API](#10-contratos-de-api)
11. [Frontend](#11-frontend)
12. [Estratégia de Reuso (Core local → SmartCoreHub.Core.SDK)](#12-estratégia-de-reuso-core-local--smartcorehubcoresdk)
13. [Critérios de Aceite](#13-critérios-de-aceite)
14. [Fora de Escopo](#14-fora-de-escopo)
15. [Ondas sugeridas (índice)](#15-ondas-sugeridas-índice)
16. [Histórico de revisões](#16-histórico-de-revisões)

---

## 1. Visão Geral e Motivação

Hoje o cadastro exige **login + e-mail + senha**. O e-mail já é armazenado apenas como hash SHA-256 (`UserKink.EmailHash`), mas ainda é **solicitado** ao usuário e trafega em memória para envio de ativação e recuperação.

A nova capacidade oferece **"Entrar com Google"** com uma garantia mais forte de privacidade:

| Objetivo | Como |
| :--- | :--- |
| Não pedir e-mail | O fluxo Google não tem campo de e-mail; o usuário apenas autoriza no Google |
| Não gravar e-mail (nem hash) | O backend **não lê** as claims `email`, `email_verified`, `name`, `picture`, `given_name`, `family_name`, `locale`, `hd` |
| Identidade estável | Persistir somente (`Provider = ExternalIdentityProvider.Google`, `ProviderSubject = sub`). No Google, `sub` é **imutável, único e nunca reutilizado** |
| Fricção mínima | Conta criada já ativa, com login gerado automaticamente (alterável depois) |
| Extensibilidade | Provedor modelado como **enum** + adapters por provedor criados via **factory**; adicionar Microsoft/Apple não altera o fluxo de conta |

> **Transparência:** o Google Identity Services inclui `email`/`name`/`picture` dentro do `id_token` por padrão (escopos básicos). Não é possível impedir o Google de enviá-los; a garantia é que o KCM **descarta** essas claims na validação — elas nunca saem do adapter.

**Consequência aceita pelo produto:** sem e-mail armazenado, **não há** recuperação de senha, ativação ou qualquer envio de e-mail para contas sem e-mail. A recuperação de acesso depende exclusivamente do acesso do usuário à própria conta Google.

```mermaid
flowchart TD
  signin["/signin ou /sign_up"]
  gis["Google Identity Services"]
  api["POST api/v1/auth/external/google"]
  service["IExternalIdentityService"]
  factory["IExternalIdentityProviderFactory"]
  adapter["GoogleIdTokenAdapter"]
  lookup{"ExternalLogin existe?"}
  existing["Sessão da conta vinculada"]
  create["Cria UserKink ativo + login name_<yyyyMMddHHmm><6-dígitos>"]
  session["JWT + refresh token do KCM"]

  signin --> gis
  gis -->|"id_token"| api
  api --> service
  service --> factory
  factory -->|"Google"| adapter
  adapter -->|"Provider + Subject apenas"| lookup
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
| Configuração EF | `EmailHash.IsRequired()`, `PasswordHash.IsRequired()`; índices únicos `IX_UserKinks_EmailHash`, `IX_UserKinks_NormalizedLogin`, `IX_UserKinks_Login`; índice único filtrado em `ActivationTokenHash`; enums persistidos como `short` (`HasConversion<short>()`, ex.: `AccountKind`) | `Infrastructure/Data/Configurations/UserKinkConfiguration.cs` |
| Serialização | Enums trafegam como **string** na API (`JsonStringEnumConverter`) | `Service/API/DI/WebApplicationBuilderServicesConfigure.cs` |
| Login | `POST api/v1/auth/login` com `LoginOrEmail` + `Password` (BCrypt via SDK) | `API/Controllers/V1/AuthController.cs`, `Service/Services/AuthenticationService.cs` |
| Sessão | JWT HS512 (sem claim de e-mail) + refresh token rotativo armazenado como hash; resposta `LoginResponseDto(AccessToken, RefreshToken, ExpiresAtUtc, RefreshTokenExpiresAtUtc, User, TokenType)` | `Service/Security/JwtTokenService.cs`, `Domain/DTOs/Authentication/LoginResponseDto.cs` |
| Recuperação | Ativação, reenvio, forgot/reset dependem do e-mail informado na requisição | `AuthenticationService.AccountRecovery.cs` |
| Conta | Alterar senha e excluir conta exigem `CurrentPassword` (`DeleteAccountRequestDto(CurrentPassword, Confirmation)`) | `Service/Services/AccountService.cs`, `Domain/DTOs/Account/DeleteAccountRequestDto.cs` |
| Mensagens | `AuthMessages*.resx` e `AccountMessages*.resx` (neutro/en, pt-BR, es-ES) | `Infrastructure/Localization/Resources/` |
| Rate limiting | **Inexistente** na API (nenhum `AddRateLimiter`) | — |
| Login externo | **Inexistente** (nenhum pacote OIDC/Google no `Directory.Packages.props`) | — |
| SDK | `SmartCoreHub.Core.SDK` **não** possui building block de identidade externa | — |
| Frontend | `AuthService` com `buildAuthUrl` tipado; `PUBLIC_AUTH_ENDPOINT_REGEX` no interceptor; `AuthUser { id, login, isActive, createdAt, lastLoginAt }` | `frontend/src/app/core/...` |
| Cabeçalhos nginx | CSP bloqueia `accounts.google.com`; `Cross-Origin-Opener-Policy "same-origin"` (**quebra o popup do Google**) em todas as `location` | `frontend/nginx.conf` |

---

## 3. Decisões de Produto e Arquitetura

| Decisão | Escolha fechada |
| :--- | :--- |
| Provedor inicial | Google via OpenID Connect (GIS no frontend; validação do `id_token` no backend) |
| Modelagem do provedor | **Enum** `ExternalIdentityProvider : short` (`Google = 1`; `Microsoft = 2` e `Apple = 3` reservados). Persistido como `smallint`, exposto como string na API |
| Dado persistido do provedor | **Somente** o identificador imutável (`sub` no Google) em `UserKinkExternalLogins.ProviderSubject` |
| E-mail | **Nunca** solicitado, lido, persistido, hasheado ou logado no fluxo externo |
| Arquitetura | `IExternalIdentityService` (facade) → `IExternalIdentityProviderFactory` (factory) → `IExternalIdentityProviderAdapter` (adapter por provedor), com `OidcIdTokenAdapterBase` (template method) e cache de metadata por provedor (§6) |
| Rotas | Genéricas por provedor: `auth/external/{provider}` e `account/external-logins/{provider}`; nesta entrega apenas `google` habilitado |
| Relação com contas existentes | Login externo sempre resolve para a conta dona daquele (`Provider`, `Subject`); se não houver, **cria nova conta**. Sem vínculo automático por e-mail (impossível por design) |
| Vínculo manual | Usuário autenticado pode **vincular** e **desvincular** provedores no `/profile` |
| Desvínculo | Permitido apenas se a conta continuar com outro meio de acesso (senha ou outro provedor vinculado) |
| Login inicial | Gerado automaticamente: `user_` + 8 caracteres `[a-z0-9]`, com nova tentativa em colisão |
| Troca de login | Novo endpoint `PATCH api/v1/account/login` (vale para qualquer conta) |
| Ativação | Conta externa nasce `IsActive = true` (sem e-mail de ativação) |
| Fluxos por e-mail | Indisponíveis para contas sem `EmailHash` |
| Exclusão de conta sem senha | Reautenticação no provedor vinculado (novo `id_token` emitido há no máximo 5 min, mesmo `Subject`) + digitar `DELETE` |
| Biblioteca de validação | `Microsoft.IdentityModel.Protocols.OpenIdConnect` + `Microsoft.IdentityModel.JsonWebTokens` (8.23.0, mesma família já usada) — OIDC genérico, preferido a `Google.Apis.Auth` |
| Rate limiting | Novo: `Microsoft.AspNetCore.RateLimiting` (nativo do ASP.NET Core), política `external-auth` por IP |
| Reuso | Módulo implementado primeiro no Core local e replicado no `SmartCoreHub.Core.SDK` (§12) |

---

## 4. Modelo de Dados

### 4.1 Enum `ExternalIdentityProvider`

```csharp
/// <summary>Provedores de identidade externa suportados. Valores persistidos: nunca renumerar.</summary>
public enum ExternalIdentityProvider : short
{
    /// <summary>Valor inválido/não informado (nunca persistido).</summary>
    None = 0,
    /// <summary>Google (OIDC, issuer accounts.google.com).</summary>
    Google = 1,
    /// <summary>Microsoft Entra ID / contas Microsoft (reservado).</summary>
    Microsoft = 2,
    /// <summary>Sign in with Apple (reservado).</summary>
    Apple = 3
}
```

Regras: valores explícitos e **imutáveis** (persistidos); `None` nunca é aceito (validador + guarda de domínio); ao migrar para o SDK (§12) os valores numéricos devem ser idênticos.

### 4.2 Alterações em `UserKink`

| Campo | Antes | Depois | Observação |
| :--- | :--- | :--- | :--- |
| `EmailHash` | `string`, obrigatório | `string?`, opcional | `null` para contas sem e-mail |
| `PasswordHash` | `string`, obrigatório | `string?`, opcional | `null` para contas sem senha |
| Índice `IX_UserKinks_EmailHash` | único | único **filtrado** `WHERE "EmailHash" IS NOT NULL` | Mesmo padrão de `ActivationTokenHash` |
| Navegação | — | `ExternalLogins : ICollection<UserKinkExternalLogin>` | Cascade delete |

Propriedades derivadas (não persistidas): `HasPassword`, `HasEmail`, `HasAnySignInMethod => HasPassword || ExternalLogins.Any()`.

### 4.3 Nova entidade `UserKinkExternalLogin`

Tabela `kink_consent."UserKinkExternalLogins"`:

| Coluna | Tipo | Regra |
| :--- | :--- | :--- |
| `Id` | `bigint` (`LongEntityBase`) | PK |
| `UserKinkId` | `bigint` | FK → `UserKinks.Id`, `ON DELETE CASCADE` |
| `Provider` | `smallint` | Enum `ExternalIdentityProvider` via `HasConversion<short>()`; `CHECK ("Provider" > 0)` |
| `ProviderSubject` | `varchar(255)` | Identificador imutável exatamente como emitido (string opaca, **case-sensitive**) |
| `LinkedAtUtc` | `timestamptz` | Momento do vínculo |
| `LastUsedAtUtc` | `timestamptz?` | Atualizado a cada login externo bem-sucedido |
| `CreatedAt` / `UpdatedAt` / `IsActive` | herdados | — |

Índices:

- `UX_UserKinkExternalLogins_Provider_ProviderSubject` — **único** (uma identidade externa pertence a uma única conta).
- `UX_UserKinkExternalLogins_UserKinkId_Provider` — **único** (no máximo um vínculo por provedor por conta).

### 4.4 Migration

`AddExternalLoginsAndOptionalCredentials`:

1. `ALTER COLUMN "EmailHash" DROP NOT NULL`; `ALTER COLUMN "PasswordHash" DROP NOT NULL`.
2. Recriar `IX_UserKinks_EmailHash` com filtro `"EmailHash" IS NOT NULL`.
3. Criar `UserKinkExternalLogins` + índices + check constraint.
4. `Down`: remover tabela; restaurar `NOT NULL` (falha se existir conta sem e-mail/senha — rollback exige remover/exportar essas contas antes).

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
    smallint Provider "enum ExternalIdentityProvider"
    string ProviderSubject
    datetime LinkedAtUtc
    datetime LastUsedAtUtc
  }
```

---

## 5. Identidade Externa (Zero-PII)

Todo adapter devolve **apenas**:

```csharp
public sealed record ExternalIdentityPrincipal(
    ExternalIdentityProvider Provider,
    string Subject,
    DateTimeOffset IssuedAtUtc);
```

`IssuedAtUtc` (claim `iat`) é usado somente para verificar a recência na reautenticação (RN-EX-10) e nunca é persistido.

| Claim do `id_token` (Google) | Uso |
| :--- | :--- |
| `iss` | Validada (`accounts.google.com` ou `https://accounts.google.com`) |
| `aud` | Validada contra `ClientIds` configurados |
| `exp` / `iat` / `nbf` | Validadas (clock skew máx. 2 min) |
| assinatura | Validada com JWKS do documento de descoberta (cache por provedor) |
| `sub` | **Única claim de identidade extraída e persistida** |
| `email`, `email_verified`, `name`, `picture`, `given_name`, `family_name`, `locale`, `hd` | **Ignoradas** — nunca lidas, mapeadas, logadas ou persistidas |

O `id_token` cru nunca é logado nem persistido; é descartado após a validação.

---

## 6. Arquitetura Extensível de Provedores

Padrões aplicados:

| Padrão | Papel |
| :--- | :--- |
| **Adapter** | `IExternalIdentityProviderAdapter` adapta as particularidades de cada provedor (issuer, metadata, claim de identidade) para o contrato uniforme `ExternalIdentityPrincipal` |
| **Template Method** | `OidcIdTokenAdapterBase` implementa o pipeline OIDC comum; provedores sobrescrevem apenas ganchos (`ValidateIssuer`, `ExtractSubject`, `ValidateProviderClaims`) |
| **Factory** | `IExternalIdentityProviderFactory` resolve o adapter pelo enum, respeitando `Enabled` de cada provedor |
| **Facade** | `IExternalIdentityService.ValidateAsync(provider, idToken)` — único ponto usado pelos serviços de conta |
| **Builder (DI)** | `AddKcmExternalIdentity(configuration).AddGoogle()` → futuramente `.AddMicrosoft()` |
| **Strategy de cache** | `IOidcConfigurationManagerProvider` mantém um `ConfigurationManager<OpenIdConnectConfiguration>` por provedor |

```mermaid
classDiagram
  class IExternalIdentityService {
    +ValidateAsync(provider, idToken, ct) ExternalIdentityValidationResult
  }
  class IExternalIdentityProviderFactory {
    +TryCreate(provider, out adapter) bool
    +EnabledProviders IReadOnlyCollection
  }
  class IExternalIdentityProviderAdapter {
    +Provider ExternalIdentityProvider
    +ValidateIdTokenAsync(idToken, ct) ExternalIdentityValidationResult
  }
  class OidcIdTokenAdapterBase {
    #ValidateIssuer(issuer) bool
    #ExtractSubject(claims) string
    #ValidateProviderClaims(claims) bool
  }
  class GoogleIdTokenAdapter
  class MicrosoftIdTokenAdapter
  class IOidcConfigurationManagerProvider {
    +Get(provider) IConfigurationManager
  }
  IExternalIdentityService --> IExternalIdentityProviderFactory
  IExternalIdentityProviderFactory --> IExternalIdentityProviderAdapter
  IExternalIdentityProviderAdapter <|.. OidcIdTokenAdapterBase
  OidcIdTokenAdapterBase <|-- GoogleIdTokenAdapter
  OidcIdTokenAdapterBase <|-- MicrosoftIdTokenAdapter
  OidcIdTokenAdapterBase --> IOidcConfigurationManagerProvider
```

> `MicrosoftIdTokenAdapter` aparece apenas para ilustrar a extensão; **não** faz parte desta entrega.

Configuração unificada (seção `Authentication:ExternalIdentity`):

```json
"Authentication": {
  "ExternalIdentity": {
    "Providers": {
      "Google": {
        "Enabled": false,
        "ClientIds": [],
        "MetadataAddress": "https://accounts.google.com/.well-known/openid-configuration",
        "ValidIssuers": [ "accounts.google.com", "https://accounts.google.com" ]
      }
    }
  }
}
```

Adicionar um provedor futuro = (1) valor no enum (já reservado), (2) adapter derivado de `OidcIdTokenAdapterBase`, (3) `.AddMicrosoft()` no builder, (4) bloco de configuração. **Nenhuma** alteração em entidades, migrations, serviços de conta ou rotas.

---

## 7. Regras de Negócio

| ID | Regra |
| :--- | :--- |
| RN-EX-01 | `POST auth/external/{provider}` com token válido e identidade já vinculada → emite sessão para a conta vinculada e atualiza `LastLoginAt` e `LastUsedAtUtc`. |
| RN-EX-02 | Identidade não vinculada → cria `UserKink` com `IsActive = true`, `AccountKind = General`, `PlanTier = Free`, `EmailHash = null`, `PasswordHash = null`, login gerado (RN-EX-03) e o vínculo externo, numa **única transação**. |
| RN-EX-03 | Login gerado: `user_` + 8 caracteres aleatórios `[a-z0-9]` (`RandomNumberGenerator`); até 5 tentativas em colisão de `NormalizedLogin`; depois 500 controlado `Auth.ExternalLoginGenerationFailed`. |
| RN-EX-04 | Conta vinculada inativa → 403 `Auth.AccountInactive`; nenhuma conta nova é criada. |
| RN-EX-05 | `{provider}` desconhecido, `None` ou desabilitado → 404 `Auth.ExternalProviderNotSupported` (não revela configuração). |
| RN-EX-06 | Token inválido, expirado, com `aud`/`iss` incorretos ou assinatura inválida → 401 `Auth.ExternalTokenInvalid` (mensagem genérica; detalhe técnico só em log, sem o token). Metadata/JWKS indisponível → 503 `Auth.ExternalProviderUnavailable`. |
| RN-EX-07 | Vínculo (`POST account/external-logins/{provider}`): identidade de **outra** conta → 409 `Auth.ExternalAlreadyLinkedToAnotherAccount`; conta já vinculada a outra identidade do mesmo provedor → 409 `Auth.ExternalProviderAlreadyLinked`; mesma identidade já na própria conta → 200 idempotente. |
| RN-EX-08 | Desvínculo (`DELETE account/external-logins/{provider}`): sem vínculo → 404 `Auth.ExternalNotLinked`; se após remover a conta ficar sem meio de acesso (`!HasPassword` e nenhum outro vínculo) → 422 `Auth.ExternalUnlinkWouldLockAccount`. Ao desvincular, revoga todos os refresh tokens **exceto** o da sessão atual. |
| RN-EX-09 | Contas sem `EmailHash`: `password/forgot`, `password/reset`, `activate/resend` nunca as encontram — resposta permanece genérica (anti-enumeração) e nenhum e-mail é enviado. Contas sem `PasswordHash`: `POST auth/login` → 401 `Auth.InvalidCredentials` com verificação BCrypt dummy (tempo constante); `POST account/password` → 422 `Account.PasswordNotSet`. |
| RN-EX-10 | Exclusão de conta: `HasPassword` → exige `CurrentPassword` (atual); senão exige `ExternalProvider` + `ExternalIdToken` cujo `Subject` seja o vinculado e cujo `iat` tenha no máximo **5 minutos** (401 `Auth.ExternalReauthMismatch` / `Auth.ExternalReauthExpired`) + confirmação `DELETE`. Cascade remove os vínculos. |
| RN-EX-11 | Troca de login (`PATCH account/login`): validadores de registro (3–50, `^[a-zA-Z0-9_-]+$`, único entre ativos); 409 `Auth.LoginAlreadyInUse`. Sessão autenticada basta. |
| RN-EX-12 | Nenhum log, métrica, trace ou mensagem de erro contém `id_token`, `Subject`, e-mail ou nome vindos do provedor. |
| RN-EX-13 | O JWT emitido para contas externas é idêntico ao de contas tradicionais (claims `nameid` + `login`), sem claim de provedor nem `Subject`. |
| RN-EX-14 | `POST auth/external/{provider}` e `POST account/external-logins/{provider}` sujeitos à política de rate limiting `external-auth` (429). |

---

## 8. Requisitos Funcionais

| ID | Requisito |
| :--- | :--- |
| RF-EX-01 | Botão "Entrar com Google" nas páginas `/signin` e `/sign_up` (renderizado somente se o provedor estiver configurado no frontend). |
| RF-EX-02 | Primeiro login externo cria conta e entra direto no dashboard, exibindo aviso não bloqueante com o login gerado e atalho para alterá-lo no perfil. |
| RF-EX-03 | `/profile` exibe painel "Contas vinculadas" listando provedores suportados com estado (vinculado/não vinculado) e ações vincular/desvincular. |
| RF-EX-04 | `/profile` exibe painel "Alterar login". |
| RF-EX-05 | Painel "Alterar senha" oculto para contas sem senha, com texto explicativo. |
| RF-EX-06 | Painel "Excluir conta" pede senha **ou** reautenticação no provedor vinculado conforme `hasPassword`. |
| RF-EX-07 | Página "Esqueci a senha" exibe nota: contas criadas com Google não possuem recuperação por e-mail. |
| RF-EX-08 | Aviso de privacidade junto ao botão: "Não armazenamos seu e-mail. Se perder acesso à sua conta Google, não será possível recuperar esta conta." |
| RF-EX-09 | `GET auth/me` retorna `hasPassword`, `hasEmail` e `linkedProviders` (ex.: `["Google"]`). |

---

## 9. Requisitos Não-Funcionais e LGPD

| ID | Requisito |
| :--- | :--- |
| RNF-EX-01 | **Minimização (LGPD art. 6º, III):** apenas o identificador imutável é tratado; demais claims descartadas dentro do adapter. |
| RNF-EX-02 | O `Subject` é dado pessoal pseudonimizado: não exposto em DTO, JWT, logs ou telemetria. |
| RNF-EX-03 | Cache de metadata/JWKS por provedor (`ConfigurationManager`, refresh automático, rotação de chaves com retry único). |
| RNF-EX-04 | Rate limiting `external-auth`: janela fixa de 1 min, 10 requisições por IP (configurável em `RateLimiting:ExternalAuth`). |
| RNF-EX-05 | Latência p95 < 500 ms (excluindo o primeiro fetch de JWKS). |
| RNF-EX-06 | nginx: CSP liberando somente `https://accounts.google.com/gsi/` e COOP `same-origin-allow-popups`. |
| RNF-EX-07 | Exclusão da conta remove os vínculos (direito de eliminação). |
| RNF-EX-08 | Mensagens localizadas (en, pt-BR, es-ES) via MessageKeys/resx; mensagens genéricas recebem o nome do provedor por parâmetro (`{0}`). |
| RNF-EX-09 | Cobertura de testes alinhada às diretrizes de [docs/Backend/COVERAGE AND TEST](../../Backend/COVERAGE%20AND%20TEST/). |
| RNF-EX-10 | Extensibilidade: novo provedor sem alteração em entidades, migrations, serviços de conta ou rotas (§6). |

---

## 10. Contratos de API

### 10.1 Autenticação (público)

`POST api/v1/auth/external/{provider}` — `{provider}` = nome do enum, case-insensitive (`google`).

```json
{ "idToken": "<JWT emitido pelo provedor>" }
```

Resposta 200: `ServiceResponse<ExternalLoginResponseDto>` = campos de `LoginResponseDto` + `isNewAccount: boolean`.

| Status | Caso |
| :--- | :--- |
| 200 | Sessão emitida (conta existente ou nova) |
| 400 | `idToken` ausente/vazio/maior que o limite |
| 401 | `Auth.ExternalTokenInvalid` |
| 403 | `Auth.AccountInactive` |
| 404 | `Auth.ExternalProviderNotSupported` |
| 429 | Rate limit |
| 503 | `Auth.ExternalProviderUnavailable` |

### 10.2 Conta (autenticado)

| Método e rota | Corpo | Sucesso | Erros |
| :--- | :--- | :--- | :--- |
| `POST api/v1/account/external-logins/{provider}` | `{ "idToken": "..." }` | 200 com `UserKinkDto` | 401, 404, 409, 429 |
| `DELETE api/v1/account/external-logins/{provider}` | — | 200 com `UserKinkDto` | 404, 422 |
| `PATCH api/v1/account/login` | `{ "login": "novo_login" }` | 200 com `UserKinkDto` | 400, 409 |
| `DELETE api/v1/account` (alterado) | `{ "currentPassword"?: "...", "externalProvider"?: "Google", "externalIdToken"?: "...", "confirmation": "DELETE" }` | 200 | 400, 401, 422 |

`DeleteAccountRequestDto` passa a `(string? CurrentPassword, ExternalIdentityProvider? ExternalProvider, string? ExternalIdToken, string Confirmation)`; o validador exige **exatamente um** dos modos (senha **ou** provedor + token).

`GET api/v1/auth/me` / `UserKinkDto` (alterado):

```json
{
  "id": 123,
  "login": "user_k3x9a2qp",
  "isActive": true,
  "createdAt": "2026-12-06T21:00:00Z",
  "lastLoginAt": "2026-12-06T21:00:00Z",
  "hasPassword": false,
  "hasEmail": false,
  "linkedProviders": ["Google"]
}
```

### 10.3 MessageKeys sugeridos

| Chave | Recurso | Uso |
| :--- | :--- | :--- |
| `Auth.ExternalTokenInvalid` | AuthMessages | Token inválido/expirado |
| `Auth.ExternalProviderUnavailable` | AuthMessages | JWKS/metadata indisponível |
| `Auth.ExternalProviderNotSupported` | AuthMessages | Provedor desconhecido/desabilitado |
| `Auth.ExternalLoginSucceeded` / `Auth.ExternalAccountCreated` | AuthMessages | Sucesso |
| `Auth.ExternalLoginGenerationFailed` | AuthMessages | Falha ao gerar login único |
| `Auth.ExternalProviderAlreadyLinked` | AccountMessages | Conta já vinculada ao provedor |
| `Auth.ExternalAlreadyLinkedToAnotherAccount` | AccountMessages | Identidade em outra conta |
| `Auth.ExternalLinked` / `Auth.ExternalUnlinked` | AccountMessages | Sucesso vínculo/desvínculo (`{0}` = provedor) |
| `Auth.ExternalNotLinked` | AccountMessages | Desvínculo sem vínculo |
| `Auth.ExternalUnlinkWouldLockAccount` | AccountMessages | Desvínculo bloqueado |
| `Auth.ExternalReauthMismatch` / `Auth.ExternalReauthExpired` | AccountMessages | Reautenticação inválida |
| `Account.PasswordNotSet` | AccountMessages | Alterar senha sem senha |
| `Account.LoginChanged` / `Auth.LoginAlreadyInUse` | AccountMessages | Troca de login |
| `Account.DeleteRequiresCredential` | AccountMessages | Exclusão sem credencial válida |

Recursos: `Infrastructure/Localization/Resources/AuthMessages{,.pt-BR,.es-ES}.resx` e `AccountMessages{,.pt-BR,.es-ES}.resx`.

---

## 11. Frontend

### 11.1 Login e cadastro

- Abstração `ExternalIdentityClient` (um por provedor) registrada via `InjectionToken` multi; nesta entrega apenas `GoogleIdentityClient` (GIS).
- Componente standalone `external-sign-in-button` que recebe o provedor e delega ao client correspondente.
- Modo padrão **Mesma aba (`ux_mode: 'redirect'`)**: GIS envia POST `credential` para `POST /api/v1/auth/external/{provider}/callback` → backend redireciona para `{FrontendPublicBaseUrl}/signin#ext_code=...` → frontend troca o código de uso único via `POST /api/v1/auth/external/exchange` (`ExchangeExternalRedirectCode`) → `persistSessionState` → mesmo pós-login do `handleLogin`. Um menu dropdown ao lado do botão permite alternar para **Janela popup (`ux_mode: 'popup'`)**, onde o callback GIS entrega o `id_token` diretamente para `AuthService.loginWithExternalProvider`.
- `isNewAccount = true` → snackbar com o login gerado e link para `/profile`.

### 11.2 Perfil

- `linked-accounts-panel` (lista provedores habilitados; vincular/desvincular).
- `change-login-panel`.
- `change-password-panel` condicionado a `hasPassword`.
- `delete-account-panel` com modo senha ou modo reautenticação.

### 11.3 Configuração

- `environment*.ts`: `externalIdentity: { google: { clientId: string } }` (vazio ⇒ provedor oculto).
- `nginx.conf`: CSP com `https://accounts.google.com/gsi/client` (script), `https://accounts.google.com/gsi/` (frame/connect), `https://accounts.google.com/gsi/style` (style) e COOP `same-origin-allow-popups`.

### 11.4 i18n

Novas chaves em `src/assets/i18n/pages/auth/*.json` e `pages/profile/*.json` (pt-BR, en-US, es-ES); `npm run check:i18n` obrigatório.

Passo a passo de configuração no Google Cloud: [GUIA_CONFIGURACAO_GOOGLE_OIDC.md](./GUIA_CONFIGURACAO_GOOGLE_OIDC.md).

---

## 12. Estratégia de Reuso (Core local → SmartCoreHub.Core.SDK)

> "Se pode ser reutilizado por outro produto, deve nascer no SmartCoreHub.Core.SDK." — nesta feature o módulo **nasce no Core local** para destravar o produto e é **replicado** no SDK na sequência, seguindo a regra de Zero Duplicação do [PROJECT_GUIDELINES.md](../../PROJECT_GUIDELINES.md).

| Componente | Core local (passo 1) | SDK (passo 2) | Fica no app |
| :--- | :--- | :--- | :--- |
| `ExternalIdentityProvider` (enum, mesmos valores) | ✅ | ✅ `Domain/Security/ExternalIdentity` | — |
| `ExternalIdentityPrincipal`, `ExternalIdentityValidationResult`, `ExternalIdentityFailureReason` | ✅ | ✅ | — |
| `IExternalIdentityProviderAdapter`, `IExternalIdentityProviderFactory`, `IExternalIdentityService`, `IOidcConfigurationManagerProvider` | ✅ | ✅ | — |
| `OidcIdTokenAdapterBase`, `GoogleIdTokenAdapter`, factory, facade | ✅ | ✅ `Infrastructure/Security/ExternalIdentity` | — |
| `ExternalIdentityOptions` / `OidcProviderOptions` (`Authentication:ExternalIdentity`) | ✅ | ✅ | — |
| Builder `AddKcmExternalIdentity().AddGoogle()` → `AddSmartCoreHubExternalIdentity().AddGoogle()` | ✅ | ✅ | — |
| `UserKinkExternalLogin`, vínculo, criação de conta, endpoints | — | — (SDK não tem entidade de usuário) | ✅ |

Passo 3: publicar o SDK, atualizar `SmartCoreHub.Core.SDK` em `backend/Directory.Packages.props`, trocar `using`/registro de DI e **remover** a cópia local. Como o enum é persistido como `smallint`, a troca para o enum do SDK não exige migration (valores idênticos).

---

## 13. Critérios de Aceite

| ID | Critério |
| :--- | :--- |
| CA-01 | Primeiro login Google cria conta ativa, sem `EmailHash`/`PasswordHash`, com login `name_<yyyyMMddHHmm><6-dígitos>` (ex.: `name_202612070508492173`), e entra no dashboard. |
| CA-02 | Segundo login com a mesma conta Google entra na mesma conta (sem duplicar). |
| CA-03 | Banco contém apenas `Provider` (smallint `1`) + `ProviderSubject`; nenhuma coluna/tabela/log contém e-mail ou nome do Google. |
| CA-04 | Token com `aud` de outro client, expirado ou adulterado → 401; provedor `microsoft` (não habilitado) → 404. |
| CA-05 | Usuário com login/senha vincula Google no perfil e passa a entrar por ambos. |
| CA-06 | Vincular identidade já pertencente a outra conta → 409; nenhuma alteração. |
| CA-07 | Conta sem senha não consegue desvincular seu único provedor (422); conta com senha desvincula e o login Google seguinte cria conta **nova**. |
| CA-08 | Forgot/reset/resend não enviam e-mail nem revelam a existência de contas sem e-mail. |
| CA-09 | Conta sem senha exclui a conta via reautenticação Google recente; reautenticação com outra conta Google ou token com mais de 5 min → 401. |
| CA-10 | Troca de login funciona e respeita unicidade. |
| CA-11 | CSP/COOP permitem o popup do Google e nenhum outro domínio novo. |
| CA-12 | Mais de 10 tentativas/min do mesmo IP em `auth/external/google` → 429. |
| CA-13 | Módulo replicado no SDK com testes e catálogo de API; KCM consome o SDK e a cópia local é removida. |
| CA-14 | Teste de arquitetura: registrar um adapter fake para `Microsoft` habilita `auth/external/microsoft` sem alterar serviços de conta (prova de extensibilidade). |

---

## 14. Fora de Escopo

- Implementar provedores além do Google (o enum reserva `Microsoft` e `Apple`; o desenho os habilita).
- Armazenar e-mail, nome ou foto do provedor (inclusive hash).
- Vínculo automático por e-mail entre contas.
- Definir senha para conta sem e-mail (sem e-mail não há recuperação; reavaliar depois).
- MFA, alertas de novo dispositivo.
- Login em apps nativos (One Tap Android/iOS) e Google One Tap automático na web.
- Fluxo OAuth authorization code server-side / acesso a APIs do Google.
- Proteção anti-replay com `nonce`/cache de `jti` (avaliar em evolução; mitigado por HTTPS, lifetime curto e janela de reautenticação).

---

## 15. Ondas sugeridas (índice)

| Onda | Escopo | Plano |
| :--- | :--- | :--- |
| GA-B0 | Enum, contratos, options, MessageKeys/resx, entidade | [Backend](./PLANO_IMPLEMENTACAO_BACKEND.md) |
| GA-B1 | Migration (colunas opcionais, índice filtrado, `UserKinkExternalLogins`) | Backend |
| GA-B2 | Módulo local `ExternalIdentity` (adapter base, Google, factory, facade, builder) | Backend |
| GA-B3 | Serviços/CQRS/rotas genéricas + rate limiting + ajustes legados | Backend |
| GA-B4 | Testes unitários, integração e extensibilidade | Backend |
| GA-B5 | Replicação no SmartCoreHub.Core.SDK e migração do KCM para o SDK | Backend |
| GA-F0 | Environment, models, i18n | [Frontend](./PLANO_IMPLEMENTACAO_FRONTEND.md) |
| GA-F1 | `ExternalIdentityClient` + `GoogleIdentityClient`, `AuthService`, `AccountApiService`, interceptor | Frontend |
| GA-F2 | Botão em signin/sign-up; nota em forgot-password | Frontend |
| GA-F3 | Perfil: contas vinculadas, alterar login, senha/exclusão adaptados | Frontend |
| GA-F4 | nginx: CSP + COOP | Frontend |
| GA-F5 | QA: specs, `check:i18n`, `tsc`, `build:prod` | Frontend |
| INT | Configuração Google Cloud + smoke E2E CA-01..CA-14 | [Checklist](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) · [Guia](./GUIA_CONFIGURACAO_GOOGLE_OIDC.md) |

---

## 16. Histórico de revisões

| Versão | Data | Alteração |
| :--- | :--- | :--- |
| 1.0 | 2026-12-06 | Versão inicial (Google, `Provider` string). |
| 1.1 | 2026-12-06 | `Provider` vira enum `ExternalIdentityProvider : short`; arquitetura genérica (adapter, template method, factory, facade, builder); rotas `external/{provider}`; options `Authentication:ExternalIdentity`; desvínculo baseado em "meio de acesso restante"; reautenticação com janela de 5 min; rate limiting explicitado como **novo**; COOP `same-origin-allow-popups` obrigatório; `AccountMessages.resx`; DTOs alinhados ao código real; guia de configuração Google Cloud. |
| 1.2 | 2026-12-07 | Implementação BE/FE concluída e revisada: `LinkedProviders` incluído também em `auth/login` e `auth/refresh`; recuperação `23505` no primeiro login; `DELETE account` sujeito ao rate limiting `external-auth` e guarda contra `iat` futuro; rotação DNS (`SocketsHttpHandler`) e `ExternalIdentityOptionsValidator` (`ValidateOnStart`) no módulo `ExternalIdentity` e replicados no `SmartCoreHub.Core.SDK`; `Referrer-Policy: strict-origin-when-cross-origin` em `nginx.conf` e `staticwebapp.config.json`. |

---

## Referências rápidas

- Google Identity Services — [Verify the Google ID token on your server side](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token)
- Documento de descoberta OIDC: `https://accounts.google.com/.well-known/openid-configuration`
- Claim `sub` (Google): "An identifier for the user, unique among all Google accounts and never reused."
