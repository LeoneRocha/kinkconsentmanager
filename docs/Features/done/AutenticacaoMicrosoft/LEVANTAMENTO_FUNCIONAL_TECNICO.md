# Levantamento Funcional e Técnico — Autenticação Externa (Microsoft) sem Armazenamento de E-mail

**Projeto:** KinkConsentManager — Plataforma de Checklists de Limites, Consentimento e Práticas Consensuais  
**Documento:** Login social "Continuar com Microsoft" (Microsoft Entra ID / contas pessoais e organizacionais via OIDC `common/v2.0`) persistindo **apenas** o identificador imutável `sub` — sem e-mail, nome ou foto — sobre a arquitetura multi-provedor de identidade externa  
**Versão:** 1.0  
**Data:** 7 de Dezembro de 2026  
**Status:** ✅ Implementado em SDK, Backend (.NET 10) e Frontend (Angular 22) — pendente registro de App no Microsoft Entra ID e publicação de pacote `SmartCoreHub.Core.SDK`  
**Documentos Relacionados:**  
- [PLANO_IMPLEMENTACAO_BACKEND.md](./PLANO_IMPLEMENTACAO_BACKEND.md)  
- [PLANO_IMPLEMENTACAO_FRONTEND.md](./PLANO_IMPLEMENTACAO_FRONTEND.md)  
- [CHECKLIST_IMPLEMENTACAO_PROGRESSO.md](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)  
- [GUIA_CONFIGURACAO_AZURE_E_MIGRACAO_SDK.md](./GUIA_CONFIGURACAO_AZURE_E_MIGRACAO_SDK.md)  
- [GUIA_RAPIDO_CONFIGURACAO_MICROSOFT_CONSOLE_BUILD_APP_SERVICE.md](./GUIA_RAPIDO_CONFIGURACAO_MICROSOFT_CONSOLE_BUILD_APP_SERVICE.md)  
- [Autenticação Google (referência anterior)](../Feito/AutenticacaoGoogle/LEVANTAMENTO_FUNCIONAL_TECNICO.md)

---

## Sumário

1. [Visão Geral e Motivação](#1-visão-geral-e-motivação)
2. [Requisitos Obrigatórios de Privacidade e Identidade (Zero-PII)](#2-requisitos-obrigatórios-de-privacidade-e-identidade-zero-pii)
3. [Arquitetura e Fluxo OIDC (`common/v2.0`)](#3-arquitetura-e-fluxo-oidc-commonv20)
4. [Validação Segura de Issuer para `common/v2.0`](#4-validação-segura-de-issuer-para-commonv20)
5. [Modelo de Dados e Persistência Multi-Provedor](#5-modelo-de-dados-e-persistência-multi-provedor)
6. [Contratos de API](#6-contratos-de-api)
7. [Frontend Angular 22](#7-frontend-angular-22)
8. [Estratégia de Reuso no `SmartCoreHub.Core.SDK`](#8-estratégia-de-reuso-no-smartcorehubcoresdk)
9. [Critérios de Aceite](#9-critérios-de-aceite)

---

## 1. Visão Geral e Motivação

Após a entrega do login externo com Google sobre uma arquitetura genérica (`ExternalIdentityProvider` + `UserKinkExternalLogins`), a segunda etapa habilita o login com **Microsoft (Microsoft Entra ID / contas pessoais Microsoft e contas corporativas/escolares)** mantendo exatamente o mesmo modelo **Zero-PII** sem armazenamento de e-mail, nome ou foto.

Ao contrário do Google (que usa Google Identity Services no navegador), o login com Microsoft utiliza o fluxo padrão **OAuth 2.0 / OpenID Connect Authorization Code com PKCE** (`Microsoft.AspNetCore.Authentication.OpenIdConnect`) conduzido pelo backend .NET 10, garantindo troca segura de `code` + `client_secret` + `code_verifier` e entrega de um código opaco descartável (`#ext_code`) ao frontend em `/signin`.

---

## 2. Requisitos Obrigatórios de Privacidade e Identidade (Zero-PII)

| Requisito | Implementação Aplicada |
| :--- | :--- |
| **Escopo mínimo exclusivo** | `options.Scope.Clear(); options.Scope.Add("openid");` — **nunca** solicita `email`, `profile` ou `User.Read`. |
| **Sem consulta ao Microsoft Graph / UserInfo** | `options.GetClaimsFromUserInfoEndpoint = false;` e `options.SaveTokens = false;` — nenhuma chamada HTTP adicional é feita após a troca do código pelo `id_token`. |
| **Extração exclusiva de `sub`** | Em `OnTokenValidated`, somente o claim `sub` (`ClaimTypes.NameIdentifier`), identificador imutável pareado por aplicativo (*pairwise*), é preservado; quaisquer outras claims são descartadas. |
| **Persistência Zero-PII** | Registro em `kink_consent."UserKinkExternalLogins"` com `(Provider = ExternalIdentityProvider.Microsoft [2], ProviderSubject = sub)` e `UserKink.EmailHash = null`, `PasswordHash = null`. |
| **Sem logs sensíveis** | Nenhum token (`id_token`, `access_token`, `code`), `sub` ou claim de perfil é registrado em logs, exceções ou telemetria. |

---

## 3. Arquitetura e Fluxo OIDC (`common/v2.0`)

```mermaid
sequenceDiagram
  autonumber
  actor U as Usuário (/signin)
  participant FE as Frontend Angular
  participant API as KCM API (.NET 10)
  participant MS as Microsoft Entra ID (common/v2.0)
  participant DB as PostgreSQL (Neon/Supabase)

  U->>FE: Clica "Continuar com Microsoft"
  FE->>API: GET /api/v1/auth/external/microsoft/challenge
  API-->>U: 302 login.microsoftonline.com/common/v2.0/oauth2/v2.0/authorize (scope=openid, code, PKCE)
  U->>MS: Autentica conta pessoal ou organizacional
  MS-->>API: Callback /signin-microsoft (code + state)
  API->>MS: Troca code por id_token (Back-channel + client_secret + PKCE)
  API->>API: Valida assinatura JWKS, aud, lifetime e IssuerValidator (iss == https://login.microsoftonline.com/{tid}/v2.0)
  API->>API: Extrai somente sub -> grava cookie temporário mínimo External.Microsoft
  API-->>U: 302 /api/v1/auth/external/microsoft/complete
  API->>API: Lê sub, limpa cookie External.Microsoft, cria/localiza UserKink
  API->>DB: Consulta/cria (Provider=Microsoft, ProviderSubject=sub)
  API-->>FE: 302 {FrontendPublicBaseUrl}/signin#ext_code=<opaco>
  FE->>API: POST /api/v1/auth/external/exchange { code }
  API-->>FE: 200 ExternalLoginResponseDto (JWT HS512 + refresh token)
```

---

## 4. Validação Segura de Issuer para `common/v2.0`

O documento de metadados `https://login.microsoftonline.com/common/v2.0/.well-known/openid-configuration` publica o placeholder `{tenantid}` no campo `issuer`, mas tokens reais emitidos para contas pessoais (MSA, `tid = 9188040d-6c67-4c5b-b112-36a304b66dad`) ou organizacionais possuem:

```text
iss = https://login.microsoftonline.com/{tid}/v2.0
```

Para aceitar contas pessoais e qualquer tenant organizacional **sem desativar** a verificação de emissor (`ValidateIssuer = true`), `MicrosoftOidcDefaults.ValidateCommonIssuer` executa:

1. Rejeita tokens sem `iss` ou sem claim `tid`;
2. Valida que `tid` é um `Guid` válido (`Guid.TryParse(tid, out var parsedTenantId)`) — bloqueando path traversal e strings arbitrárias;
3. Exige igualdade ordinal exata: `iss == $"https://login.microsoftonline.com/{parsedTenantId:D}/v2.0"`.

---

## 5. Modelo de Dados e Persistência Multi-Provedor

Nenhuma migration adicional foi necessária. A tabela `kink_consent."UserKinkExternalLogins"` (criada na migration `20261207003233_AddExternalLoginsAndOptionalCredentials`) já suporta `Provider` (`smallint`) e `ProviderSubject` (`varchar(255)`):

- `ExternalIdentityProvider.None = 0`
- `ExternalIdentityProvider.Google = 1`
- `ExternalIdentityProvider.Microsoft = 2`
- `ExternalIdentityProvider.Apple = 3`

O vínculo `(Provider = 2, ProviderSubject = sub)` possui índice único composto `IX_UserKinkExternalLogins_Provider_ProviderSubject`, impedindo duplicidade de contas para o mesmo usuário Microsoft.

---

## 6. Contratos de API

| Método & Rota | Auth | Finalidade |
| :--- | :--- | :--- |
| `GET /api/v1/auth/external/providers` | Anônimo | Lista provedores ativos (`["Google", "Microsoft"]` conforme configuração). |
| `GET /api/v1/auth/external/{provider}/challenge` | Anônimo (rate-limited) | Inicia challenge OIDC `Microsoft` (redireciona com `#ext_error=not_supported` se desabilitado). |
| `GET /signin-microsoft` | Middleware OIDC | Callback OIDC do ASP.NET Core que valida `id_token` (Zero-PII) e redireciona para `/complete`. |
| `GET /api/v1/auth/external/{provider}/complete` | Anônimo (rate-limited) | Lê `sub`, limpa cookie temporário, cria/entra na conta e redireciona para `/signin#ext_code=...`. |
| `POST /api/v1/auth/external/microsoft` | Anônimo (rate-limited) | Validação direta de `id_token` Microsoft via `MicrosoftIdTokenAdapter`. |
| `POST /api/v1/auth/external/exchange` | Anônimo (rate-limited) | Troca `#ext_code` descartável pela sessão JWT HS512 + refresh token. |

---

## 7. Frontend Angular 22

- **`MicrosoftIdentityClient`** (`core/external-identity/microsoft/microsoft-identity.client.ts`): renderiza botão neutro oficial (SVG com os 4 quadrados Microsoft `#F25022`, `#7FBA00`, `#00A4EF`, `#FFB900` + `"Continuar com Microsoft"`, sem `innerHTML`) e redireciona para `/api/v1/auth/external/microsoft/challenge`.
- **`AuthExternalSectionComponent`**: exibe Google e Microsoft lado a lado em telas largas (com quebra responsiva em telas estreitas) e exibe o seletor de modo (`Mesma aba` / `Popup`) apenas para Google.
- **Aviso de Privacidade (`pages/auth/*.json`)**: menciona explicitamente **Google e Microsoft**, removendo menção à Apple.
- **Rotas `/privacidade` e `/termos`**: aliases diretos para `PRIVACY_PAGE_ROUTES` e `TERMS_PAGE_ROUTES` em `app.routes.ts`.

---

## 8. Estratégia de Reuso no `SmartCoreHub.Core.SDK`

- Implementados no SDK (`C:\git\SmartCoreHub\backend\Core\SmartCoreHub.Core.SDK`):
  - `MicrosoftOidcDefaults` (`Authority`, `MetadataAddress`, `Apply`, `ValidateCommonIssuer`, `CreateIssuerValidator`)
  - `MicrosoftIdTokenAdapter` (herda `OidcIdTokenAdapterBase`)
  - `ExternalIdentityBuilder.AddMicrosoft(...)`
  - Cobertura em `SmartCoreHub.Core.SDK.Tests` (`MicrosoftIdTokenAdapterTests` e `ExternalIdentityModuleTests`)
- Enquanto a nova versão NuGet do SDK não é publicada, `KinkConsentManager.Core` mantém uma bridge local marcada com `[Obsolete(DiagnosticId = "KCMEXT002")]` pronta para substituição por `AddMicrosoft()`.

---

## 9. Critérios de Aceite

- **CA-MS-01:** Botão "Continuar com Microsoft" exibido na tela de login quando `KCM_MICROSOFT_ENABLED=true`.
- **CA-MS-02:** URL de autorização enviada à Microsoft contém apenas `scope=openid`, `response_type=code` e `code_challenge` (PKCE).
- **CA-MS-03:** Nenhuma chamada ao Graph/UserInfo (`GetClaimsFromUserInfoEndpoint = false`).
- **CA-MS-04:** Contas pessoais (`9188040d-...`) e organizacionais (`tid` GUID) autenticam com `ValidateIssuer = true` e `IssuerValidator` customizado.
- **CA-MS-05:** Registro no banco contém exclusivamente `(Provider = 2, ProviderSubject = sub)` com `EmailHash = null` e `PasswordHash = null`.
- **CA-MS-06:** API inicializa normalmente quando `Authentication:Microsoft:ClientId`/`ClientSecret` não estão configurados.
- **CA-MS-07:** Rotas `/privacidade` e `/termos` acessíveis e aviso de privacidade menciona apenas Google e Microsoft.
