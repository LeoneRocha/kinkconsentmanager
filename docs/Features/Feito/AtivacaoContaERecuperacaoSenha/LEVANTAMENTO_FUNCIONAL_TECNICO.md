# Levantamento Funcional e Técnico — Ativação de Conta por E-mail e Recuperação de Senha

**Projeto:** KinkConsentManager — Plataforma de Checklists de Limites, Consentimento e Práticas Consensuais  
**Documento:** Especificação Funcional, Regras de Negócio, Segurança LGPD, Contratos de Dados e Integração SmartCoreHub Notification Dispatch (Backend .NET 10 + Supabase PostgreSQL + Angular 22)  
**Versão:** 1.1  
**Data:** 1 de Dezembro de 2026  
**Status:** Em Implementação (Backend B0–B4 concluído; Frontend F0–F3 concluído; Ops/QA pendentes)  
**SDK:** `SmartCoreHub.Core.SDK` **`20261202.1548.0`**  

**Documentos vinculados:**  
- [PLANO_IMPLEMENTACAO_BACKEND.md](./PLANO_IMPLEMENTACAO_BACKEND.md)  
- [PLANO_IMPLEMENTACAO_FRONTEND.md](./PLANO_IMPLEMENTACAO_FRONTEND.md)  
- [CHECKLIST_IMPLEMENTACAO_PROGRESSO.md](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)  
- [Guia SDK — Envio de E-mail (SmartCoreHub.Core.SDK)](file:///c:/git/SmartCoreHub/Documentation/SmartCoreHub_Core_SDK/01-GUIA-DESENVOLVEDOR-E-IA-SDK-CLIENT.md)  
- [PROJECT_GUIDELINES.md](../../PROJECT_GUIDELINES.md) · [ARCHITECTURE.md](../../ARCHITECTURE.md) · [Blueprint.md](../../Blueprint.md)  

---

## Sumário

1. [Visão Geral, Propósito e Regras de Negócio Centrais](#1-visão-geral-propósito-e-regras-de-negócio-centrais)
2. [Análise do Estado Atual no Repositório (Backend & Frontend)](#2-análise-do-estado-atual-no-repositório-backend--frontend)
3. [Regras de Negócio Detalhadas (`RN-AE-01` a `RN-AE-16`)](#3-regras-de-negócio-detalhadas-rn-ae-01-a-rn-ae-16)
4. [Requisitos Funcionais (`RF-AE-01` a `RF-AE-16`)](#4-requisitos-funcionais-rf-ae-01-a-rf-ae-16)
5. [Requisitos Não-Funcionais, Segurança & LGPD (`RNF-AE-01` a `RNF-AE-10`)](#5-requisitos-não-funcionais-segurança--lgpd-rnf-ae-01-a-rnf-ae-10)
6. [Contratos de Dados Oficiais (appsettings, C#, HTTP, MessageKey & TypeScript)](#6-contratos-de-dados-oficiais-appsettings-c-http-messagekey--typescript)
7. [Diagramas de Fluxo e Critérios de Aceite (Given / When / Then)](#7-diagramas-de-fluxo-e-critérios-de-aceite-given--when--then)

---

## 1. Visão Geral, Propósito e Regras de Negócio Centrais

A autenticação V2 já permite cadastro, login (login ou e-mail), JWT HS512 e refresh com rotação. Esta feature fecha dois gaps de segurança e onboarding:

1. **Ativação de conta por e-mail** — o cadastro deixa de liberar a conta imediatamente; o usuário recebe um **link de ativação** (expira em **24 horas**). Sem ativação, o login é bloqueado e o sistema oferece o fluxo de **reenvio**.
2. **Recuperação de senha por senha temporária** — o usuário informa o **e-mail de acesso**; se o e-mail existir (conta ativa), o backend gera uma **senha temporária** com expiração configurável em `appsettings` e a envia por e-mail via **SmartCoreHub Notification Dispatch**. A troca definitiva exige **senha temporária + nova senha + confirmação**.

### 1.1. Princípios e Decisões de Produto

| Pilar | Regra Fechada |
| :--- | :--- |
| **Cadastro pendente até ativação** | `POST /api/v1/auth/register` persiste o usuário com `IsActive = false`, gera token de ativação (hash SHA-256) com expiração de **24h** e dispara e-mail com link `{FrontendPublicBaseUrl}{ActivationPath}?token={rawToken}`. |
| **Reenvio em conflito de cadastro não ativado** | Se login/e-mail já existir **e** `IsActive == false`, a API **não** trata como conflito genérico definitivo: retorna `409` com `MessageKey = Auth.AccountPendingActivation` para o frontend exibir a **tela de reenvio** do link. |
| **Link expirado → reenvio explícito** | Se o usuário abrir o link e o token estiver expirado/ inválido, a UI mostra mensagem + botão **Reenviar link de ativação** (exige e-mail). |
| **Login sem ativação → despacho de link** | Se as credenciais estiverem corretas, mas `IsActive == false`, a API responde `403` (`Auth.AccountPendingActivation`), **reenfileira** o e-mail de ativação (quando o identificador for e-mail ou quando houver e-mail no body auxiliar) e o frontend orienta a ativação/reenvio. |
| **Recuperação por senha temporária (não por link de reset)** | `POST /api/v1/auth/password/forgot` recebe o e-mail; se existir usuário **ativo**, gera senha temporária alinhada à política `PasswordValidator`, grava **apenas o hash BCrypt** + `TemporaryPasswordExpiresAtUtc` (TTL de `PasswordRecovery:TemporaryPasswordExpirationMinutes`) e envia o plaintext **somente no e-mail**. |
| **Troca com confirmação** | `POST /api/v1/auth/password/reset` exige `email` + `temporaryPassword` + `newPassword` + `confirmPassword`. Sucesso: atualiza `PasswordHash`, limpa campos de senha temporária, **revoga todos os refresh tokens** da conta e enfileira o e-mail de confirmação (`kcm_PasswordChangedConfirmation`) via `INotificationDispatchClient`. |
| **E-mail plaintext nunca persiste (LGPD)** | Continua válido o desenho atual: apenas `EmailHash` (SHA-256) em `UserKink`. O endereço em claro existe **só** no request (cadastro/forgot/resend) e nas variáveis enviadas ao `INotificationDispatchClient`. |
| **Despacho via SmartCoreHub.Core.SDK** | Zero SMTP local. Usar `AddSmartCoreHubNotificationDispatch` + `INotificationDispatchClient.EnqueueEmailAsync` com `templateKey`, destinatário e variáveis em claro; header `X-Auth-Token` pelo SDK; **nunca** enviar `ApplicationId` no body. |
| **Anti-enumeração na recuperação** | `password/forgot` sempre retorna a **mesma** resposta de sucesso genérica (`202`/`200` + `Auth.PasswordRecoveryAccepted`), independentemente de o e-mail existir. O envio só ocorre quando a conta existir e estiver ativa. |
| **Configuração em `appsettings`** | Expiração da senha temporária, URL pública do frontend, template keys e credenciais do Notification Dispatch vivem em seções tipadas (`AccountActivation`, `PasswordRecovery`, `ApplicationUrls`, `SmartCoreHub:NotificationDispatch`) com override por App Service. |

> [!IMPORTANT]
> **Breaking change de produto no cadastro:** contas novas passam a nascer **inativas**. Contas já existentes com `IsActive = true` **não** precisam reativar. Migration/backfill: nenhum usuário legado precisa de token de ativação.

> [!NOTE]
> A chave `Auth.UserInactive` já existe no catálogo, mas o login atual colapsa conta inativa em `Auth.InvalidCredentials`. Esta feature introduz `Auth.AccountPendingActivation` para o caso **credenciais válidas + pendente de ativação**, preservando anti-enumeração quando a senha estiver errada.

---

## 2. Análise do Estado Atual no Repositório (Backend & Frontend)

### 2.1. O que já existe pronto no Backend

1. **Entidade `UserKink`:** `Login`, `NormalizedLogin`, `EmailHash`, `PasswordHash`, `LastLoginAt`, `IsActive` (`LongEntityBase`). **Sem** campos de ativação ou senha temporária.
2. **`AuthenticationService.RegisterAsync`:** cria usuário com `IsActive = true` e **não** envia e-mail.
3. **`AuthenticateUserAsync`:** `user is null || !user.IsActive` → trata como falha genérica (`InvalidCredentials`).
4. **`AuthController`:** `register`, `login`, `refresh`, `logout`, `me` — sem endpoints de ativação/recuperação.
5. **Validadores:** `RegisterUserKinkRequestValidator`, `PasswordValidator` (8–100, maiúscula, minúscula, dígito, especial, sem espaços), `LoginDtoValidator`.
6. **LGPD de e-mail:** `EmailHashHelper` + Value Object `Email` do SDK; plaintext não é persistido.
7. **Infra:** CQRS (`IApplicationDispatcher`), `ServiceResponse<T>`, FluentValidation multi-idioma (`.resx` + `IValidationMessageService`), schema `kink_consent`, NUnit.
8. **`SmartCoreHub.Core.SDK`:** já referenciado; client `INotificationDispatchClient` disponível no pacote NuGet (ainda **não** registrado no DI desta API).

### 2.2. O que já existe pronto no Frontend

1. Rotas `/signin` e `/sign_up` com `AuthLoginFormComponent` e `AuthRegisterFormComponent` (4+1, OnPush, i18n).
2. `AuthService` (`login`, `register`, `logout`, `refresh`) + sessão em `localStorage`.
3. `authInterceptor` com allowlist de endpoints públicos.
4. Feedback via `UiFeedbackHostService` / factories (Toast, SweetAlert2).
5. **Ainda não existem** telas/fluxos de forgot-password, reset com senha temporária, ativação por token ou reenvio de ativação.

### 2.3. Lacunas a Implementar (Escopo Desta Entrega)

- Campos + Migration em `UserKink` para ativação e senha temporária.
- Options/`appsettings` (`AccountActivation`, `PasswordRecovery`, `ApplicationUrls`, `SmartCoreHub:NotificationDispatch`).
- Serviço de e-mail de conta encapsulando `INotificationDispatchClient` (zero SMTP local).
- Evolução de `Register` / `Login` + novos endpoints públicos de ativação e recuperação.
- Templates SmartCoreHub (`AccountActivation`, `PasswordTemporaryReset`) cadastrados no tenant (pré-requisito operacional).
- Frontend: rotas, formulários 4+1, evolução do `AuthService`, i18n `pt-BR`/`en-US`, tratamento dos novos `MessageKey`.

---

## 3. Regras de Negócio Detalhadas (`RN-AE-01` a `RN-AE-16`)

| Código | Regra de Negócio | Detalhamento |
| :--- | :--- | :--- |
| **RN-AE-01** | **Cadastro cria conta inativa** | Após validação FluentValidation bem-sucedida, o usuário é persistido com `IsActive = false`. A resposta `201` informa sucesso de cadastro **pendente de ativação** (`Auth.UserRegisteredPendingActivation`) e **não** emite JWT. |
| **RN-AE-02** | **Token de ativação criptográfico** | Gerar token opaco de alta entropia (mín. 32 bytes em Base64URL). Persistir **apenas** `ActivationTokenHash` (SHA-256 hex) + `ActivationTokenExpiresAtUtc = UtcNow + 24h` (`AccountActivation:LinkExpirationHours`, default `24`). |
| **RN-AE-03** | **E-mail de ativação no cadastro** | Usar o e-mail do request (em memória) para `EnqueueEmailAsync` com `templateKey = kcm_UserRegisteredWelcome` (ver [`tamplateemail/`](../../../tamplateemail/README.md)) e variáveis `AppName`, `UserName`, `ActivationUrl`, `ExpiryMinutes`. Falha no despacho **não** remove o usuário; registra log sem plaintext e retorna `201` pendente. |
| **RN-AE-04** | **Ativação bem-sucedida** | `POST /api/v1/auth/activate` com token válido e não expirado: `IsActive = true`, limpa hash/expiração do token, retorna `200` (`Auth.AccountActivated`). Usuário pode seguir para login. |
| **RN-AE-05** | **Token inválido ou expirado** | Token ausente, hash não encontrado ou `UtcNow > ActivationTokenExpiresAtUtc` → `410 Gone` ou `400` com `Auth.ActivationTokenExpired` / `Auth.ActivationTokenInvalid`. Frontend exibe mensagem + CTA de reenvio. |
| **RN-AE-06** | **Reenvio de ativação** | `POST /api/v1/auth/activate/resend` com e-mail: localiza por `EmailHash`. Se conta inexistente ou já ativa → resposta genérica de sucesso (anti-enumeração). Se pendente → gera **novo** token (invalida o anterior), atualiza expiração 24h e reenfileira e-mail. |
| **RN-AE-07** | **Recadastro com conta pendente** | Se `Register` detectar login/e-mail já existente com `IsActive == false`, retorna `409` + `Auth.AccountPendingActivation` (e, se o e-mail do request bater com o hash, pode opcionalmente reenviar). Frontend abre painel de reenvio. Conta **já ativa** continua `409` (`LoginAlreadyExists` / `EmailAlreadyExists`). |
| **RN-AE-08** | **Login com conta pendente** | Ordem: localizar usuário → verificar senha. Se senha inválida / usuário inexistente → `401 InvalidCredentials`. Se senha válida e `!IsActive` → `403 AccountPendingActivation` e **tentar** reenviar ativação quando `LoginOrEmail` for e-mail válido; se for apenas login, a resposta instrui o FE a coletar e-mail para reenvio. |
| **RN-AE-09** | **Forgot password só para conta ativa** | E-mail inexistente, conta inativa/pendente ou falha interna → **mesma** resposta pública de aceite. Envio da senha temporária **somente** se `IsActive == true`. |
| **RN-AE-10** | **Geração da senha temporária** | Gerador criptográfico produz senha que **passa** em `PasswordValidator`. Persistir `TemporaryPasswordHash` (BCrypt) e `TemporaryPasswordExpiresAtUtc = UtcNow + PasswordRecovery:TemporaryPasswordExpirationMinutes` (default sugerido **30**). Invalidar senha temporária anterior. **Não** alterar `PasswordHash` definitivo até o reset confirmado. |
| **RN-AE-11** | **Senha temporária não autentica login normal** | `LoginAsync` continua validando apenas `PasswordHash`. A senha temporária é aceita **somente** em `password/reset`. |
| **RN-AE-12** | **Confirmação de nova senha** | `newPassword` e `confirmPassword` devem coincidir e obedecer `PasswordValidator`. `temporaryPassword` deve casar com `TemporaryPasswordHash` e estar dentro da validade. |
| **RN-AE-13** | **Pós-reset** | Atualiza `PasswordHash`, zera campos temporários, revoga **todos** os refresh tokens ativos (`RevokeAllActiveByUserKinkIdAsync`), enfileira o e-mail de confirmação (`kcm_PasswordChangedConfirmation`) sem falhar a resposta caso o despacho falhe, e retorna `200` (`Auth.PasswordResetSuccessful`). |
| **RN-AE-14** | **Expiração da senha temporária** | Se `UtcNow > TemporaryPasswordExpiresAtUtc` → `400`/`410` `Auth.TemporaryPasswordExpired` orientando novo forgot. |
| **RN-AE-15** | **Rate limiting** | Endpoints `forgot`, `activate/resend`, `activate` e `login` (já sensível) devem estar sob política de rate limit (`PerformanceTuning` / atributo alinhado ao SDK) para mitigar flood de e-mails e brute-force de token. |
| **RN-AE-16** | **Montagem de URL só com base configurada** | O backend monta `ActivationUrl` com `ApplicationUrls:FrontendPublicBaseUrl` + path de ativação. O frontend **nunca** depende do backend para a URL de forgot/reset das próprias telas (rotas locais), mas o link do e-mail é responsabilidade do backend. |

---

## 4. Requisitos Funcionais (`RF-AE-01` a `RF-AE-16`)

| ID | Requisito Funcional | Comportamento Esperado | Prioridade |
| :--- | :--- | :--- | :---: |
| **RF-AE-01** | Persistência de ativação e senha temporária | Evoluir `UserKink` + Migration EF Core com `ActivationTokenHash`, `ActivationTokenExpiresAtUtc`, `TemporaryPasswordHash`, `TemporaryPasswordExpiresAtUtc` (todos nullable). | Alta |
| **RF-AE-02** | Options tipadas + `appsettings` | Seções `AccountActivation`, `PasswordRecovery`, `ApplicationUrls`, `SmartCoreHub:NotificationDispatch` com defaults seguros e binding `IOptions<T>`. | Alta |
| **RF-AE-03** | Integração Notification Dispatch | Registrar `AddSmartCoreHubNotificationDispatch`; criar `IAccountEmailDispatchService` encapsulando templates e variáveis; preferir `EnqueueEmailAsync`. | Alta |
| **RF-AE-04** | Cadastro com ativação | Alterar `RegisterAsync` conforme RN-AE-01..03 e RN-AE-07. | Alta |
| **RF-AE-05** | Ativar conta | Endpoint público `POST /api/v1/auth/activate`. | Alta |
| **RF-AE-06** | Reenviar ativação | Endpoint público `POST /api/v1/auth/activate/resend`. | Alta |
| **RF-AE-07** | Login bloqueado + reenvio | Evoluir `LoginAsync` conforme RN-AE-08. | Alta |
| **RF-AE-08** | Solicitar recuperação | Endpoint público `POST /api/v1/auth/password/forgot`. | Alta |
| **RF-AE-09** | Confirmar nova senha | Endpoint público `POST /api/v1/auth/password/reset`. | Alta |
| **RF-AE-10** | MessageKeys + `.resx` bilíngues | Novas chaves `Auth.*` / `Validation.*` em `en-US` e `pt-BR`. | Alta |
| **RF-AE-11** | Frontend — forgot password | Página/formulário para informar e-mail de acesso + feedback genérico de envio. | Alta |
| **RF-AE-12** | Frontend — reset com temporária | Formulário: e-mail + senha temporária + nova senha + confirmação. | Alta |
| **RF-AE-13** | Frontend — ativação por link | Rota pública que lê `token` da query/rota, chama API e trata sucesso/expirado. | Alta |
| **RF-AE-14** | Frontend — reenvio de ativação | Tela/painel acionável a partir de cadastro pendente, login pendente e token expirado. | Alta |
| **RF-AE-15** | i18n & a11y | 100% das strings em `pt-BR.json`/`en-US.json`; `check:i18n`; `[attr.title]` / `aria-label`. | Alta |
| **RF-AE-16** | Testes automatizados | NUnit (Core + API) e Jest (AuthService + componentes 4+1) cobrindo fluxos felizes, expiração, anti-enumeração e conflitos. | Alta |

---

## 5. Requisitos Não-Funcionais, Segurança & LGPD (`RNF-AE-01` a `RNF-AE-10`)

- **RNF-AE-01 — Zero plaintext de e-mail/senha em banco e logs:** nunca logar e-mail, senha temporária, token cru, ApiKey ou `CryptographyKey`.
- **RNF-AE-02 — Hashes apenas:** ativação = SHA-256 do token; senhas = BCrypt via `PasswordHasherFactory`.
- **RNF-AE-03 — Segredos só em ambiente/Key Vault:** `SmartCoreHub__NotificationDispatch__ApiKey` e chave de cifra nunca versionados.
- **RNF-AE-04 — SDK Notification Dispatch sem desvio:** proibido SMTP local, `X-API-Key`, `ApplicationId` no body ou client TypeScript paralelo para despacho.
- **RNF-AE-05 — Anti-enumeração:** forgot/resend com resposta homogênea; login só diferencia pendência **após** senha correta.
- **RNF-AE-06 — Conformidade arquitetural:** `ServiceResponse<T>`, CQRS, FluentValidation + `IValidationMessageService`, `BaseApiController`, XML docs; FE 4+1, OnPush, zero template inline, zero strings hardcoded.
- **RNF-AE-07 — Tempo constante razoável:** operações de forgot/resend devem evitar diferença óbvia de latência (work mínimo mesmo quando e-mail não existe).
- **RNF-AE-08 — HTTPS e links seguros:** `FrontendPublicBaseUrl` em produção deve ser HTTPS; tokens apenas em query/body HTTPS.
- **RNF-AE-09 — Cobertura:** ≥ 90% nos novos serviços/validadores backend; ≥ 85% nos novos componentes FE.
- **RNF-AE-10 — Governança Git (`R-GOV-GIT`):** alterações permanecem locais; proibido commit/push/PR autônomos.

---

## 6. Contratos de Dados Oficiais (appsettings, C#, HTTP, MessageKey & TypeScript)

### 6.1. Seções `appsettings` (sem segredos reais)

```json
{
  "ApplicationUrls": {
    "FrontendPublicBaseUrl": "http://localhost:4200"
  },
  "AccountActivation": {
    "LinkExpirationHours": 24,
    "FrontendActivationPath": "/auth/activate",
    "TemplateKey": "kcm_UserRegisteredWelcome"
  },
  "PasswordRecovery": {
    "TemporaryPasswordExpirationMinutes": 30,
    "TemporaryPasswordLength": 16,
    "TemplateKey": "kcm_UserPasswordRecovery",
    "PasswordChangedTemplateKey": "kcm_PasswordChangedConfirmation",
    "SupportEmail": "support@kinkconsentmanager.local"
  },
  "SmartCoreHub": {
    "NotificationDispatch": {
      "BaseUrl": "",
      "ApiKey": "",
      "CryptographyType": "None",
      "CryptographyKey": "",
      "TimeoutSeconds": 30
    }
  }
}
```

> **Nota DI:** se `BaseUrl` ou `ApiKey` estiverem vazios, a API registra `NullNotificationDispatchClient` (sem falha no boot). Com ambos preenchidos, usa o client do SDK (`AddSmartCoreHubNotificationDispatch`). O pacote `20261202.1548.0` (PR 175 no `nuget.org`) ainda mantém `BaseUrl` e exige o contorno local de DI para os dois construtores públicos do client (ver plano BE; o PR 176 com `[ActivatorUtilitiesConstructor]` e `ServiceEndpointUrl` está mergeado no SmartCoreHub, aguardando publicação no NuGet).

| Variável App Service (exemplo) | Propriedade |
| :--- | :--- |
| `ApplicationUrls__FrontendPublicBaseUrl` | URL pública da SPA |
| `AccountActivation__LinkExpirationHours` | Default `24` |
| `AccountActivation__FrontendActivationPath` | Default `/auth/activate` |
| `AccountActivation__TemplateKey` | Template no SmartCoreHub |
| `PasswordRecovery__TemporaryPasswordExpirationMinutes` | Default `30` |
| `PasswordRecovery__TemporaryPasswordLength` | Default `16` |
| `PasswordRecovery__TemplateKey` | Template de senha temporária no SmartCoreHub |
| `PasswordRecovery__PasswordChangedTemplateKey` | Template de confirmação de alteração de senha no SmartCoreHub |
| `PasswordRecovery__SupportEmail` | E-mail de suporte exibido no template `kcm_PasswordChangedConfirmation` |
| `SmartCoreHub__NotificationDispatch__BaseUrl` | Host da API SmartCoreHub |
| `SmartCoreHub__NotificationDispatch__ApiKey` | Segredo (`X-Auth-Token`) |
| `SmartCoreHub__NotificationDispatch__CryptographyType` | `None` \| `AesGcm` \| … |
| `SmartCoreHub__NotificationDispatch__CryptographyKey` | Segredo alinhado ao tenant |
| `SmartCoreHub__NotificationDispatch__TimeoutSeconds` | Timeout HTTP |

### 6.2. Campos novos em `UserKink`

| Campo | Tipo | Uso |
| :--- | :--- | :--- |
| `ActivationTokenHash` | `string?` | SHA-256 hex do token de ativação |
| `ActivationTokenExpiresAtUtc` | `DateTime?` | Expiração do link (24h) |
| `TemporaryPasswordHash` | `string?` | BCrypt da senha temporária |
| `TemporaryPasswordExpiresAtUtc` | `DateTime?` | Expiração configurável |

### 6.3. DTOs C# (esboço canônico)

```csharp
public sealed record ActivateAccountRequestDto(string Token);
public sealed record ResendActivationRequestDto(string Email);
public sealed record ForgotPasswordRequestDto(string Email);
public sealed record ResetPasswordWithTemporaryRequestDto(
    string Email,
    string TemporaryPassword,
    string NewPassword,
    string ConfirmPassword);
```

### 6.4. Endpoints HTTP REST

| Método | Rota | Auth | Sucesso | Erros relevantes |
| :--- | :--- | :---: | :--- | :--- |
| `POST` | `/api/v1/auth/register` | Anônimo | `201` pendente | `400`, `409` (ativo ou pendente) |
| `POST` | `/api/v1/auth/login` | Anônimo | `200` | `401`, `403` pendente, `429` |
| `POST` | `/api/v1/auth/activate` | Anônimo | `200` | `400`/`410` token |
| `POST` | `/api/v1/auth/activate/resend` | Anônimo | `200` genérico | `400`, `429` |
| `POST` | `/api/v1/auth/password/forgot` | Anônimo | `200`/`202` genérico | `400`, `429` |
| `POST` | `/api/v1/auth/password/reset` | Anônimo | `200` | `400`/`410` temp expirada, `422` validação |

### 6.5. MessageKeys novas (catálogo)

| MessageKey | Uso |
| :--- | :--- |
| `Auth.UserRegisteredPendingActivation` | Cadastro criado; verificar e-mail |
| `Auth.AccountPendingActivation` | Conta existe mas não ativada (cadastro/login) |
| `Auth.AccountActivated` | Ativação concluída |
| `Auth.ActivationTokenInvalid` | Token inexistente/malformado |
| `Auth.ActivationTokenExpired` | Token fora da validade |
| `Auth.ActivationResendAccepted` | Reenvio aceito (genérico) |
| `Auth.PasswordRecoveryAccepted` | Forgot aceito (genérico) |
| `Auth.TemporaryPasswordExpired` | Senha temporária expirada |
| `Auth.TemporaryPasswordInvalid` | Senha temporária incorreta |
| `Auth.PasswordResetSuccessful` | Senha alterada com sucesso |
| `Auth.ActivationEmailDispatchFailed` | Falha interna de fila (log/ops; UI genérica) |

### 6.6. Contratos TypeScript (frontend)

```typescript
export interface ForgotPasswordRequest {
  readonly email: string;
}

export interface ResetPasswordWithTemporaryRequest {
  readonly email: string;
  readonly temporaryPassword: string;
  readonly newPassword: string;
  readonly confirmPassword: string;
}

export interface ActivateAccountRequest {
  readonly token: string;
}

export interface ResendActivationRequest {
  readonly email: string;
}
```

### 6.7. Variáveis dos templates SmartCoreHub (pré-requisito)

Fonte HTML: [`tamplateemail/README.md`](../../../tamplateemail/README.md).

| TemplateKey | Arquivo | Variáveis |
| :--- | :--- | :--- |
| `kcm_UserRegisteredWelcome` | `01-UserRegisteredWelcome.pt-BR.html` | `AppName`, `Year`, `UserName`, `ActivationUrl`, `ExpiryLabel`, `ExpiryMinutes` |
| `kcm_UserPasswordRecovery` | `09-UserPasswordRecovery.pt-BR.html` | `AppName`, `Year`, `Login`, `SenhaTemporaria`, `UrlLogin`, `ExpiryLabel`, `ExpiryMinutes` |
| `kcm_PasswordChangedConfirmation` | `03-PasswordChangedConfirmation.pt-BR.html` | `AppName`, `Year`, `UserName`, `ChangedAt`, `IpAddress`, `SupportEmail` |

---

## 7. Diagramas de Fluxo e Critérios de Aceite (Given / When / Then)

### 7.1. Cadastro → Ativação

```mermaid
sequenceDiagram
    actor U as Usuário
    participant FE as Angular SPA
    participant API as KinkConsentManager.API
    participant SCH as SmartCoreHub Notification Dispatch
    participant DB as Supabase kink_consent

    U->>FE: Preenche cadastro
    FE->>API: POST /auth/register
    API->>DB: Insert UserKink IsActive=false + ActivationTokenHash
    API->>SCH: EnqueueEmailAsync(AccountActivation)
    API-->>FE: 201 PendingActivation
    SCH-->>U: E-mail com link
    U->>FE: Abre /auth/activate?token=...
    FE->>API: POST /auth/activate
    API->>DB: IsActive=true + limpa token
    API-->>FE: 200 AccountActivated
```

### 7.2. Recuperação de senha

```mermaid
sequenceDiagram
    actor U as Usuário
    participant FE as Angular SPA
    participant API as KinkConsentManager.API
    participant SCH as SmartCoreHub Notification Dispatch
    participant DB as Supabase kink_consent

    U->>FE: Informa e-mail (/auth/forgot-password)
    FE->>API: POST /auth/password/forgot
    alt Conta ativa encontrada
        API->>DB: TemporaryPasswordHash + ExpiresAtUtc
        API->>SCH: EnqueueEmailAsync(PasswordTemporaryReset)
    else Não encontrada / inativa
        API-->>API: No-op (anti-enumeração)
    end
    API-->>FE: 200 PasswordRecoveryAccepted
    U->>FE: Temporária + nova + confirmação
    FE->>API: POST /auth/password/reset
    API->>DB: Novo PasswordHash; limpa temp; revoga refresh tokens
    API->>SCH: EnqueueEmailAsync(kcm_PasswordChangedConfirmation)
    API-->>FE: 200 PasswordResetSuccessful
```

### 7.3. Critérios de Aceite

| ID | Given | When | Then |
| :--- | :--- | :--- | :--- |
| **CA-AE-01** | E-mail/login livres | Usuário cadastra | Conta `IsActive=false`, e-mail enfileirado, `201` pendente, sem JWT |
| **CA-AE-02** | Token válido < 24h | Usuário ativa | `IsActive=true`, token limpo, pode logar |
| **CA-AE-03** | Token > 24h | Usuário ativa | Erro de expiração + CTA reenvio na UI |
| **CA-AE-04** | Conta pendente com mesmo e-mail | Tenta cadastrar de novo | `409 AccountPendingActivation` + tela de reenvio |
| **CA-AE-05** | Conta pendente + senha correta | Tenta login | `403` + reenvio/orientação; sem tokens |
| **CA-AE-06** | Conta ativa | Forgot com e-mail certo | Resposta genérica + e-mail com temporária válida pelo TTL do appsettings |
| **CA-AE-07** | E-mail inexistente | Forgot | Mesma resposta genérica; nenhum e-mail |
| **CA-AE-08** | Temporária válida | Reset com nova senha + confirmação | Senha atualizada; temporária invalidada; sessões revogadas; e-mail de confirmação (`kcm_PasswordChangedConfirmation`) enfileirado |
| **CA-AE-09** | Temporária expirada | Reset | Erro `TemporaryPasswordExpired`; orienta novo forgot |
| **CA-AE-10** | Temporária vigente | Login normal com a temporária | `401 InvalidCredentials` (não autentica) |

---

## 8. Fora de Escopo

- Alteração do fluxo Zero-Knowledge do checklist / sync / share.
- Troca de senha autenticada (usuário logado) — pode ser feature futura.
- Magic-link de login sem senha.
- Armazenar e-mail em plaintext ou cifra reversível no banco (mantém-se apenas `EmailHash`).
- UI de administração de templates no SmartCoreHub (pré-requisito operacional externo).
- Commit/push/PR automáticos (`R-GOV-GIT`).
