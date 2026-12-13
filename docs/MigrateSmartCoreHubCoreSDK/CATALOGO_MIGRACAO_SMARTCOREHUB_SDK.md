# Catálogo de Classes e Módulos Elegíveis para Migração ao `SmartCoreHub.Core.SDK`

> **Escopo:** Levantamento arquitetural completo de serviços, middlewares, utilitários criptográficos, helpers de persistência PostgreSQL, enriquecedores de observabilidade e adaptadores transversais implementados em `KinkConsentManager.Core` que possuem natureza **agnóstica de domínio** e alto potencial de reutilização no pacote compartilhado **`SmartCoreHub.Core.SDK`**.

---

## 1. Objetivo e Critérios de Elegibilidade

À medida que novas ondas de segurança, LGPD, resiliência de banco de dados e sessão stateless em contêineres foram implementadas no `KinkConsentManager`, diversos blocos transversais (*cross-cutting concerns*) precisaram ser construídos localmente para suprir lacunas ou estender comportamentos do `SmartCoreHub.Core.SDK`.

Para garantir que o SDK permaneça enxuto, coeso e livre de regras de negócio específicas de um único produto, foram aplicados os seguintes critérios de triagem:

### O que DEVE migrar para o `SmartCoreHub.Core.SDK`
1. **Zero acoplamento semântico ao domínio de consentimento/checklist:** classes que operam exclusivamente sobre primitivas HTTP (`HttpContext`, cookies, headers, CORS, Rate Limiting), primitivas criptográficas (AES-256-GCM, HKDF-SHA256, HMAC-SHA256, CSPRNG), infraestrutura EF Core / Npgsql ou contratos já existentes no próprio SDK (`ServiceResponse<T>`, `Email`, `ICompressionService`, `INotificationDispatchClient`, `IDatabaseRoutineDefinition`, `ISmartCoreHubMapper`).
2. **Reutilização direta em múltiplos microsserviços e APIs escaláveis:** componentes necessários em qualquer API moderna da plataforma (autenticação stateless com cookie `HttpOnly`, proteção LGPD/GDPR em banco e logs, pooling resiliente em PostgreSQL/Supabase, jobs anti-stampede em App Service / Containers).
3. **Configurabilidade via `IOptions<T>`:** qualquer constante hoje prefixada com `Kcm` / `kcm_` (como `"KCM1:"`, `"KcmCrypto"`, `"kcm_refresh_token"` ou rotas específicas) pode ser parametrizada por opções com *defaults* seguros.

### O que NÃO deve migrar (permanece no `KinkConsentManager.Core`)
- Entidades de negócio, agregados, repositórios e serviços específicos (`UserKinkChecklistService`, `UserKinkProfileService`, `SharedChecklist*`, catálogos de kinks e schemas JSON de payload).
- Handlers CQRS específicos dos casos de uso do aplicativo (embora passem a consumir os serviços genéricos providos pelo SDK).

---

## 2. Visão Arquitetural da Consolidação no SDK

```mermaid
flowchart TB
    subgraph KCM["KinkConsentManager (Aplicação Consumidora)"]
        API["Controllers Finos (1 Service: IApplicationDispatcher)"]
        CQRS["Handlers CQRS & Regras de Domínio (Perfis, Checklists, Contas)"]
        API --> CQRS
    end

    subgraph SDK["SmartCoreHub.Core.SDK (Blocos Transversais Promovidos)"]
        SEC_HTTP["Service.API.Security & Middleware<br/>(AuthCookieService, Cors AllowCredentials, ApiSecurityHeaders, RateLimiting)"]
        CRYPTO["Service.Security & Domain.Security<br/>(VersionedKeyProvider, EnvelopePayloadCipher, IdentifierHasher, EmailHashHelper, TokenGenerators)"]
        DATA["Infrastructure.Data.PostgreSql<br/>(ConnectionStringNormalizer, PoolingHelper, MigrationHistoryProtection, UniqueViolationHelper)"]
        OBS_JOBS["Infrastructure.Logging, Jobs & Notifications<br/>(SensitiveDataRedactionEnricher, AntiStampedeJobScheduler, NullNotificationDispatchClient, LocalizedResponseBuilder)"]
    end

    CQRS --> SEC_HTTP
    CQRS --> CRYPTO
    CQRS --> DATA
    CQRS --> OBS_JOBS
```

---

## 3. Matriz Executiva de Candidatos e Priorização

| # | Módulo / Classe Atual | Categoria | Acoplamento Atual ao KCM | Esforço de Generalização | Onda Sugerida no SDK |
| :-: | :--- | :--- | :---: | :---: | :---: |
| **01** | `AuthCookieService` + `IAuthCookieService` + `AuthCookieOptions` | A. HTTP & Sessão | Baixo (2 DTOs de Login) | Baixo | **Onda 1 (Alta)** |
| **02** | `KcmCorsExtensions` (evolução de `CorsHostingOptions` / `AddCustomCors`) | A. HTTP & Sessão | Zero | Baixo | **Onda 1 (Alta)** |
| **03** | `ApiSecurityHeadersMiddleware` + bloqueio de Swagger/OpenAPI em Prod | A. HTTP & Sessão | Baixo (1 prefixo de rota) | Baixo | **Onda 1 (Alta)** |
| **04** | `ApiRateLimitingExtensions` + `ApiRateLimitingOptions` (`Retry-After`) | A. HTTP & Sessão | Baixo (`enum` de políticas) | Baixo | **Onda 1 (Alta)** |
| **05** | Bugfix upstream em `MapDatabaseReadiness` (`ExecuteAsync(httpContext)`) | C. Dados & Health | Zero (correção de bug do SDK) | Mínimo | **Onda 1 (Crítica)** |
| **06** | `PostgreSqlConnectionStringNormalizer` | C. Dados & PostgreSQL | Zero | Zero (Pronto) | **Onda 1 (Alta)** |
| **07** | `PostgreSqlConnectionPoolingHelper` + `PostgreSqlPoolingDefaults` | C. Dados & PostgreSQL | Zero (já marcado p/ SDK) | Zero (Pronto) | **Onda 1 (Alta)** |
| **08** | `MigrationHistoryProtectionExtensions` + `ProtectMigrationsHistoryRoutineDefinition` | C. Dados & PostgreSQL | Mínimo (nome do schema default) | Baixo | **Onda 2 (Média)** |
| **09** | `PostgresUniqueViolationHelper` (SQLSTATE `23505`) | C. Dados & PostgreSQL | Zero | Zero (Pronto) | **Onda 2 (Média)** |
| **10** | `IVersionedKeyProvider` + `ConfigurationVersionedKeyProvider` + `KcmCryptoOptions` | B. Criptografia & LGPD | Mínimo (nome da seção `"KcmCrypto"`) | Baixo | **Onda 2 (Alta)** |
| **11** | `EnvelopePayloadCipher` + `PayloadContext` + `PayloadUnreadableException` | B. Criptografia & LGPD | Baixo (prefixo `"KCM1:"` e AAD) | Médio | **Onda 2 (Alta)** |
| **12** | `IIdentifierHasher` + `IdentifierHasher` + `EmailHashHelper` | B. Criptografia & LGPD | Zero (usa `Email` do próprio SDK) | Zero (Pronto) | **Onda 2 (Alta)** |
| **13** | `ActivationTokenGenerator` + `TemporaryPasswordGenerator` + Hash de Refresh Token | B. Criptografia & Auth | Zero | Zero (Pronto) | **Onda 2 (Média)** |
| **14** | `SensitiveDataRedactionEnricher` (Serilog `ILogEventEnricher`) | D. Observabilidade | Baixo (regex de rota/cookie) | Baixo | **Onda 2 (Alta)** |
| **15** | `NullNotificationDispatchClient` + `EmailExpirationFormatter` | D. Notificações | Zero (implementa interface do SDK) | Zero (Pronto) | **Onda 3 (Média)** |
| **16** | `RefreshTokenCleanupScheduler` + `RefreshTokenCleanupBackgroundService` | D. Jobs Serverless/PaaS | Baixo (`IRefreshTokenRepository`) | Médio | **Onda 3 (Média)** |
| **17** | `LocalizedResponseBuilder` | D. Aplicação & Respostas | Zero (usa serviços do SDK) | Baixo | **Onda 3 (Média)** |
| **18** | Padrão Base `MapperlySmartCoreHubMapperAdapter` | D. Mapeamento | Baixo (métodos de domínio) | Baixo | **Onda 3 (Baixa)** |

---

## 4. Detalhamento Técnico por Categoria

### Categoria A — Segurança HTTP, Sessão Stateless (`HttpOnly`), CORS, Headers e Rate Limiting

#### A.1. Gerenciamento de Cookie `HttpOnly` de Refresh Token (`AuthCookieService`)
- **Arquivos atuais:**
  - [AuthCookieOptions.cs](file:///c:/git/kinkconsentmanager/backend/Core/KinkConsentManager.Core/Domain/Options/AuthCookieOptions.cs)
  - [IAuthCookieService.cs](file:///c:/git/kinkconsentmanager/backend/Core/KinkConsentManager.Core/Service/API/Security/IAuthCookieService.cs)
  - [AuthCookieService.cs](file:///c:/git/kinkconsentmanager/backend/Core/KinkConsentManager.Core/Service/API/Security/AuthCookieService.cs) *(já anotado com `WARNING: MIGRATE TO SmartCoreHub.Core.SDK`)*
- **Responsabilidade atual:** Emite, lê e expira o cookie `HttpOnly` + `Secure` + `SameSite` contendo o `RefreshToken` diretamente via `IHttpContextAccessor` (permitindo *Thin Controllers* que injetam apenas `IApplicationDispatcher`), além de sanitizar DTOs de resposta para não vazar o refresh token no body JSON quando `IncludeRefreshTokenInResponseBody = false` e suportar modo híbrido por header/body para clientes mobile/CLI (`AllowRequestBodyFallback`).
- **Por que migrar:** Qualquer API do ecossistema `SmartCoreHub` hospedada em múltiplos contêineres (Azure App Service, AKS, Container Apps) com SPA Angular/React precisa exatamente deste mecanismo stateless para proteger refresh tokens contra XSS sem depender de sessão em memória da máquina.
- **Ajustes para desacoplamento:**
  1. Alterar `DefaultCookieName` em `AuthCookieOptions` de `"kcm_refresh_token"` para `"sch_refresh_token"` (mantendo override via `appsettings.json` em `AuthCookie:CookieName = "kcm_refresh_token"` para retrocompatibilidade).
  2. Substituir os métodos acoplados a `LoginResponseDto` e `ExternalLoginResponseDto` por um contrato genérico no SDK, por exemplo:
     ```csharp
     public interface ISanitizeRefreshTokenResponse<TSelf>
     {
         string RefreshToken { get; }
         DateTime RefreshTokenExpiresAtUtc { get; }
         TSelf WithoutRefreshToken();
     }
     ```
     Assim, `ApplySessionCookieAndSanitize<TResponse>(ServiceResponse<TResponse> response)` funcionará para login local, OAuth externo ou qualquer fluxo futuro.
- **Namespace destino sugerido:** `SmartCoreHub.Core.SDK.Service.API.Security` (`AddSmartCoreHubAuthCookies(IConfiguration)`).

---

#### A.2. Evolução do CORS do SDK para Suportar `AllowCredentials` e *Fail-Closed* (`KcmCorsExtensions`)
- **Arquivo atual:**
  - [KcmCorsExtensions.cs](file:///c:/git/kinkconsentmanager/backend/Core/KinkConsentManager.Core/Service/API/DI/KcmCorsExtensions.cs)
- **Por que precisou existir fora do SDK:** O `CorsExtensions.AddCustomCors` atual do `SmartCoreHub.Core.SDK` (`CorsHostingOptions`) não expõe `AllowCredentials` e faz fallback para `AllowAnyOrigin()` (`Access-Control-Allow-Origin: *`) quando `AllowedHosts == "*"`. Pela especificação Fetch/CORS dos navegadores, respostas com wildcard `*` bloqueiam o envio/recebimento de cookies `HttpOnly` quando o frontend usa `withCredentials: true`.
- **Ajustes para migração ao SDK:**
  1. Estender `CorsHostingOptions` no SDK com:
     - `bool AllowCredentials { get; init; }`
     - `bool FailClosedWhenOriginsEmpty { get; init; } = true`
     - Normalização automática de origens (`Trim().TrimEnd('/')`) e inclusão opcional de `"Retry-After"` em `ExposedHeaders`.
  2. Quando `AllowCredentials == true`, configurar `policy.WithOrigins(origins).AllowCredentials()` e jamais cair em `AllowAnyOrigin()`, emitindo log de alerta (*fail-closed*) caso nenhuma origem explícita esteja configurada.
  3. Após a evolução no SDK, `KcmCorsExtensions.cs` pode ser **100% removido** do `KinkConsentManager`, voltando a usar apenas `builder.Services.AddCustomCors(...)`.

---

#### A.3. Hardening de Security Headers para APIs REST e Bloqueio de Docs em Produção (`ApiSecurityHeadersMiddleware`)
- **Arquivos atuais:**
  - [ApiSecurityHeadersMiddleware.cs](file:///c:/git/kinkconsentmanager/backend/Core/KinkConsentManager.Core/Service/API/Middleware/ApiSecurityHeadersMiddleware.cs)
  - [WebApplicationExtensions.cs](file:///c:/git/kinkconsentmanager/backend/Core/KinkConsentManager.Core/Service/API/DI/WebApplicationExtensions.cs#L47-L91) (`BlockApiDocumentationInProduction`)
- **Responsabilidade atual:**
  - Injeta `Permissions-Policy` restritiva (desabilitando câmera, microfone, geolocalização, USB, pagamento, etc.);
  - Injeta `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'` em respostas da API (preservando rotas de UI de documentação como `/swagger`, `/scalar`, `/openapi` apenas fora de `Production`);
  - Bloqueia com `HTTP 404` e `Cache-Control: no-store` qualquer rota de documentação (`/swagger`, `/openapi`, `/scalar`, `/redoc`, `/rapidoc`) quando `env.IsProduction()`;
  - Aplica cabeçalhos anti-cache e anti-indexação (`Cache-Control: no-store, no-cache, max-age=0`, `Pragma: no-cache`, `Referrer-Policy: no-referrer`, `X-Robots-Tag: noindex, nofollow`) em prefixos de rotas sensíveis.
- **Ajustes para desacoplamento:**
  - Criar `ApiSecurityHeadersOptions` no SDK contendo `IReadOnlyList<string> SensitiveNoStoreRoutePrefixes` (substituindo a constante `SharedChecklistRoutePrefix = "/api/v1/shared-checklists"`) e `bool BlockDocumentationRoutesInProduction { get; set; } = true`.
- **Namespace destino sugerido:** `SmartCoreHub.Core.SDK.Service.API.Middleware`.

---

#### A.4. Rate Limiting Nomeado por IP com `Retry-After` RFC-Compliant (`ApiRateLimitingExtensions`)
- **Arquivos atuais:**
  - [ApiRateLimitingOptions.cs](file:///c:/git/kinkconsentmanager/backend/Core/KinkConsentManager.Core/Domain/Options/ApiRateLimitingOptions.cs)
  - [ApiRateLimitingExtensions.cs](file:///c:/git/kinkconsentmanager/backend/Core/KinkConsentManager.Core/Service/API/DI/ApiRateLimitingExtensions.cs)
- **Responsabilidade atual:** Registra políticas nomeadas de `FixedWindowRateLimiter` particionadas por endereço IP do cliente (`RemoteIpAddress`), configuráveis via `appsettings.json` (com flag `Enabled` por política para *kill-switch* operacional sem redeploy) e `PostConfigure<RateLimiterOptions>` que garante `HTTP 429 Too Many Requests` acompanhado do header `Retry-After` em segundos inteiros.
- **Ajustes para desacoplamento:**
  - Substituir o enum fixo `ApiRateLimitPolicyType` (`Auth`, `SharedPublic`) por registro baseado em dicionário de políticas nomeadas (`IDictionary<string, EndpointRateLimitPolicyOptions>`) ou método genérico `AddSmartCoreHubNamedRateLimiting(IConfiguration, params NamedRateLimitPolicyDescriptor[] defaults)`.
- **Namespace destino sugerido:** `SmartCoreHub.Core.SDK.Service.API.RateLimiting`.

---

### Categoria B — Criptografia Aplicada, Envelope Encryption, Blind Index (LGPD/GDPR) e Tokens

#### B.1. Key Ring Simétrico Versionado com HKDF e Key Wrapping (`IVersionedKeyProvider` + `ConfigurationVersionedKeyProvider`)
- **Arquivos atuais:**
  - [KeyKind.cs](file:///c:/git/kinkconsentmanager/backend/Core/KinkConsentManager.Core/Domain/Security/KeyKind.cs)
  - [KcmCryptoOptions.cs](file:///c:/git/kinkconsentmanager/backend/Core/KinkConsentManager.Core/Domain/Security/KcmCryptoOptions.cs)
  - [IVersionedKeyProvider.cs](file:///c:/git/kinkconsentmanager/backend/Core/KinkConsentManager.Core/Domain/Security/IVersionedKeyProvider.cs)
  - [ConfigurationVersionedKeyProvider.cs](file:///c:/git/kinkconsentmanager/backend/Core/KinkConsentManager.Core/Service/Security/ConfigurationVersionedKeyProvider.cs)
  - [KcmCryptoExtensions.cs](file:///c:/git/kinkconsentmanager/backend/Core/KinkConsentManager.Core/Service/API/DI/KcmCryptoExtensions.cs)
- **Responsabilidade atual:** Gerencia múltiplos *key rings* versionados (`CurrentVersion` + mapa `Keys` em Base64 com validação `>= 32 bytes` no startup), derivação de subchaves por finalidade via `HKDF-SHA256` (`DerivePepperKey`) e embrulhamento autenticado de DEKs via `AES-256-GCM` (`WrapDek` / `UnwrapDek` com limpeza de memória via `CryptographicOperations.ZeroMemory`). A abstração `IVersionedKeyProvider` já foi desenhada para permitir troca transparente por Azure Key Vault / AWS KMS.
- **Ajustes para desacoplamento:**
  - Renomear `KcmCryptoOptions` para `CryptoKeyRingOptions` (permitindo informar o `ConfigurationSectionName`, com suporte a `"Crypto"` por padrão e `"KcmCrypto"` por override).
- **Namespace destino sugerido:** `SmartCoreHub.Core.SDK.Domain.Security` e `SmartCoreHub.Core.SDK.Service.Security`.

---

#### B.2. Cifragem Autenticada em Envelope com Compressão Zstd (`EnvelopePayloadCipher`)
- **Arquivos atuais:**
  - [PayloadContext.cs](file:///c:/git/kinkconsentmanager/backend/Core/KinkConsentManager.Core/Domain/Security/PayloadContext.cs)
  - [PayloadUnreadableException.cs](file:///c:/git/kinkconsentmanager/backend/Core/KinkConsentManager.Core/Domain/Security/PayloadUnreadableException.cs)
  - [EnvelopePayloadCipher.cs](file:///c:/git/kinkconsentmanager/backend/Core/KinkConsentManager.Core/Service/Security/EnvelopePayloadCipher.cs)
- **Responsabilidade atual:** Implementa *Envelope Encryption* por registro (DEK aleatória de 32 bytes por gravação + *Key Wrapping* via `IVersionedKeyProvider` + `AES-256-GCM` com *Associated Authenticated Data* / AAD amarrando tipo, ID do registro e ID do dono + compressão prévia opcional via `ICompressionService` já pertencente ao `SmartCoreHub.Core.SDK`). Também suporta leitura transparente de payloads legados em texto plano durante janelas de migração gradual.
- **Ajustes para desacoplamento:**
  - Tornar o prefixo mágico do envelope configurável em opções (`EnvelopePrefix`, ex.: padrão `"SCH1:"`, configurável para `"KCM1:"` no `KinkConsentManager` para 100% de compatibilidade binária com dados já gravados).
  - Generalizar `PayloadContext` para aceitar qualquer `kind` textual ou implementar uma interface `IEnvelopeAadContext`.
- **Namespace destino sugerido:** `SmartCoreHub.Core.SDK.Service.Security`.

---

#### B.3. Blind Index com Pepper Versionado (`IdentifierHasher`) e Hash Determinístico de E-mail (`EmailHashHelper`)
- **Arquivos atuais:**
  - [IIdentifierHasher.cs](file:///c:/git/kinkconsentmanager/backend/Core/KinkConsentManager.Core/Domain/Security/IIdentifierHasher.cs)
  - [IdentifierHasher.cs](file:///c:/git/kinkconsentmanager/backend/Core/KinkConsentManager.Core/Service/Security/IdentifierHasher.cs)
  - [EmailHashHelper.cs](file:///c:/git/kinkconsentmanager/backend/Core/KinkConsentManager.Core/Domain/Security/EmailHashHelper.cs)
- **Responsabilidade atual:**
  - `IdentifierHasher`: gera e valida em tempo constante (`FixedTimeEquals`) *blind indexes* LGPD/GDPR no formato `v{version}:{hex}` usando `HMAC-SHA256` com chave derivada por finalidade (`purpose`) via `IVersionedKeyProvider`, suportando rotação de Pepper (`Verify` testa a versão embutida no hash sem invalidar registros antigos).
  - `EmailHashHelper`: calcula e compara em tempo constante hashes SHA-256 sobre o Value Object `SmartCoreHub.Core.SDK.Domain.ValueObjects.Email`.
- **Ajustes para desacoplamento:** **Zero.** Ambas as classes já são 100% genéricas e `EmailHashHelper` já referencia exclusivamente o Value Object `Email` do próprio SDK.
- **Namespace destino sugerido:** `SmartCoreHub.Core.SDK.Domain.Security` / `SmartCoreHub.Core.SDK.Service.Security`.

---

#### B.4. Geradores Criptográficos de Tokens Opacos e Senhas Temporárias (`ActivationTokenGenerator`, `TemporaryPasswordGenerator`, Refresh Token Hashing)
- **Arquivos atuais:**
  - [ActivationTokenGenerator.cs](file:///c:/git/kinkconsentmanager/backend/Core/KinkConsentManager.Core/Service/Security/ActivationTokenGenerator.cs)
  - [TemporaryPasswordGenerator.cs](file:///c:/git/kinkconsentmanager/backend/Core/KinkConsentManager.Core/Service/Security/TemporaryPasswordGenerator.cs)
  - [JwtTokenService.cs](file:///c:/git/kinkconsentmanager/backend/Core/KinkConsentManager.Core/Service/Security/JwtTokenService.cs) (`GenerateSecureRefreshToken`, `ComputeTokenHash` e emissão de JWT sem PII de e-mail)
- **Responsabilidade atual:**
  - `ActivationTokenGenerator` (pode ser renomeado no SDK para `OpaqueTokenGenerator`): gera par `(RawToken Base64URL 256-bit, TokenHash SHA-256 Hex)` pronto para ativação de conta, reset de senha, *magic links* ou *API keys* (onde apenas o hash é salvo no banco).
  - `TemporaryPasswordGenerator`: gera senhas aleatórias via `RandomNumberGenerator` garantindo maiúscula, minúscula, dígito e caractere especial sobre alfabeto sem caracteres ambíguos (`0/O/1/l/I`) + embaralhamento criptográfico Fisher-Yates.
- **Ajustes para desacoplamento:** **Zero** (apenas renomear `ActivationTokenGenerator` para um nome de propósito geral como `OpaqueTokenGenerator`, mantendo alias ou método dedicado para ativação).
- **Namespace destino sugerido:** `SmartCoreHub.Core.SDK.Service.Security`.

---

### Categoria C — Persistência PostgreSQL / EF Core, Pooling, Rotinas e Health Probes

#### C.1. Correção Upstream Crítica no Health Probe do SDK (`MapDatabaseReadiness`)
- **Arquivo atual com workaround documentado:**
  - [WebApplicationExtensions.cs](file:///c:/git/kinkconsentmanager/backend/Core/KinkConsentManager.Core/Service/API/DI/WebApplicationExtensions.cs#L92-L111) (`MapDatabaseReadinessProbe`)
- **Problema identificado no SDK atual (`20261206.2346.0`+):** O método `MapDatabaseReadiness` do SDK registra um delegate `(HttpContext ctx) => { ... return Results.Json(...); }` que o ASP.NET Core resolve como `RequestDelegate` (`Task (HttpContext)`), descartando silenciosamente o `IResult` retornado e respondendo `HTTP 200 OK` com corpo vazio mesmo quando o banco está indisponível (deveria responder `HTTP 503 Service Unavailable`).
- **Ação no SDK:** Corrigir `MapDatabaseReadiness` no `SmartCoreHub.Core.SDK` para executar `await result.ExecuteAsync(httpContext)` (ou usar `MapGet` tipado retornando `IResult`), eliminando a necessidade de `MapDatabaseReadinessProbe` nos projetos consumidores.

---

#### C.2. Normalizador de URI PostgreSQL (`PostgreSqlConnectionStringNormalizer`) e Helper de Connection Pooling (`PostgreSqlConnectionPoolingHelper`)
- **Arquivos atuais:**
  - [PostgreSqlConnectionStringNormalizer.cs](file:///c:/git/kinkconsentmanager/backend/Core/KinkConsentManager.Core/Infrastructure/Data/PostgreSqlConnectionStringNormalizer.cs)
  - [PostgreSqlConnectionPoolingHelper.cs](file:///c:/git/kinkconsentmanager/backend/Core/KinkConsentManager.Core/Infrastructure/Data/PostgreSqlConnectionPoolingHelper.cs) *(já documentado no código-fonte: "Projetado para futura promoção direta ao SmartCoreHub.Core.SDK")*
- **Responsabilidade atual:**
  - `PostgreSqlConnectionStringNormalizer`: converte URLs `postgres://` e `postgresql://` (padrão de provedores cloud como Supabase, Neon, Railway, Render, Heroku) em connection strings chave-valor válidas do `NpgsqlConnectionStringBuilder`, aplicando `SslMode.Require` automaticamente para hosts remotos e interpretando query strings (`sslmode`, `pooling`, `timeout`, `connect_timeout`).
  - `PostgreSqlConnectionPoolingHelper`: aplica *defaults* resilientes de pool Npgsql (`Minimum Pool Size`, `Maximum Pool Size`, `Connection Idle Lifetime`, `Connection Pruning Interval`, `Timeout`, `Command Timeout`, `Connection Lifetime`) sem sobrescrever parâmetros explicitamente customizados na connection string.
- **Ajustes para desacoplamento:** **Zero.** Prontos para cópia direta ao pacote PostgreSQL/Data do SDK.
- **Namespace destino sugerido:** `SmartCoreHub.Core.SDK.Infrastructure.Data.PostgreSql`.

---

#### C.3. Proteção da Tabela `__EFMigrationsHistory` (`MigrationHistoryProtectionExtensions`) e Detecção de Unique Constraint (`PostgresUniqueViolationHelper`)
- **Arquivos atuais:**
  - [MigrationHistoryProtectionExtensions.cs](file:///c:/git/kinkconsentmanager/backend/Core/KinkConsentManager.Core/Service/API/DI/MigrationHistoryProtectionExtensions.cs) *(já documentado: "Projetado para futura promoção direta ao SmartCoreHub.Core.SDK")*
  - [IMigrationHistoryProtectionAdapter.cs](file:///c:/git/kinkconsentmanager/backend/Core/KinkConsentManager.Core/Infrastructure/Data/Configurations/Routines/IMigrationHistoryProtectionAdapter.cs)
  - [MigrationHistoryProtectionAdapter.cs](file:///c:/git/kinkconsentmanager/backend/Core/KinkConsentManager.Core/Infrastructure/Data/Configurations/Routines/MigrationHistoryProtectionAdapter.cs)
  - [MigrationHistoryProtectionOptions.cs](file:///c:/git/kinkconsentmanager/backend/Core/KinkConsentManager.Core/Infrastructure/Data/Configurations/Routines/MigrationHistoryProtectionOptions.cs)
  - [ProtectMigrationsHistoryRoutineDefinition.cs](file:///c:/git/kinkconsentmanager/backend/Core/KinkConsentManager.Core/Infrastructure/Data/Configurations/Routines/ProtectMigrationsHistoryRoutineDefinition.cs)
  - [PostgresUniqueViolationHelper.cs](file:///c:/git/kinkconsentmanager/backend/Core/KinkConsentManager.Core/Service/Services/PostgresUniqueViolationHelper.cs)
- **Responsabilidade atual:**
  - `MigrationHistoryProtection*`: integra-se à infraestrutura `IDatabaseRoutineDefinition` já existente no `SmartCoreHub.Core.SDK` para proteger a tabela `__EFMigrationsHistory` contra `DELETE`/`TRUNCATE` acidentais em banco compartilhado.
  - `PostgresUniqueViolationHelper`: percorre a cadeia de `InnerException` de um `DbUpdateException` para detectar de forma limpa violações de unicidade do PostgreSQL (`PostgresException.SqlState == "23505"`) com filtro opcional por `ConstraintName`, essencial para tratamento determinístico de *race conditions*.
- **Ajustes para desacoplamento:**
  - Em `MigrationHistoryProtectionOptions`, receber `DefaultSchema` por parâmetro no método de extensão `AddMigrationHistoryProtection(IConfiguration, string defaultSchema = "public")` em vez de referenciar `KinkConsentManagerDbContext.DefaultSchema`.
- **Namespace destino sugerido:** `SmartCoreHub.Core.SDK.Infrastructure.Data.PostgreSql`.

---

### Categoria D — Observabilidade (LGPD), Jobs Anti-Stampede, Notificações e Respostas Localizadas

#### D.1. Enriquecedor Serilog de Redação Recursiva de Dados Sensíveis (`SensitiveDataRedactionEnricher`)
- **Arquivo atual:**
  - [SensitiveDataRedactionEnricher.cs](file:///c:/git/kinkconsentmanager/backend/Core/KinkConsentManager.Core/Infrastructure/Logging/SensitiveDataRedactionEnricher.cs)
- **Responsabilidade atual:** Implementa `ILogEventEnricher` do Serilog percorrendo recursivamente `ScalarValue`, `StructureValue`, `DictionaryValue` e `SequenceValue` para mascarar propriedades sensíveis (`Email`, `RecipientEmail`, `Login`, `Subject`, `RefreshToken`, `Cookie`, `Set-Cookie`, etc.) e higienizar texto livre via expressões regulares (como tokens em URLs e pares `cookie=valor`).
- **Ajustes para desacoplamento:**
  - Criar `SensitiveLogRedactionOptions` no SDK contendo o conjunto padrão de propriedades PII/Auth (`Email`, `Password`, `Token`, `RefreshToken`, `Authorization`, `Cookie`, `Set-Cookie`, `Secret`, `Subject`) e coleções extensíveis `AdditionalSensitivePropertyNames` e `AdditionalTextRedactionRegexes`, permitindo que cada API adicione seus nomes de cookies ou rotas públicas com 1 linha no `Program.cs`.
- **Namespace destino sugerido:** `SmartCoreHub.Core.SDK.Infrastructure.Logging`.

---

#### D.2. Agendador Fire-and-Forget Anti-Stampede + `BackgroundService` Ocioso para PaaS (`RefreshTokenCleanupScheduler` / `RefreshTokenCleanupBackgroundService`)
- **Arquivos atuais:**
  - [RefreshTokenCleanupOptions.cs](file:///c:/git/kinkconsentmanager/backend/Core/KinkConsentManager.Core/Infrastructure/Jobs/RefreshTokenCleanupOptions.cs)
  - [RefreshTokenCleanupScheduler.cs](file:///c:/git/kinkconsentmanager/backend/Core/KinkConsentManager.Core/Infrastructure/Jobs/RefreshTokenCleanupScheduler.cs)
  - [RefreshTokenCleanupBackgroundService.cs](file:///c:/git/kinkconsentmanager/backend/Core/KinkConsentManager.Core/Infrastructure/Jobs/RefreshTokenCleanupBackgroundService.cs)
- **Responsabilidade atual:** Resolve um problema clássico de hospedagem em Azure App Service (planos compartilhados/B1) e Container Apps *scale-to-zero*: permite desativar loops contínuos de `BackgroundService` (`HostedService:Enabled = false` mantendo o worker em espera fria sem consumir CPU/conexões SQL) e disparar limpezas oportunistas *fire-and-forget* em background com controle rigoroso de concorrência (`Interlocked.CompareExchange`, `Lock`, *cooldown* `MinIntervalMinutes` anti-stampede e escopo DI próprio via `IServiceScopeFactory`).
- **Ajustes para desacoplamento:**
  - Extrair o motor genérico `ThrottledBackgroundJobTrigger<TJob>` (`ITriggerableBackgroundJob`) e `ConfigurablePeriodicBackgroundService<TJob>` para o SDK, permitindo reutilizá-lo para limpeza de refresh tokens, expiração de links temporários, expurgo de outbox ou limpeza de caches em qualquer microsserviço.
- **Namespace destino sugerido:** `SmartCoreHub.Core.SDK.Infrastructure.Jobs`.

---

#### D.3. Fallback Resiliente de Notificações (`NullNotificationDispatchClient`) e Formatador Localizado de Expiração (`EmailExpirationFormatter`)
- **Arquivos atuais:**
  - [NullNotificationDispatchClient.cs](file:///c:/git/kinkconsentmanager/backend/Core/KinkConsentManager.Core/Service/Notifications/NullNotificationDispatchClient.cs)
  - [AccountNotificationExtensions.cs](file:///c:/git/kinkconsentmanager/backend/Core/KinkConsentManager.Core/Service/API/DI/AccountNotificationExtensions.cs)
  - [EmailExpirationFormatter.cs](file:///c:/git/kinkconsentmanager/backend/Core/KinkConsentManager.Core/Service/Notifications/EmailExpirationFormatter.cs)
- **Responsabilidade atual:**
  - `NullNotificationDispatchClient`: implementa o padrão *Null Object* para a interface `INotificationDispatchClient` do próprio `SmartCoreHub.Core.SDK`, retornando falha controlada (`HTTP 503`, `Notification.Dispatch.NotConfigured`) e log estruturado quando `BaseUrl` não está configurada em ambientes locais/CI, evitando falha de DI na subida da API.
  - `EmailExpirationFormatter`: formata durações em minutos para textos amigáveis localizados (`pt`, `en`, `es`, ex.: `"15 minutos"`, `"2 hours"`, `"1 hour and 30 minutes"`, `"7 dias"`).
- **Ajustes para desacoplamento:** **Zero.** `NullNotificationDispatchClient` pode ser incorporado diretamente ao `AddSmartCoreHubNotificationDispatch` do SDK através de uma flag `UseNullClientWhenUnconfigured = true`.
- **Namespace destino sugerido:** `SmartCoreHub.Core.SDK.Client.Notifications` e `SmartCoreHub.Core.SDK.Service.Localization`.

---

#### D.4. Construtor Fluente de Respostas Localizadas (`LocalizedResponseBuilder`) e Base Adapter para `Riok.Mapperly`
- **Arquivos atuais:**
  - [LocalizedResponseBuilder.cs](file:///c:/git/kinkconsentmanager/backend/Core/KinkConsentManager.Core/Service/Services/LocalizedResponseBuilder.cs)
  - [MapperlySmartCoreHubMapperAdapter.cs](file:///c:/git/kinkconsentmanager/backend/Core/KinkConsentManager.Core/Service/Mappings/MapperlySmartCoreHubMapperAdapter.cs)
- **Responsabilidade atual:**
  - `LocalizedResponseBuilder`: unifica `ServiceResponse<T>`, `IValidationMessageService`, `IErrorGetLocalizationService` e `FluentValidationErrorMappingHelper` (todos tipos nativos do `SmartCoreHub.Core.SDK`) em métodos concisos (`Ok`, `Fail`, `Unauthorized` 401, `ValidationAsync`, `Unexpected` 500), eliminando dezenas de linhas repetitivas em cada Application Service / Handler CQRS.
  - `MapperlySmartCoreHubMapperAdapter`: estrutura o padrão *compile-time source-generated* com `Riok.Mapperly` (Apache-2.0, zero reflection e alta performance) plugado na interface `ISmartCoreHubMapper` do SDK.
- **Ajustes para desacoplamento:**
  - `LocalizedResponseBuilder` pode ser promovido diretamente ao SDK como `ILocalizedResponseBuilder` / `LocalizedResponseBuilder`.
  - Para o Mapperly, o SDK pode fornecer uma classe base abstrata `SmartCoreHubMapperBase` que padroniza validação de nulos, mapeamento de coleções (`MapList<TSource, TDestination>`) e mensagens claras para pares não registrados.
- **Namespace destino sugerido:** `SmartCoreHub.Core.SDK.Service.Responses` e `SmartCoreHub.Core.SDK.Service.Mappings`.

---

## 5. Roteiro Recomendado de Migração (Sem *Breaking Changes*)

Para migrar esses componentes com risco zero de regressão nos projetos consumidores:

1. **Fase 1 — Publicação Aditiva no `SmartCoreHub.Core.SDK`:**
   - Portar primeiro os módulos da **Onda 1** (`AuthCookieService`, `CorsHostingOptions.AllowCredentials`, `ApiSecurityHeadersMiddleware`, `ApiRateLimitingExtensions`, `PostgreSqlConnectionStringNormalizer`, `PostgreSqlConnectionPoolingHelper` e o bugfix de `MapDatabaseReadiness`) com cobertura unitária NUnit no repositório do SDK.
   - Publicar nova versão do pacote NuGet `SmartCoreHub.Core.SDK`.

2. **Fase 2 — Substituição Gradual no `KinkConsentManager`:**
   - Atualizar a versão do `SmartCoreHub.Core.SDK` em `Directory.Packages.props` / `.csproj`.
   - Trocar os registros em `WebApplicationBuilderServicesConfigure.cs` e `WebApplicationExtensions.cs` pelas extensões oficiais do SDK, mantendo os valores atuais no `appsettings.json` (ex.: `CookieName = "kcm_refresh_token"`, `EnvelopePrefix = "KCM1:"`, `Section = "KcmCrypto"`) para preservar compatibilidade total com sessões ativas e dados já cifrados no banco.
   - Remover as classes locais duplicadas do `KinkConsentManager.Core`.

3. **Fase 3 — Validação Automatizada:**
   - Executar `dotnet build -c Release` e `dotnet test -c Release` (`KinkConsentManager.Core.Tests` + `KinkConsentManager.API.Tests`), além da validação de qualidade estática no SonarCloud, garantindo 0 warnings, 0 *code smells* e manutenção dos fluxos E2E de cookies `HttpOnly`, criptografia de envelope e resiliência PostgreSQL.
