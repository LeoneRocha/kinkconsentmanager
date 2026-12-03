# Plano de Implementação Backend — Ativação de Conta e Recuperação de Senha

**Projeto:** KinkConsentManager  
**Documento:** Plano Técnico Backend (.NET 10 + SmartCoreHub.Core.SDK + EF Core 9 / Supabase)  
**Versão:** 1.1  
**Data:** 1 de Dezembro de 2026  
**Status:** Backend B0–B4 implementado (NUnit 315 Core + 48 API); B5 Ops pendente  
**SDK:** `SmartCoreHub.Core.SDK` **`20261202.1548.0`** (`Directory.Packages.props`)  
**Documento Funcional Vinculado:** [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md)  
**Plano Frontend Vinculado:** [PLANO_IMPLEMENTACAO_FRONTEND.md](./PLANO_IMPLEMENTACAO_FRONTEND.md)  
**Guia SDK E-mail:** [01-GUIA-DESENVOLVEDOR-E-IA-SDK-CLIENT.md](file:///c:/git/SmartCoreHub/Documentation/SmartCoreHub_Core_SDK/01-GUIA-DESENVOLVEDOR-E-IA-SDK-CLIENT.md)  
**Templates:** `kcm_UserRegisteredWelcome` · `kcm_UserPasswordRecovery` · `kcm_PasswordChangedConfirmation` ([`tamplateemail/`](../../../tamplateemail/README.md))  

---

## 1. Diretrizes Arquiteturais e Regras Inegociáveis

1. **Reaproveitar `SmartCoreHub.Core.SDK` sem duplicação:**
   - `ServiceResponse<T>`, `Email`, `PasswordHasherFactory` (BCrypt), `IApplicationDispatcher`, `BaseApiController`, FluentValidation multi-idioma, middlewares de cultura.
   - Despacho de e-mail **somente** via `AddSmartCoreHubNotificationDispatch` + `INotificationDispatchClient` (`EnqueueEmailAsync` preferencial).
   - **Proibido:** SMTP local, `X-API-Key`, `ApplicationId` no body, montar `InboundProtectedValueDto` na mão fora de testes do protetor.
2. **LGPD de e-mail preservada:** persistir apenas `EmailHash`; plaintext só no request e nas variáveis do despacho (sem logar).
3. **Tokens e senhas:**
   - Ativação: token cru → SHA-256 hex em `ActivationTokenHash`.
   - Senha definitiva e temporária: BCrypt.
   - Senha temporária **não** substitui `PasswordHash` até o reset confirmado.
4. **Validadores:** todo FluentValidation injeta `IValidationMessageService`, usa `.WithMessage(_ => ...)`, `.WithErrorCode(...)` e `.WithMessageKey(...)`.
5. **EF Core:** schema `kink_consent`; leituras puras com `AsNoTracking` quando aplicável; tracking em read-modify-write de ativação/reset.
6. **Governança:** sem commit/push/PR autônomos (`R-GOV-GIT`); segredos só em User Secrets / App Settings / Key Vault.

---

## 2. Topologia em Ondas (Backend)

```mermaid
flowchart TD
    W0["Onda 0: Options, MessageKeys, DTOs, appsettings"]
    W0 --> W1["Onda 1: Entidade UserKink + Migration + Repositório"]
    W1 --> W2["Onda 2: AccountEmailDispatch + Geradores Token/Senha"]
    W2 --> W3["Onda 3: AuthenticationService + Validators + CQRS"]
    W3 --> W4["Onda 4: AuthController + DI + Testes NUnit"]
    W4 --> W5["Onda 5: Migration Supabase + variáveis App Service + templates SCH"]
```

### Matriz de Propriedade de Arquivos

| Onda | Arquivos Criados/Alterados | Verificação |
| :--- | :--- | :--- |
| **0 — Contratos & Config** | `Domain/Options/{AccountActivationOptions,PasswordRecoveryOptions,ApplicationUrlsOptions}.cs`<br>`Domain/DTOs/Authentication/*Activate*`, `*Forgot*`, `*Reset*`<br>`Domain/Localization/MessageKeys/AuthenticationMessageKeys.cs`<br>`Infrastructure/Localization/Resources/AuthMessages*.resx` + Validation se necessário<br>`APIs/.../appsettings.json` + `appsettings.Development.json`<br>`ci-cd/.../GUIA_VARIAVEIS_APP_SERVICE.md` (novas vars) | `dotnet build` |
| **1 — Dados** | `Domain/Entities/UserKink.cs`<br>`Infrastructure/Data/Configurations/UserKinkConfiguration.cs`<br>`Infrastructure/Migrations/PostgreSql/*_AddAccountActivationAndPasswordRecovery.cs`<br>`IUserKinkRepository` / `UserKinkRepository` (busca por activation hash, métodos auxiliares) | `dotnet ef` + testes de config |
| **2 — E-mail & Crypto helpers** | `Service/API/DI` registro `AddSmartCoreHubNotificationDispatch`<br>`IAccountEmailDispatchService` / `AccountEmailDispatchService`<br>`IActivationTokenGenerator` / `ITemporaryPasswordGenerator`<br>Options binding | Testes com `HttpMessageHandler` fake / Moq do client |
| **3 — Domínio Auth** | `AuthenticationService` (+ Dependencies)<br>`IAuthenticationService`<br>Validators novos<br>CQRS Commands: `ActivateAccount`, `ResendActivation`, `ForgotPassword`, `ResetPasswordWithTemporary`<br>Evolução `Register*` / `Login*` | `dotnet test --filter Authentication` |
| **4 — API & QA** | `AuthController` endpoints novos<br>`AuthenticationExtensions` / DI graph tests<br>`AuthControllerTests` + `AuthApiIntegrationTests` | `dotnet test` na solution |
| **5 — Ops** | Templates SmartCoreHub, App Settings, `database update` Direct `5432` | Checklist operacional |

---

## 3. Especificação Técnica por Onda

### 3.1. Onda 0 — Options, DTOs, Localização e appsettings

1. **Options (bind por seção):**
   - `AccountActivationOptions`: `LinkExpirationHours` (default 24), `FrontendActivationPath`, `TemplateKey`.
   - `PasswordRecoveryOptions`: `TemporaryPasswordExpirationMinutes` (default 30), `TemporaryPasswordLength` (default 16), `TemplateKey`, `PasswordChangedTemplateKey` (default `kcm_PasswordChangedConfirmation`), `SupportEmail` (default `support@kinkconsentmanager.local`).
   - `ApplicationUrlsOptions`: `FrontendPublicBaseUrl` (obrigatório em produção).
2. **DTOs de request** conforme levantamento (`ActivateAccountRequestDto`, `ResendActivationRequestDto`, `ForgotPasswordRequestDto`, `ResetPasswordWithTemporaryRequestDto`).
3. **MessageKeys** novas em `AuthenticationMessageKeys` + entradas `AuthMessages.resx` / `AuthMessages.pt-BR.resx`.
4. **appsettings** com placeholders vazios para ApiKey/CryptographyKey; documentar overrides no guia App Service.

### 3.2. Onda 1 — Persistência

1. Propriedades em `UserKink`:
   - `ActivationTokenHash` (`varchar`, nullable, índice único filtrado `WHERE "ActivationTokenHash" IS NOT NULL`).
   - `ActivationTokenExpiresAtUtc` (`timestamptz?`).
   - `TemporaryPasswordHash` (`varchar`, nullable).
   - `TemporaryPasswordExpiresAtUtc` (`timestamptz?`).
2. Migration: `AddAccountActivationAndPasswordRecovery`.
3. Repositório:
   - `GetByActivationTokenHashAsync(string hash, ct)`
   - Reutilizar `GetByLoginOrEmailAsync` / busca por `EmailHash` já existente (expor `GetByEmailHashAsync` se ainda não houver método dedicado).

### 3.3. Onda 2 — Despacho de E-mail e Geradores

1. **DI (`AccountNotificationExtensions`):**
   - Sempre `Configure<>` das Options (`AccountActivation`, `PasswordRecovery`, `ApplicationUrls`).
   - Se `SmartCoreHub:NotificationDispatch` tiver **BaseUrl e ApiKey** não vazios → `AddSmartCoreHubNotificationDispatch(section)`.
   - Caso contrário → `NullNotificationDispatchClient` (boot seguro em testes/dev sem SCH).
   - **Contorno SDK `20261202.1548.0` (PR 175 no `nuget.org`):** `NotificationDispatchClient` expõe dois construtores públicos sem `[ActivatorUtilitiesConstructor]`; após o extension do SDK, re-registrar o client com factory no construtor de 3 args (`HttpClient` nomeado + options + `ICryptoService`) para evitar “Multiple constructors” no `IHttpClientFactory`. *(O PR 176 no SmartCoreHub adicionou `[ActivatorUtilitiesConstructor]` e renomeou `BaseUrl` → `ServiceEndpointUrl`, mas ainda aguarda publicação de uma versão > `20261202.1548.0` no NuGet.)*
2. **`AccountEmailDispatchService`:**
   - `SendActivationAsync` → `templateKey = kcm_UserRegisteredWelcome` (`AppName`, `UserName`, `ActivationUrl`, `ExpiryMinutes`, `ExpiryLabel`).
   - `SendTemporaryPasswordAsync` → `templateKey = kcm_UserPasswordRecovery` (`AppName`, `Login`, `SenhaTemporaria`, `UrlLogin`, `ExpiryMinutes`, `ExpiryLabel`).
   - `SendPasswordChangedConfirmationAsync` → `templateKey = kcm_PasswordChangedConfirmation` (`AppName`, `Year`, `UserName`, `ChangedAt`, `IpAddress`, `SupportEmail`) — usado somente na conclusão de `ResetPasswordWithTemporaryAsync` (sem depender de `FrontendPublicBaseUrl`).
   - Monta `ActivationUrl = trim(FrontendPublicBaseUrl) + path + "?token=" + UrlEncode(rawToken)`; `UrlLogin = FrontendPublicBaseUrl + /signin`.
   - Chama `EnqueueEmailAsync` com `protection` alinhado ao ambiente (`Plain` em dev; `ApplicationCipher` em prod quando configurado).
   - Trata `ServiceResponse.Success == false` sem relançar body sensível.
3. **Geradores:**
   - Token: `RandomNumberGenerator` → Base64URL sem padding.
   - Senha temporária: gerar até satisfazer as mesmas regras do `PasswordValidator` (loop limitado); comprimento mínimo de `TemporaryPasswordLength`.

### 3.4. Onda 3 — Regras no `AuthenticationService`

1. **`RegisterAsync`:**
   - Conflito com usuário **ativo** → 409 login/e-mail (comportamento atual).
   - Conflito com usuário **inativo** → 409 `Auth.AccountPendingActivation` (+ opcional resend se e-mail do request coincidir).
   - Sucesso → `IsActive=false`, gerar token, salvar hashes/expiração, despachar e-mail, `201` `Auth.UserRegisteredPendingActivation`.
2. **`LoginAsync`:**
   - Separar busca de usuário e verificação de senha.
   - Senha inválida / usuário nulo → `401 InvalidCredentials`.
   - Senha válida + `!IsActive` → regenerar token se expirado/ausente, tentar despacho se identificador for e-mail, `403 AccountPendingActivation`.
3. **Novos métodos:**
   - `ActivateAccountAsync`
   - `ResendActivationAsync` (resposta sempre genérica)
   - `ForgotPasswordAsync` (resposta sempre genérica; envio só conta ativa)
   - `ResetPasswordWithTemporaryAsync` (valida temp + política + confirmação; revoga refresh tokens; enfileira confirmação `kcm_PasswordChangedConfirmation` sem falhar o reset caso o despacho falhe)
4. **Validators FluentValidation** dedicados para cada DTO novo; reutilizar `PasswordValidator` na nova senha.
5. **CQRS:** um Command por endpoint + handlers delgados delegando ao `IAuthenticationService`.
6. **Dependencies:** estender `AuthenticationServiceDependencies` / collections para Options, email dispatch e geradores (evitar construtor com excesso de parâmetros — padrão Sonar já usado no projeto).

### 3.5. Onda 4 — `AuthController` e Testes

Endpoints `[AllowAnonymous]` em `AuthController` (ou controller dedicado `AccountActivationController` / `PasswordRecoveryController` se preferir SRP — **recomendação:** manter em `AuthController` na v1 para coesão do recurso `api/v1/auth`):

| Ação | Rota |
| :--- | :--- |
| Activate | `POST api/v1/auth/activate` |
| Resend | `POST api/v1/auth/activate/resend` |
| Forgot | `POST api/v1/auth/password/forgot` |
| Reset | `POST api/v1/auth/password/reset` |

**Suíte mínima NUnit:**

| Área | Cenários |
| :--- | :--- |
| Register | cria inativo; conflito ativo; conflito pendente |
| Activate | sucesso; expirado; inválido; já ativo |
| Resend | pendente reenvia; inexistente resposta genérica; já ativo genérico |
| Login | pendente + senha ok → 403; senha errada → 401 |
| Forgot | ativo envia (mock client); inexistente genérico; inativo genérico |
| Reset | sucesso revoga tokens; temp expirada; temp inválida; mismatch confirm |
| Dispatch | header/config; falha SCH não vaza segredo |
| Integration | HTTP pipeline + FluentValidation culture `pt-BR`/`en-US` |

### 3.6. Onda 5 — Operação

1. Cadastrar templates `kcm_UserRegisteredWelcome`, `kcm_UserPasswordRecovery` e `kcm_PasswordChangedConfirmation` no SmartCoreHub a partir de [`tamplateemail/`](../../../tamplateemail/README.md) (ApiKey com escopo notificações read+write).
2. Configurar App Settings listadas no levantamento / `GUIA_VARIAVEIS_APP_SERVICE.md` §4.6.1.
3. `dotnet ef database update` via Direct Connection `5432` (migration `AddAccountActivationAndPasswordRecovery`).
4. Smoke: register → e-mail → activate → login; forgot → e-mail → reset → login.
5. *(Aguardando publicação NuGet do PR 176)* O PR 176 no SmartCoreHub adicionou `[ActivatorUtilitiesConstructor]` em `NotificationDispatchClient` e renomeou `BaseUrl` → `ServiceEndpointUrl`; ao publicar versão > `20261202.1548.0` no `nuget.org`, remover o contorno local de `AccountNotificationExtensions` e atualizar `BaseUrl` → `ServiceEndpointUrl`.

---

## 4. Pseudocódigo de Referência (Reset)

```csharp
public async Task<ServiceResponse<bool>> ResetPasswordWithTemporaryAsync(
    ResetPasswordWithTemporaryRequestDto request,
    CancellationToken cancellationToken)
{
    var validation = await _resetValidator.ValidateAsync(request, cancellationToken);
    if (!validation.IsValid)
        return await BuildValidationErrorResponseAsync<bool>(validation.Errors, cancellationToken);

    var user = await _userKinkRepository.GetByEmailHashAsync(
        EmailHashHelper.ComputeHash(request.Email), cancellationToken);

    if (user is null || !user.IsActive || string.IsNullOrEmpty(user.TemporaryPasswordHash))
        return BuildUnauthorizedOrBadRequestTemporaryInvalid(); // sem enumerar demais detalhes

    if (user.TemporaryPasswordExpiresAtUtc is null ||
        user.TemporaryPasswordExpiresAtUtc <= DateTime.UtcNow)
        return BuildExpiredTemporaryResponse();

    if (!VerifyPassword(request.TemporaryPassword, user.TemporaryPasswordHash))
        return BuildInvalidTemporaryResponse();

    user.PasswordHash = PasswordHasherFactory.GetHasher(PasswordAlgorithm.Bcrypt)
        .HashPassword(request.NewPassword);
    user.TemporaryPasswordHash = null;
    user.TemporaryPasswordExpiresAtUtc = null;

    await _userKinkRepository.UpdateAsync(user, cancellationToken);
    await _refreshTokenRepository.RevokeAllActiveByUserKinkIdAsync(user.Id, cancellationToken);
    await DispatchPasswordChangedConfirmationEmailAsync(plainEmail, user.Login, utcNow, remoteIp, user.Id, cancellationToken);

    return ServiceResponse<bool>.Ok(true, /* PasswordResetSuccessful */);
}
```

---

## 5. Critérios de Pronto (DoD Backend)

- [ ] Migration aplicada no schema `kink_consent` sem tocar `auth`/`public` do Supabase.
- [ ] Cadastro novo sempre `IsActive=false` + e-mail enfileirado (ou falha controlada sem apagar usuário).
- [ ] Ativação/resend/forgot/reset cobertos por testes unitários e de controller/integração.
- [ ] Nenhum segredo real em `appsettings*.json` versionado.
- [ ] `dotnet test` da solution passando (regressão Auth + novos casos).
- [ ] Guia de variáveis App Service atualizado.
- [ ] Documentação de progresso marcada conforme execução real.
