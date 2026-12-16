# Catálogo de migração do backend do KinkConsentManager para o `SmartCoreHub.Core.SDK`

> **Escopo:** somente backend (`backend/Core/KinkConsentManager.Core` e `backend/APIs/KinkConsentManager.API`). Frontend, landing page e SDKs TypeScript ficam fora.
>
> **Revisão:** 16/12/2026. Substitui o levantamento de 13/12/2026.
>
> **Bases comparadas:**
> - KinkConsentManager no commit `1973f63`, consumindo o pacote `SmartCoreHub.Core.SDK` **20261207.2357.0** (`backend/Directory.Packages.props`).
> - Código-fonte do SDK em `C:\git\SmartCoreHub\backend\Core\SmartCoreHub.Core.SDK` (último commit `700fe3db`, 07/12/2026).

---

## 1. Resumo

| Situação | Itens | Marcador no código | O que fazer |
| :--- | :-: | :-: | :--- |
| Já existe no SDK publicado | 2 (7 tipos) | `KCMSDK001` | Trocar no KCM pelo tipo do SDK e apagar a cópia local. Não depende de nova versão do SDK. |
| Pode migrar sem ajuste de código | 9 | `KCMSDK002` | Copiar para o SDK, trocar namespace, publicar. |
| Pode migrar com generalização | 12 | `KCMSDK002` | Tirar nomes e constantes do KCM (via `IOptions<T>` ou parâmetro) antes de copiar. |
| Correção de bug do SDK | 1 | `KCMSDK002` | Corrigir `MapDatabaseReadiness` no SDK. O bug **continua no código-fonte atual**. |
| Fica no KCM | — | sem marcador | Regras de negócio, DTOs, repositórios e handlers do produto. |

São **63 atributos `[Obsolete]` em 48 arquivos**: 7 com `KCMSDK001` e 56 com `KCMSDK002`.

### O que mudou desde o levantamento anterior

1. **Três itens já foram absorvidos pelo SDK** e estão no pacote 20261207.2357.0 que o KCM usa. As cópias locais viraram duplicatas:
   - `PostgreSqlConnectionPoolingHelper` e `PostgreSqlPoolingDefaults` → `SmartCoreHub.Core.SDK.Infrastructure.Data.PostgreSqlConnectionPoolingHelper` e `PostgreSqlPoolingDefaultsOptions` (mesma lógica e mesmos defaults).
   - `MigrationHistoryProtection*` (5 arquivos) → `SmartCoreHub.Core.SDK.Infrastructure.Data.Configurations.Routines` e `...Data.DependencyInjection`. A versão do SDK ainda valida o nome do schema e da tabela com regex (`^[A-Za-z0-9_]+$`), o que a versão do KCM não faz.
2. **O bug do `/ready` continua no SDK.** O código atual de `DatabaseReadinessExtensions.MapDatabaseReadiness` usa `async (HttpContext httpContext) => await ResolveReadinessAsync<TContext>(...)`. Esse lambda casa com a sobrecarga `MapGet(string, RequestDelegate)` e o `IResult` é descartado, então a resposta é `200` vazia mesmo com o banco fora. O workaround do KCM (`MapDatabaseReadinessProbe`) continua necessário.
3. **O SDK ganhou versões parciais de quatro itens.** Elas ainda não substituem as do KCM:
   - CORS: `AddCustomCors` só aplica `AllowCredentials()` quando `AllowedHosts == "Private"` fora de Development. Nos outros casos cai em `AllowAnyOrigin()`. Não normaliza origens nem expõe `Retry-After`.
   - Headers: `SecurityHeadersMiddleware` cobre `nosniff`, `X-Frame-Options`, `Referrer-Policy`, `X-XSS-Protection` e HSTS. Não tem `Permissions-Policy`, CSP de API, `no-store` por prefixo nem `X-Robots-Tag`.
   - Logs: `SensitiveDataLogEventEnricher` + `SensitiveDataLogSanitizer` redigem e-mails, segredos, `Bearer` e chaves conhecidas. Não aceitam nomes de propriedade nem regex extras por aplicação.
   - Rate limiting: o SDK tem dois limitadores fixos e quase iguais (`AddSmartCoreHubExternalAuthRateLimiting` e `AddEmailDispatchRateLimiting`). O motor genérico do KCM pode unificar os dois.
4. **Novos candidatos encontrados:** o assistente de migração de dados (`Infrastructure/Migrations/Assistant`, seção C.4), o contrato `IValidationMessageService`/`NullValidationMessageService` (D.4) e `PostgreSqlPerformanceExtensions` (C.2).
5. **Conflito de nome:** o SDK já tem um `ITemporaryPasswordGenerator`, em `Domain.Security.PasswordRecovery`. A assinatura é outra: `Generate(string login, DateTime)` é determinística, para recuperação de senha. O do KCM gera senha aleatória (`Generate(int length)`) e deve entrar no SDK com outro nome, por exemplo `IRandomPasswordGenerator`.

---

## 2. Marcadores `[Obsolete]` no código

Cada tipo ou membro que pode ir para o SDK recebeu um `[Obsolete]` com `DiagnosticId` próprio:

```csharp
[Obsolete("Já existe no SmartCoreHub.Core.SDK publicado: use SmartCoreHub.Core.SDK.Infrastructure.Data.PostgreSqlConnectionPoolingHelper. Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK001")]
public static class PostgreSqlConnectionPoolingHelper

[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (B.3 blind index; destino sugerido: SmartCoreHub.Core.SDK.Service.Security). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
public sealed class IdentifierHasher : IIdentifierHasher
```

| Id | Significado |
| :-: | :--- |
| `KCMSDK001` | O equivalente já está no pacote do SDK que o KCM usa. Dá para trocar hoje. |
| `KCMSDK002` | Candidato a promoção. O SDK ainda não tem o equivalente, ou só tem uma versão parcial. |

**Por que não usar o `[Obsolete]` puro:** `backend/Directory.Build.props` liga `TreatWarningsAsErrors`. O aviso padrão `CS0618` quebraria o build em cada uso (DI, handlers e testes). Com `DiagnosticId`, os avisos ganham IDs próprios, e o `Directory.Build.props` os suprime por padrão:

```xml
<SuppressSdkMigrationMarkers Condition="'$(SuppressSdkMigrationMarkers)' == ''">true</SuppressSdkMigrationMarkers>
<NoWarn Condition="'$(SuppressSdkMigrationMarkers)' == 'true'">$(NoWarn);KCMSDK001;KCMSDK002</NoWarn>
<WarningsNotAsErrors Condition="'$(SuppressSdkMigrationMarkers)' != 'true'">$(WarningsNotAsErrors);KCMSDK001;KCMSDK002</WarningsNotAsErrors>
```

Para listar cada ponto de uso dos tipos marcados, como avisos e sem quebrar o build:

```powershell
dotnet build KinkConsentManager.sln -c Release -p:SuppressSdkMigrationMarkers=false
```

Para listar só as declarações marcadas:

```powershell
git grep -n "KCMSDK00" -- backend
```

**Regra:** quando o tipo sair do KCM, saem junto o arquivo e o atributo. Se a decisão for manter o tipo no KCM, remova o atributo e registre o motivo na seção 5.

---

## 3. Matriz de candidatos

Os caminhos são relativos a `backend/Core/KinkConsentManager.Core/`.

| # | Item | Arquivos no KCM | Id | Acoplamento ao KCM | Esforço | Onda |
| :-: | :--- | :--- | :-: | :--- | :-: | :-: |
| C.2a | Pooling PostgreSQL | `Infrastructure/Data/PostgreSqlConnectionPoolingHelper.cs` | 001 | Nenhum | Trocar `using` | **0** |
| C.3a | Proteção de `__EFMigrationsHistory` | `Infrastructure/Data/Configurations/Routines/*` (4) + `Service/API/DI/MigrationHistoryProtectionExtensions.cs` | 001 | Schema padrão `kink_consent` | Trocar `using` e passar opções | **0** |
| C.1 | Bugfix `MapDatabaseReadiness` | `Service/API/DI/WebApplicationExtensions.cs` (`MapDatabaseReadinessProbe`) | 002 | Nenhum | Mínimo (no SDK) | **1** |
| A.1 | Cookie `HttpOnly` de refresh token | `Domain/Options/AuthCookieOptions.cs`, `Service/API/Security/IAuthCookieService.cs`, `AuthCookieService.cs` | 002 | `LoginResponseDto`, `ExternalLoginResponseDto`, `kcm_refresh_token` | Baixo | **1** |
| A.2 | CORS com credenciais e *fail-closed* | `Service/API/DI/KcmCorsExtensions.cs` | 002 | Nome da política | Baixo | **1** |
| A.3 | Headers de API e bloqueio de docs em Production | `Service/API/Middleware/ApiSecurityHeadersMiddleware.cs`, `WebApplicationExtensions.cs` (`BlockApiDocumentationInProduction`, `IsApiDocumentationPath`) | 002 | Prefixo `/api/v1/shared-checklists` | Baixo | **1** |
| A.4 | Rate limiting nomeado por IP | `Domain/Options/ApiRateLimitingOptions.cs`, `Service/API/DI/ApiRateLimitingExtensions.cs` | 002 | Enum `Auth`/`SharedPublic` | Baixo | **1** |
| C.2b | Normalizador `postgres://` | `Infrastructure/Data/PostgreSqlConnectionStringNormalizer.cs` | 002 | Nenhum | Nenhum | **1** |
| C.2c | Pooling a partir de configuração | `Service/API/DI/PostgreSqlPerformanceExtensions.cs` | 002 | Nenhum | Baixo | **1** |
| C.3b | SQLSTATE `23505` | `Service/Services/PostgresUniqueViolationHelper.cs` | 002 | Nenhum (`internal`) | Nenhum | **2** |
| C.4 | Assistente de migração de dados | `Infrastructure/Migrations/Assistant/*` (7) + 2 métodos de `DataMigrationAssistantExtensions.cs` | 002 | `KinkConsentManagerDbContext` no lock | Baixo | **2** |
| B.1 | Key ring versionado (HKDF + key wrap) | `Domain/Security/{KcmCryptoOptions,KeyKindType,IVersionedKeyProvider}.cs`, `Service/Security/ConfigurationVersionedKeyProvider.cs` | 002 | Seção `KcmCrypto` | Baixo | **2** |
| B.2 | Envelope AES-256-GCM | `Domain/Security/{PayloadContext,PayloadUnreadableException}.cs`, `Service/Security/EnvelopePayloadCipher.cs` | 002 | Prefixo `KCM1:`, `UserKinkId` no AAD | Médio | **2** |
| B.3 | Blind index e hash de e-mail | `Domain/Security/{IIdentifierHasher,EmailHashHelper}.cs`, `Service/Security/IdentifierHasher.cs` | 002 | Nenhum | Nenhum | **2** |
| B.4 | Token opaco e senha aleatória | `Domain/Interfaces/Services/{IActivationTokenGenerator,ITemporaryPasswordGenerator}.cs`, `Service/Security/{ActivationTokenGenerator,TemporaryPasswordGenerator}.cs` | 002 | Nenhum (só nomes) | Renomear | **2** |
| D.1 | Redação de dados sensíveis no Serilog | `Infrastructure/Logging/SensitiveDataRedactionEnricher.cs` | 002 | Lista de campos e regex de rota/cookie | Baixo | **2** |
| D.2 | Job anti-stampede e `BackgroundService` desligável | `Infrastructure/Jobs/RefreshTokenCleanup{Options,Scheduler,BackgroundService}.cs`, `Domain/Interfaces/Services/IRefreshTokenCleanupScheduler.cs` | 002 | `IUserKinkRefreshTokenRepository` | Médio | **3** |
| D.3 | Null object de notificação e formatador de duração | `Service/Notifications/{NullNotificationDispatchClient,EmailExpirationFormatter}.cs` | 002 | Nenhum | Nenhum | **3** |
| D.4 | Respostas localizadas | `Domain/Interfaces/Localization/IValidationMessageService.cs`, `Service/Services/LocalizedResponseBuilder.cs` | 002 | `ValidationMessageKeys` (1 chave) | Baixo | **3** |

---

## 4. Detalhe por categoria

### A — HTTP, sessão, CORS, headers e rate limiting

#### A.1 Cookie `HttpOnly` de refresh token
- **Faz:** emite, lê e expira o cookie `HttpOnly` + `Secure` + `SameSite` do refresh token via `IHttpContextAccessor`, o que mantém os controllers finos. Remove o refresh token do corpo JSON quando `IncludeRefreshTokenInResponseBody = false`, e aceita header ou corpo para clientes mobile/CLI (`AllowRequestBodyFallback`).
- **Generalizar:**
  1. `DefaultCookieName` passa de `"kcm_refresh_token"` para `"sch_refresh_token"`. O KCM mantém `AuthCookie:CookieName = "kcm_refresh_token"` no `appsettings.json` para não derrubar sessões ativas.
  2. Trocar os métodos ligados a `LoginResponseDto`/`ExternalLoginResponseDto` por um contrato genérico:
     ```csharp
     public interface IRefreshTokenCarrier<out TSelf>
     {
         string RefreshToken { get; }
         DateTime RefreshTokenExpiresAtUtc { get; }
         TSelf WithoutRefreshToken();
     }
     ```
     Assim, `ApplySessionCookieAndSanitize<TResponse>(ServiceResponse<TResponse>)` serve para qualquer fluxo de login.
- **Destino:** `SmartCoreHub.Core.SDK.Service.API.Security` (`AddSmartCoreHubAuthCookies(IConfiguration)`).

#### A.2 CORS com `AllowCredentials` e *fail-closed*
- **Faz:** registra a política com `WithOrigins(...)` + `AllowCredentials()`. Normaliza as origens (`Trim().TrimEnd('/')`, sem repetição), expõe `Content-Disposition`, `X-Correlation-Id` e `Retry-After`. Sem origens configuradas, bloqueia tudo (`SetIsOriginAllowed(_ => false)`) e nunca cai em `*`.
- **No SDK hoje:** `CorsExtensions.AddCustomCors` + `CorsHostingOptions`. Só usa credenciais no modo `AllowedHosts = "Private"` fora de Development; no resto, `AllowAnyOrigin()`, que impede cookie com `withCredentials: true`.
- **Proposta para o SDK:** acrescentar a `CorsHostingOptions` as propriedades `AllowCredentials`, `FailClosedWhenOriginsEmpty = true` e `NormalizeOrigins = true`, e incluir `Retry-After` em `ExposedHeaders`. Com `AllowCredentials = true`, nunca chamar `AllowAnyOrigin()`. Depois disso, `KcmCorsExtensions` sai do KCM.

#### A.3 Headers de API e bloqueio de documentação em Production
- **Faz:** aplica `Permissions-Policy` restritiva e `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'` (com exceção das UIs de docs fora de Production). Põe `Cache-Control: no-store`, `Pragma: no-cache`, `Referrer-Policy: no-referrer` e `X-Robots-Tag: noindex, nofollow` nos prefixos sensíveis. Em Production, responde `404` para `/swagger`, `/openapi`, `/scalar`, `/redoc` e `/rapidoc`.
- **No SDK hoje:** `SecurityHeadersMiddleware`, só com headers básicos (lista na seção 1).
- **Proposta:** `ApiSecurityHeadersOptions` com `SensitiveNoStoreRoutePrefixes` (no lugar da constante `SharedChecklistRoutePrefix`), `BlockDocumentationRoutesInProduction = true`, `DocumentationRoutePrefixes`, `PermissionsPolicy` e `ApiContentSecurityPolicy`. Pode ser uma evolução de `SecurityHeadersMiddleware` ou um middleware novo, `ApiSecurityHeadersMiddleware`, em `SmartCoreHub.Core.SDK.Service.API.Middleware`.

#### A.4 Rate limiting nomeado por IP
- **Faz:** registra políticas `FixedWindowRateLimiter` por `RemoteIpAddress`, configuráveis por `appsettings.json`, com `Enabled` por política para desligar sem novo deploy. Responde `429` com `Retry-After` em segundos inteiros.
- **No SDK hoje:** duas implementações quase iguais (`ExternalAuthRateLimitingExtensions` e `EmailDispatchRateLimitingExtensions`).
- **Proposta:** trocar o enum `ApiRateLimitPolicyType` por um dicionário de políticas nomeadas (`IDictionary<string, EndpointRateLimitPolicyOptions>`) e expor `AddSmartCoreHubNamedRateLimiting(IConfiguration, params NamedRateLimitPolicyDescriptor[] defaults)`. As duas extensões atuais do SDK passam a usar esse motor.
- **Destino:** `SmartCoreHub.Core.SDK.Service.API.RateLimiting`.

### B — Criptografia, LGPD e tokens

#### B.1 Key ring versionado
- **Faz:** guarda vários *key rings* versionados (`CurrentVersion` + mapa `Keys` em Base64, com validação de pelo menos 32 bytes no startup). Deriva subchaves por finalidade com HKDF-SHA256 (`DerivePepperKey`) e embrulha DEKs com AES-256-GCM (`WrapDek`/`UnwrapDek`), zerando a memória com `CryptographicOperations.ZeroMemory`. `IVersionedKeyProvider` já permite trocar por Azure Key Vault ou AWS KMS.
- **Generalizar:** `KcmCryptoOptions`/`KcmKeyRingOptions` viram `CryptoKeyRingOptions`, com nome de seção configurável (padrão `"Crypto"`; o KCM continua com `"KcmCrypto"`). `KeyPurposes` fica com as finalidades do KCM no consumidor e o SDK só define o tipo.
- **Destino:** `SmartCoreHub.Core.SDK.Domain.Security` e `...Service.Security`.

#### B.2 Envelope AES-256-GCM
- **Faz:** gera uma DEK aleatória de 32 bytes por gravação, embrulha a DEK com `IVersionedKeyProvider` e cifra com AES-256-GCM. O AAD amarra tipo, ID do registro e ID do dono. Comprime antes, opcionalmente, com o `ICompressionService` do SDK, e lê texto plano legado durante migrações graduais.
- **Generalizar:** o prefixo `KCM1:` vira opção `EnvelopePrefix` (padrão `"SCH1:"`; o KCM fica com `"KCM1:"` para ler os dados já gravados). `PayloadContext(string Kind, Guid PayloadId, long UserKinkId)` passa para `EnvelopeAadContext(string Kind, string RecordId, string OwnerId)` ou para uma interface `IEnvelopeAadContext`. **Atenção:** o AAD serializado precisa continuar idêntico byte a byte, ou os dados atuais deixam de abrir. Escreva testes de compatibilidade com vetores gravados pelo KCM antes de trocar.

#### B.3 Blind index e hash de e-mail
- `IdentifierHasher` gera e confere, em tempo constante, índices `v{version}:{hex}` com HMAC-SHA256 e pepper derivado por finalidade, sem quebrar com rotação de chave. `EmailHashHelper` calcula e compara SHA-256 sobre o `Email` do SDK.
- **Generalizar:** nada. Copiar.

#### B.4 Token opaco e senha aleatória
- `ActivationTokenGenerator` gera o par `(RawToken Base64URL de 256 bits, TokenHash SHA-256 hex)`, útil para ativação, reset, *magic link* e API key. Entra no SDK como `IOpaqueTokenGenerator`/`OpaqueTokenGenerator`.
- `TemporaryPasswordGenerator` gera senha com `RandomNumberGenerator`, alfabeto sem caracteres ambíguos, garantia de cada classe de caractere e embaralhamento Fisher-Yates. Entra como `IRandomPasswordGenerator`/`RandomPasswordGenerator` por causa do conflito de nome (seção 1, item 5).
- Os hashes de refresh token em `JwtTokenService` (`GenerateSecureRefreshToken`, `ComputeTokenHash`) fazem a mesma coisa que `OpaqueTokenGenerator`. Depois da migração, o KCM pode delegar para ele. `JwtTokenService` continua no KCM (seção 5).

### C — PostgreSQL, EF Core, health e migração de dados

#### C.1 Correção de `MapDatabaseReadiness` no SDK
- **Problema:** veja a seção 1, item 2. Trocar o lambda por outro que retorne `Task<IResult>` sem `async` não resolve: `Task<IResult>` converte para `Task` e o lambda continua casando com `RequestDelegate`.
- **Correção no SDK** (mesma do KCM):
  ```csharp
  app.MapGet(pattern, async httpContext =>
      {
          var result = await ResolveReadinessAsync<TContext>(httpContext.RequestServices, httpContext.RequestAborted);
          await result.ExecuteAsync(httpContext);
      })
  ```
  Escrever também um teste com o banco indisponível que espere `503`. Depois disso, `MapDatabaseReadinessProbe` sai do KCM e o pipeline volta a usar a extensão do SDK.

#### C.2 Pooling, normalização de URI e pooling por configuração
- **a) `PostgreSqlConnectionPoolingHelper` (`KCMSDK001`):** o SDK já tem a mesma lógica. Trocar `PostgreSqlPoolingDefaults` (record struct posicional) por `PostgreSqlPoolingDefaultsOptions` (inicializador de objeto); os defaults são os mesmos.
- **b) `PostgreSqlConnectionStringNormalizer`:** converte `postgres://` e `postgresql://` (Supabase, Neon, Railway, Render, Heroku) em connection string chave-valor do Npgsql. Aplica `SslMode.Require` em host remoto e lê `sslmode`, `pooling`, `timeout` e `connect_timeout` da query string. Copiar sem ajuste.
- **c) `PostgreSqlPerformanceExtensions.ApplyPostgreSqlPoolingDefaults`:** lê `PerformanceTuning:PostgreSqlPooling` e chama o helper. É o par PostgreSQL de `ApiPerformanceExtensions.ApplyMySqlPoolingDefaults`, que o SDK já tem; deve ir para a mesma classe.
- **Destino:** `SmartCoreHub.Core.SDK.Infrastructure.Data.PostgreSql` (b) e `ApiPerformanceExtensions` (c).

#### C.3 Proteção de `__EFMigrationsHistory` e unicidade
- **a) `MigrationHistoryProtection*` (`KCMSDK001`):** já está no SDK. Ao trocar, passar o schema do KCM de forma explícita, porque o padrão do SDK é `null`:
  ```csharp
  services.AddMigrationHistoryProtection(new MigrationHistoryProtectionOptions(
      KinkConsentManagerDbContext.DefaultSchema, EfMigrationsHistoryHelper.PostgreSqlTable));
  ```
  `MigrationHistoryProtectionOptions` é `record` no KCM e `class` com construtor no SDK. A chamada posicional compila igual.
- **b) `PostgresUniqueViolationHelper`:** percorre `InnerException` de `DbUpdateException` atrás de `PostgresException.SqlState == "23505"` e devolve o nome da constraint. Copiar sem ajuste e tornar `public` no SDK.

#### C.4 Assistente de migração de dados (novo)
- **Arquivos:** `Infrastructure/Migrations/Assistant/{DataMigrationAssistant,DataMigrationModels,DataMigrationOptions,DataMigrationRunModeType,IDataMigrationContracts,PostgreSqlAdvisoryMigrationLockProvider,StartupDataMigrationHostedService}.cs` e os métodos `AddDataMigrationStep<TStep>` e `AddDataMigrationValidator<TValidator>` de `Service/API/DI/DataMigrationAssistantExtensions.cs`.
- **Faz:** pipeline de *backfill* com:
  - preparação de chaves (`IDataMigrationKeyBootstrap`);
  - steps idempotentes com ordem e dependências (`IDataMigrationStep.DependsOn`);
  - validadores pós-migração que liberam o expurgo (`RequiredForPurge`);
  - modos `DryRun`, `MigrateOnly`, `MigrateAndValidate` e `ValidateOnly`;
  - lote e teto de lotes;
  - lock distribuído via `pg_try_advisory_lock`, para uma única instância rodar em ambiente com várias réplicas;
  - `IHostedService` opcional no startup.

  Serve para qualquer API que precise migrar dados sem *downtime*.
- **Generalizar:** `PostgreSqlAdvisoryMigrationLockProvider` resolve `KinkConsentManagerDbContext` direto. No SDK vira `PostgreSqlAdvisoryMigrationLockProvider<TContext> where TContext : DbContext`. O padrão de `AdvisoryLockKey` (`7_420_910_001`) deve ser obrigatório ou derivado do nome da aplicação, para dois produtos no mesmo banco não disputarem a mesma chave.
- **Fica no KCM:** `AddDataMigrationAssistant` (registra os steps do produto) e a pasta `Assistant/Kcm/` (`KcmCryptoKeyBootstrap`, `UserKinkLoginUnProtectedBackfillStep`, `UserKinkProfileDisplayNameUnProtectedBackfillStep`).
- **Destino:** `SmartCoreHub.Core.SDK.Infrastructure.Data.Migrations.Assistant`.

### D — Observabilidade, jobs, notificações e respostas

#### D.1 Redação de dados sensíveis no Serilog
- **Faz:** percorre `ScalarValue`, `StructureValue`, `DictionaryValue` e `SequenceValue` e mascara as propriedades sensíveis do KCM (`ShareToken`, `AnswersJson`, `Metadata`, `Email`, `Login`, `RefreshToken`, `Cookie`, `Set-Cookie`…). No texto livre, apaga o token em `/shared-checklists/{token}` e o valor de `kcm_refresh_token=...`.
- **No SDK hoje:** `SensitiveDataLogEventEnricher`, que é mais completo nos padrões genéricos mas não aceita extensão.
- **Proposta:** criar `SensitiveLogRedactionOptions` no SDK com `AdditionalSensitivePropertyNames` e `AdditionalTextRedactionPatterns`, e um `UseSensitiveDataRedaction(Action<SensitiveLogRedactionOptions>)`. O KCM passa a configurar sua lista em uma linha no `Program.cs` e a classe local sai.

#### D.2 Job anti-stampede e `BackgroundService` desligável
- **Faz:** atende App Service compartilhado e Container Apps com *scale-to-zero*. Desliga o loop contínuo (`HostedService:Enabled = false`) e dispara limpezas *fire-and-forget*, controladas por `Interlocked.CompareExchange`, `Lock`, *cooldown* `MinIntervalMinutes` e escopo DI próprio.
- **Generalizar:** extrair `ITriggerableBackgroundJob`, `ThrottledBackgroundJobTrigger<TJob>`, `ConfigurablePeriodicBackgroundService<TJob>` e `PeriodicJobOptions`. No KCM fica só o job de limpeza de refresh tokens (`RefreshTokenCleanupService`, que usa `IUserKinkRefreshTokenRepository`).
- **Destino:** `SmartCoreHub.Core.SDK.Infrastructure.Jobs`.

#### D.3 Null object de notificação e formatador de duração
- `NullNotificationDispatchClient` implementa o `INotificationDispatchClient` do SDK e devolve falha controlada (`503`, `Notification.Dispatch.NotConfigured`) quando falta `BaseUrl`. Proposta: o SDK registra esse cliente sozinho em `AddSmartCoreHubNotificationDispatch` quando `UseNullClientWhenUnconfigured = true`. A extensão `AccountNotificationExtensions` do KCM fica menor.
- `EmailExpirationFormatter` formata minutos em texto localizado (`pt`, `en`, `es`), por exemplo `"1 hour and 30 minutes"` ou `"7 dias"`. Copiar sem ajuste.

#### D.4 Respostas localizadas
- `IValidationMessageService` + `NullValidationMessageService`: contrato genérico de mensagens localizadas com *fallback* e cultura. A implementação `ValidationMessageService` fica no KCM, porque tem os `ResourceManager` do produto.
- `LocalizedResponseBuilder` junta `ServiceResponse<T>`, `IValidationMessageService`, `IErrorGetLocalizationService` e `FluentValidationErrorMappingHelper` em `Ok`, `Fail`, `Unauthorized`, `ValidationAsync` e `Unexpected`. Só depende do KCM pela chave `ValidationMessageKeys` da mensagem de erro inesperado, que vira parâmetro ou opção. No SDK vira `public` (`ILocalizedResponseBuilder`).
- **Destino:** `SmartCoreHub.Core.SDK.Domain.Interfaces.Localization` e `SmartCoreHub.Core.SDK.Service.Responses`.

---

## 5. O que fica no KCM (sem marcador)

| Item | Motivo |
| :--- | :--- |
| Entidades, enums, DTOs, validadores, repositórios, handlers CQRS, catálogos e schemas de checklist/perfil | Regra de negócio do produto. |
| `MapperlySmartCoreHubMapperAdapter`, `KinkConsentManagerMapperlyMapper` | Só têm métodos de mapeamento do domínio. O padrão (Mapperly sobre `ISmartCoreHubMapper`) pode virar exemplo na documentação do SDK, mas não há código genérico para mover. Uma base `SmartCoreHubMapperBase` seria código novo. |
| `JwtTokenService`, `UserSessionIssuer` | Montam claims e sessão a partir de `UserKink` e `IUserKinkRefreshTokenRepository`. O SDK já tem `JwtTokenAdapter`. Depois de B.4, só o hash do refresh token pode ir para `OpaqueTokenGenerator`. |
| `ValidationMessageService` | Implementação com os `.resx` do KCM. Só o contrato vai (D.4). |
| `TermsConsentHelper`, `UserIdentityProtectionService`, `ChecklistPayloadProtector`, `ProfilePayloadProtector`, `ChecklistPayloadProtectorExtensions` | Usam as primitivas de B.1–B.3, mas com tipos e regras do produto. |
| `ExternalIdentityFailureMapping` | Traduz `ExternalIdentityFailureReason` (já no SDK) para `AuthenticationMessageKeys` do KCM. |
| `KcmCryptoExtensions`, `AccountNotificationExtensions`, `AuthenticationExtensions`, `DatabaseExtensions`, `ApplicationCompressionExtensions`, `WebApplicationBuilderServicesConfigure`, `WebApplicationExtensions.ConfigurePipeline`, `AddDataMigrationAssistant` | Composição de DI do produto. Diminuem conforme as ondas avançam, mas não saem. |
| `KinkConsentManagerDbContext*`, `KinkConsentManagerGenericRepository`, `KinkConsentManagerDocumentationOptions` | Ligações finas sobre tipos que já são do SDK. |
| `SharedChecklistCacheService`, `ChecklistAnswersFormatBackfill*`, `Assistant/Kcm/*` | Cache e *backfill* específicos do produto. |
| Controllers em `backend/APIs/KinkConsentManager.API` | Já são finos (`IApplicationDispatcher`). `AppInformationVersionProductController` usa `LogAppHelper` do SDK. Nada a mover. |

---

## 6. Roteiro sem *breaking change*

**Onda 0 — no KCM, sem esperar o SDK (`KCMSDK001`)**
1. Trocar `PostgreSqlConnectionPoolingHelper`/`PostgreSqlPoolingDefaults` pelos tipos do SDK, em `PostgreSqlPerformanceExtensions` e nos testes.
2. Trocar `MigrationHistoryProtection*` pelos tipos do SDK, passando o schema `kink_consent` (C.3a).
3. Apagar os 6 arquivos locais e os testes que só cobriam a cópia (a cobertura passa a ser do SDK).
4. `dotnet build` e `dotnet test` em Release.

**Onda 1 — no SDK: HTTP, CORS, headers, rate limit, readiness e PostgreSQL** (A.1–A.4, C.1, C.2b, C.2c)
- Portar com testes NUnit no repositório do SDK. Atenção aos `TargetFrameworks` do SDK (`net8.0;net10.0;net6.0;net48;netstandard2.1;netstandard2.0`): código ASP.NET Core e Npgsql fica sob `#if NET8_0_OR_GREATER`, como os arquivos vizinhos.
- Marcar no SDK, com `[SdkMigratedSource("KinkConsentManager.Core", "<namespace original>")]`, cada tipo trazido do KCM. É o mesmo padrão usado para HotelWise e SmartDigitalPsico.
- Publicar nova versão do pacote.

**Onda 2 — no SDK: criptografia, migração de dados e logs** (B.1–B.4, C.3b, C.4, D.1)
- Para B.2, escrever primeiro os testes de compatibilidade com payloads `KCM1:` gerados pelo KCM.

**Onda 3 — no SDK: jobs, notificação e respostas** (D.2–D.4)

**Depois de cada onda, no KCM**
1. Subir `SmartCoreHub.Core.SDK` em `backend/Directory.Packages.props`.
2. Trocar registros e `using` pelos do SDK, mantendo no `appsettings.json` os valores atuais (`AuthCookie:CookieName = "kcm_refresh_token"`, `EnvelopePrefix = "KCM1:"`, seção `"KcmCrypto"`), para preservar sessões e dados cifrados.
3. Apagar arquivos e atributos `[Obsolete]` locais.
4. `dotnet build KinkConsentManager.sln -c Release` e `dotnet test KinkConsentManager.sln -c Release`.
5. Quando não restar `KCMSDK00x` (`git grep -n "KCMSDK00" -- backend` vazio), remover o bloco `SuppressSdkMigrationMarkers` de `backend/Directory.Build.props`.
