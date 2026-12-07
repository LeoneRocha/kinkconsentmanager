# Plano de Implementação Backend — Autenticação Externa (Google) sem Armazenamento de E-mail

**Projeto:** KinkConsentManager  
**Documento:** Plano Backend (.NET 10 / EF Core PostgreSQL / SmartCoreHub.Core.SDK)  
**Versão:** 1.2  
**Data:** 7 de Dezembro de 2026  
**Status:** [/] Implementado (GA-B0..GA-B4 concluídos e revisados; GA-B5 aguardando publicação do SDK)  
**Documento Funcional Vinculado:** [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md)  
**Plano Frontend Vinculado:** [PLANO_IMPLEMENTACAO_FRONTEND.md](./PLANO_IMPLEMENTACAO_FRONTEND.md)  
**Checklist:** [CHECKLIST_IMPLEMENTACAO_PROGRESSO.md](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)  
**Guia de configuração:** [GUIA_CONFIGURACAO_GOOGLE_OIDC.md](./GUIA_CONFIGURACAO_GOOGLE_OIDC.md)  
**Plano SDK:** [02-PLANO-IMPLEMENTACAO-BACKEND (SmartCoreHub)](file:///C:/git/SmartCoreHub/Documentation/Features/Pendding/AUTENTICACAO%20EXTERNA%20GOOGLE%20-%20CORE.SDK/02-PLANO-IMPLEMENTACAO-BACKEND.md)

---

## 1. Diretrizes

1. **Zero-PII:** nenhuma claim além do identificador imutável (e `iat` para recência) sai do adapter; `id_token` e `Subject` nunca aparecem em logs, exceções, telemetria, DTOs ou JWT.
2. **Genérico por provedor:** nenhum serviço de conta, entidade, rota ou migration conhece "Google" — apenas o enum `ExternalIdentityProvider`. O que é específico do Google vive **somente** em `GoogleIdTokenAdapter` + configuração.
3. **Arquitetura existente:** controllers finos → `IApplicationDispatcher` (CQRS) → serviços → repositórios (`GenericRepository` do SDK); respostas `ServiceResponse<T>`; mensagens via MessageKeys/resx.
4. **Transação única** para criação de conta + vínculo (`ITransactionExecutor`).
5. **Contrato espelhado do SDK:** o módulo local usa exatamente os nomes, namespaces relativos, valores de enum e assinaturas que serão publicados no `SmartCoreHub.Core.SDK`; a troca no GA-B5 é apenas de `using` + registro de DI.
6. **Enums como `short`** (`HasConversion<short>()`), seguindo `AccountKind`/`PlanTier`; na API trafegam como string (`JsonStringEnumConverter` já registrado).
7. **Anti-enumeração preservada** nos fluxos de recuperação.
8. **Pacotes centralizados** em `backend/Directory.Packages.props`.
9. **Governança git** — não commit/push autônomo.

---

## 2. Ondas Backend

```mermaid
flowchart LR
  B0["GA-B0 Contratos e enum"] --> B1["GA-B1 Migration"]
  B0 --> B2["GA-B2 Módulo ExternalIdentity"]
  B1 --> B3["GA-B3 Serviços, rotas, rate limit"]
  B2 --> B3
  B3 --> B4["GA-B4 Testes"]
  B4 --> B5["GA-B5 SDK e troca"]
```

| Onda | Trabalho | Dependência |
| :--- | :--- | :--- |
| GA-B0 | Enum `ExternalIdentityProvider`, DTOs, options, MessageKeys/resx, entidade `UserKinkExternalLogin` | — |
| GA-B1 | Fluent config + migration | GA-B0 |
| GA-B2 | Módulo genérico: adapter base OIDC, `GoogleIdTokenAdapter`, factory, facade, provider de configuração, builder de DI | GA-B0 |
| GA-B3 | Rotas `external/{provider}`, vínculo, desvínculo, troca de login, exclusão por reauth, rate limiting, ajustes legados | GA-B1, GA-B2 |
| GA-B4 | Testes unitários + integração (adapter fake) + teste de extensibilidade | GA-B3 |
| GA-B5 | Replicação no SDK, publicação, troca no KCM, remoção da cópia local | GA-B4 + SDK publicado |

---

## 3. Arquivos-alvo

Raiz: `backend/Core/KinkConsentManager.Core/` (abaixo `Core/`) e `backend/APIs/KinkConsentManager.API/` (abaixo `API/`).

| Área | Caminho |
| :--- | :--- |
| Entidade nova | `Core/Domain/Entities/UserKinkExternalLogin.cs` |
| Entidade alterada | `Core/Domain/Entities/UserKink.cs` (`EmailHash?`, `PasswordHash?`, `ExternalLogins`, `HasPassword`, `HasEmail`, `HasAnySignInMethod`) |
| Módulo local — contratos (espelho de `SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity`) | `Core/Domain/Security/ExternalIdentity/` — `ExternalIdentityProvider.cs`, `ExternalIdentityPrincipal.cs`, `ExternalIdentityValidationResult.cs`, `ExternalIdentityFailureReason.cs`, `IExternalIdentityProviderAdapter.cs`, `IExternalIdentityProviderFactory.cs`, `IExternalIdentityService.cs`, `ExternalIdentityOptions.cs`, `OidcProviderOptions.cs` |
| Módulo local — implementação (espelho de `...Infrastructure.Security.ExternalIdentity`) | `Core/Infrastructure/Security/ExternalIdentity/` — `OidcIdTokenAdapterBase.cs`, `GoogleIdTokenAdapter.cs`, `ExternalIdentityProviderFactory.cs`, `ExternalIdentityService.cs`, `IOidcConfigurationManagerProvider.cs`, `OidcConfigurationManagerProvider.cs`, `ExternalIdentityBuilder.cs`, `ExternalIdentityServiceCollectionExtensions.cs` |
| Fluent | `Core/Infrastructure/Data/Configurations/UserKinkConfiguration.cs`, `UserKinkExternalLoginConfiguration.cs` (novo) |
| DbContext | `DbSet<UserKinkExternalLogin> UserKinkExternalLogins` |
| Migration | `Core/Infrastructure/Migrations/PostgreSql/<timestamp>_AddExternalLoginsAndOptionalCredentials.cs` |
| Repositório | `Core/Infrastructure/Repositories/UserKinkExternalLoginRepository.cs` (+ interface) |
| Repositório alterado | `UserKinkRepository.cs` (incluir `ExternalLogins` onde o `me` e a exclusão precisam) |
| Serviços | `Core/Service/Services/ExternalAuthenticationService.cs` (novo), `ExternalLoginAccountService.cs` (novo), `AuthenticationService.cs`, `AuthenticationService.AccountRecovery.cs`, `AccountService.cs` |
| Gerador de login | `Core/Service/Security/GeneratedLoginFactory.cs` |
| CQRS | `Core/Service/Cqrs/Authentication/Commands/ExternalLoginCommand.cs`; `Core/Service/Cqrs/Account/Commands/{LinkExternalLoginCommand,UnlinkExternalLoginCommand,ChangeLoginCommand}.cs`; `DeleteAccountCommand` alterado |
| DTOs | `Core/Domain/DTOs/Authentication/ExternalLoginRequestDto.cs`, `ExternalLoginResponseDto.cs`; `Core/Domain/DTOs/Account/LinkExternalLoginRequestDto.cs`, `ChangeLoginRequestDto.cs`; `DeleteAccountRequestDto` alterado; `UserKinkDto` (+ `HasPassword`, `HasEmail`, `LinkedProviders`) |
| Validators | `Core/Domain/Validators/Authentication/ExternalLoginRequestValidator.cs`; `Account/ChangeLoginRequestValidator.cs`; `Account/DeleteAccountRequestValidator.cs` (senha **xor** provedor+token) |
| MessageKeys | `Core/Domain/Localization/MessageKeys/AuthenticationMessageKeys.cs` e chaves de conta |
| Resx | `Core/Infrastructure/Localization/Resources/AuthMessages{,.pt-BR,.es-ES}.resx`, `AccountMessages{,.pt-BR,.es-ES}.resx` |
| Rate limiting | `Core/Service/API/DI/RateLimitingExtensions.cs` (novo) + `Core/Domain/Options/ExternalAuthRateLimitOptions.cs` |
| DI | `Core/Service/API/DI/WebApplicationBuilderServicesConfigure.cs` (`AddKcmExternalIdentity(...).AddGoogle()`, `AddKcmRateLimiting`), pipeline `UseRateLimiter()` |
| Controllers | `API/Controllers/V1/AuthController.cs` (`POST external/{provider}`), `API/Controllers/V1/AccountsController.cs` (`external-logins/{provider}`, `login`, `DELETE` alterado) |
| Config | `API/appsettings.json`, `appsettings.Development.json` (`Authentication:ExternalIdentity`, `RateLimiting:ExternalAuth`) |
| Pacotes | `backend/Directory.Packages.props` (`Microsoft.IdentityModel.Protocols.OpenIdConnect` 8.23.0) |
| Testes Core | `backend/Core/KinkConsentManager.Core.Tests/...` |
| Testes API | `backend/APIs/KinkConsentManager.API.Tests/...` |

---

## 4. Detalhamento por onda

### GA-B0 — Contratos e enum

**Enum** (valores persistidos — nunca renumerar; idênticos aos do SDK):

```csharp
public enum ExternalIdentityProvider : short
{
    None = 0,
    Google = 1,
    Microsoft = 2, // reservado
    Apple = 3      // reservado
}
```

**Entidade:**

```csharp
public class UserKinkExternalLogin : LongEntityBase
{
    public long UserKinkId { get; set; }
    public ExternalIdentityProvider Provider { get; set; }
    public string ProviderSubject { get; set; } = string.Empty;
    public DateTime LinkedAtUtc { get; set; }
    public DateTime? LastUsedAtUtc { get; set; }
    public virtual UserKink UserKink { get; set; } = null!;
}
```

**`UserKink`:**

```csharp
public string? EmailHash { get; set; }
public string? PasswordHash { get; set; }
public virtual ICollection<UserKinkExternalLogin> ExternalLogins { get; set; } = new List<UserKinkExternalLogin>();
public bool HasPassword => !string.IsNullOrEmpty(PasswordHash);
public bool HasEmail => !string.IsNullOrEmpty(EmailHash);
public bool HasAnySignInMethod => HasPassword || ExternalLogins.Count > 0;
```

Revisar todos os usos de `EmailHash`/`PasswordHash` (nullable reference types ajudam) — `AuthenticationService`, `AccountService`, seeders, mappers, testes.

**Options:**

```csharp
public sealed class ExternalIdentityOptions
{
    public const string SectionName = "Authentication:ExternalIdentity";
    public Dictionary<ExternalIdentityProvider, OidcProviderOptions> Providers { get; set; } = new();
}

public sealed class OidcProviderOptions
{
    public bool Enabled { get; set; }
    public string[] ClientIds { get; set; } = [];
    public string MetadataAddress { get; set; } = string.Empty;
    public string[] ValidIssuers { get; set; } = [];
    public string SubjectClaimType { get; set; } = "sub";
    public TimeSpan ClockSkew { get; set; } = TimeSpan.FromMinutes(2);
    public int MaxTokenLength { get; set; } = 4096;
}
```

`AddGoogle()` aplica defaults do Google (`MetadataAddress`, `ValidIssuers`) quando ausentes na configuração.

**DTOs, MessageKeys e resx:** conforme levantamento §10; `DeleteAccountRequestDto(string? CurrentPassword, ExternalIdentityProvider? ExternalProvider, string? ExternalIdToken, string Confirmation)`.

**DoD:** build verde; nenhum warning de nullable novo; resx completos nas três culturas.

### GA-B1 — Persistência

- `UserKinkConfiguration`: `EmailHash`/`PasswordHash` sem `IsRequired()`; índice `IX_UserKinks_EmailHash` com `.IsUnique().HasFilter("\"EmailHash\" IS NOT NULL")`; `HasMany(u => u.ExternalLogins).WithOne(e => e.UserKink).HasForeignKey(e => e.UserKinkId).OnDelete(DeleteBehavior.Cascade)`.
- `UserKinkExternalLoginConfiguration`:

```csharp
entity.ToTable("UserKinkExternalLogins", "kink_consent", t =>
    t.HasCheckConstraint("CK_UserKinkExternalLogins_Provider", "\"Provider\" > 0"));
entity.Property(e => e.Provider).HasConversion<short>().IsRequired();
entity.Property(e => e.ProviderSubject).IsRequired().HasMaxLength(255);
entity.HasIndex(e => new { e.Provider, e.ProviderSubject }).IsUnique()
      .HasDatabaseName("UX_UserKinkExternalLogins_Provider_ProviderSubject");
entity.HasIndex(e => new { e.UserKinkId, e.Provider }).IsUnique()
      .HasDatabaseName("UX_UserKinkExternalLogins_UserKinkId_Provider");
```

- Gerar migration pelo `KinkConsentManagerDbContextPostgreSqlFactory`; revisar SQL (`DROP NOT NULL`, índice filtrado, check constraint).
- `Down` documentado (falha com contas sem e-mail/senha).
- Confirmar que `HardDeleteWithCascadeAsync` remove `UserKinkExternalLogins`.

**DoD:** `dotnet ef migrations script` revisado; migration aplica em banco limpo e com dados existentes.

### GA-B2 — Módulo `ExternalIdentity` (genérico, espelho do SDK)

**Contratos:**

```csharp
public interface IExternalIdentityProviderAdapter
{
    ExternalIdentityProvider Provider { get; }
    Task<ExternalIdentityValidationResult> ValidateIdTokenAsync(string idToken, CancellationToken cancellationToken = default);
}

public interface IExternalIdentityProviderFactory
{
    bool TryCreate(ExternalIdentityProvider provider, [NotNullWhen(true)] out IExternalIdentityProviderAdapter? adapter);
    IReadOnlyCollection<ExternalIdentityProvider> EnabledProviders { get; }
}

public interface IExternalIdentityService
{
    Task<ExternalIdentityValidationResult> ValidateAsync(
        ExternalIdentityProvider provider, string idToken, CancellationToken cancellationToken = default);
}

public sealed record ExternalIdentityPrincipal(ExternalIdentityProvider Provider, string Subject, DateTimeOffset IssuedAtUtc);

public enum ExternalIdentityFailureReason { None, InvalidToken, ProviderUnavailable, ProviderDisabled, ProviderNotSupported }

public sealed record ExternalIdentityValidationResult(
    bool Succeeded, ExternalIdentityPrincipal? Principal, ExternalIdentityFailureReason FailureReason)
{
    public static ExternalIdentityValidationResult Success(ExternalIdentityPrincipal p) => new(true, p, ExternalIdentityFailureReason.None);
    public static ExternalIdentityValidationResult Failure(ExternalIdentityFailureReason r) => new(false, null, r);
}
```

**Template Method — `OidcIdTokenAdapterBase`:**

```csharp
public abstract class OidcIdTokenAdapterBase : IExternalIdentityProviderAdapter
{
    public abstract ExternalIdentityProvider Provider { get; }

    public async Task<ExternalIdentityValidationResult> ValidateIdTokenAsync(string idToken, CancellationToken ct = default)
    {
        // 1. options = Options.Providers[Provider]; !Enabled || ClientIds vazio => ProviderDisabled
        // 2. vazio ou > MaxTokenLength => InvalidToken (sem parse)
        // 3. config = await ConfigurationManagerProvider.Get(Provider).GetConfigurationAsync(ct) ; falha => ProviderUnavailable
        // 4. parameters = BuildValidationParameters(options, config)   (virtual)
        // 5. result = await Handler.ValidateTokenAsync(idToken, parameters)
        //    SecurityTokenSignatureKeyNotFoundException => RequestRefresh() + 1 retry
        // 6. !ValidateProviderClaims(result.Claims) => InvalidToken      (virtual, default true)
        // 7. subject = ExtractSubject(result.Claims, options)            (virtual, default options.SubjectClaimType)
        // 8. return Success(new ExternalIdentityPrincipal(Provider, subject, iat))
    }

    protected virtual TokenValidationParameters BuildValidationParameters(OidcProviderOptions o, OpenIdConnectConfiguration c) => new()
    {
        ValidIssuers = o.ValidIssuers,
        ValidAudiences = o.ClientIds,
        IssuerSigningKeys = c.SigningKeys,
        ValidateLifetime = true,
        RequireExpirationTime = true,
        RequireSignedTokens = true,
        ClockSkew = o.ClockSkew,
        IssuerValidator = ValidateIssuer is null ? null : (iss, _, _) => ValidateIssuer(iss) ? iss : throw new SecurityTokenInvalidIssuerException()
    };

    protected virtual Func<string, bool>? ValidateIssuer => null;           // Microsoft multi-tenant sobrescreve
    protected virtual bool ValidateProviderClaims(IDictionary<string, object> claims) => true;
    protected virtual string? ExtractSubject(IDictionary<string, object> claims, OidcProviderOptions o)
        => claims.TryGetValue(o.SubjectClaimType, out var v) ? v as string : null;
}
```

**Adapter Google:**

```csharp
public sealed class GoogleIdTokenAdapter : OidcIdTokenAdapterBase
{
    public override ExternalIdentityProvider Provider => ExternalIdentityProvider.Google;
    // Usa os defaults: issuers accounts.google.com / https://accounts.google.com, claim "sub".
}
```

**Factory:**

```csharp
public sealed class ExternalIdentityProviderFactory(
    IEnumerable<IExternalIdentityProviderAdapter> adapters,
    IOptionsMonitor<ExternalIdentityOptions> options) : IExternalIdentityProviderFactory
{
    // Dicionário Provider -> adapter (registro duplicado => InvalidOperationException na inicialização).
    // TryCreate retorna false para None, não registrado ou Enabled=false.
}
```

**Facade:** `ExternalIdentityService` → `factory.TryCreate` (falso ⇒ `ProviderNotSupported`) → `adapter.ValidateIdTokenAsync`. Log sanitizado: `LogWarning("External identity validation failed for {Provider}: {Reason}", provider, reason)`.

**Cache de metadata por provedor:** `OidcConfigurationManagerProvider` com `ConcurrentDictionary<ExternalIdentityProvider, IConfigurationManager<OpenIdConnectConfiguration>>`, criando `ConfigurationManager` com `OpenIdConnectConfigurationRetriever` e `HttpDocumentRetriever { RequireHttps = true }` (`HttpClient` via `IHttpClientFactory`, cliente nomeado `ExternalIdentity.Oidc`, timeout 10 s).

**Builder de DI:**

```csharp
public static ExternalIdentityBuilder AddKcmExternalIdentity(this IServiceCollection services, IConfiguration configuration);

public sealed class ExternalIdentityBuilder
{
    public IServiceCollection Services { get; }
    public ExternalIdentityBuilder AddProvider<TAdapter>(ExternalIdentityProvider provider, Action<OidcProviderOptions>? defaults = null)
        where TAdapter : class, IExternalIdentityProviderAdapter;
    public ExternalIdentityBuilder AddGoogle(Action<OidcProviderOptions>? configure = null); // AddProvider<GoogleIdTokenAdapter>(Google, googleDefaults)
}
```

Registro: `Configure<ExternalIdentityOptions>(section)`, `PostConfigure` com defaults por provedor, `TryAddSingleton` para factory/facade/provider de configuração, `TryAddEnumerable(Singleton<IExternalIdentityProviderAdapter, TAdapter>)`.

**`appsettings.json`:**

```json
"Authentication": {
  "ExternalIdentity": {
    "Providers": {
      "Google": { "Enabled": false, "ClientIds": [] }
    }
  }
}
```

ClientId real via variável de ambiente/App Service: `Authentication__ExternalIdentity__Providers__Google__Enabled=true`, `Authentication__ExternalIdentity__Providers__Google__ClientIds__0=<client-id>` (ver [guia](./GUIA_CONFIGURACAO_GOOGLE_OIDC.md)).

**DoD:** testes do adapter com chaves RSA locais (`StaticConfigurationManager`), factory e builder verdes.

### GA-B3 — Serviços, rotas e rate limiting

**`ExternalAuthenticationService.LoginAsync(provider, idToken, ip, userAgent)`**

```mermaid
flowchart TD
  start["ExternalLoginCommand provider + idToken"] --> facade["IExternalIdentityService.ValidateAsync"]
  facade -->|"NotSupported ou Disabled"| err404["404 ExternalProviderNotSupported"]
  facade -->|"InvalidToken"| err401["401 ExternalTokenInvalid"]
  facade -->|"ProviderUnavailable"| err503["503 ExternalProviderUnavailable"]
  facade -->|"ok"| find["ExternalLoginRepository.FindAsync Provider + Subject"]
  find -->|"encontrado"| active{"User.IsActive?"}
  active -->|"não"| err403["403 AccountInactive"]
  active -->|"sim"| touch["LastLoginAt e LastUsedAtUtc"]
  find -->|"não"| create["Transação: UserKink + login gerado + ExternalLogin"]
  touch --> tokens["IssueSessionAsync JWT + RefreshToken"]
  create --> tokens
  tokens --> resp["ExternalLoginResponseDto IsNewAccount"]
```

- Corrida no primeiro login: capturar violação de índice único (PostgreSQL `23505`) e reler o vínculo.
- `GeneratedLoginFactory`: `RandomNumberGenerator.GetString("abcdefghijklmnopqrstuvwxyz0123456789", 8)`; até 5 tentativas com `ActiveLoginExistsAsync`.
- Extrair de `AuthenticationService.LoginAsync` o método comum `IssueSessionAsync(user, ip, userAgent, ct)` para reutilizar emissão de JWT/refresh token.

**`ExternalLoginAccountService`** (genérico por provedor):

- `LinkAsync(userId, provider, idToken)`: valida; identidade em outra conta ⇒ 409 `ExternalAlreadyLinkedToAnotherAccount`; conta já possui vínculo do provedor com outro `Subject` ⇒ 409 `ExternalProviderAlreadyLinked`; mesmo `Subject` ⇒ 200 idempotente; senão cria.
- `UnlinkAsync(userId, provider, currentRefreshTokenHash?)`: sem vínculo ⇒ 404; se a conta ficaria sem meio de acesso (`!HasPassword` e nenhum outro vínculo) ⇒ 422 `ExternalUnlinkWouldLockAccount`; remove; revoga demais refresh tokens.

**Troca de login:** `ChangeLoginAsync(userId, login)` com `ChangeLoginRequestValidator` (regras do registro), `SetLogin`, 409 em conflito.

**Ajustes em fluxos existentes:**

| Fluxo | Ajuste |
| :--- | :--- |
| `LoginAsync` (senha) | `!HasPassword` ⇒ verificação BCrypt contra hash dummy (tempo constante) e 401 `Auth.InvalidCredentials` |
| `ForgotPasswordAsync` / `ResetPasswordAsync` / `ResendActivationAsync` | Busca por `EmailHash` já exclui contas sem e-mail; guarda explícita `HasEmail` + teste |
| `ChangePasswordAsync` | `!HasPassword` ⇒ 422 `Account.PasswordNotSet` |
| `DeleteAccountAsync` | `HasPassword` ⇒ `CurrentPassword` (atual); senão `ExternalProvider` + `ExternalIdToken`: valida via facade, `Subject` deve igualar o vínculo (401 `ExternalReauthMismatch`) e `IssuedAtUtc` ≤ 5 min (401 `ExternalReauthExpired`) |
| `GetMeAsync` / mapper `UserKinkDto` | Preencher `HasPassword`, `HasEmail`, `LinkedProviders` |
| Seeders | Continuam criando contas com senha/e-mail |

**Controllers:**

```csharp
[HttpPost("external/{provider}")]
[AllowAnonymous]
[EnableRateLimiting(RateLimitPolicies.ExternalAuth)]
public Task<IActionResult> ExternalLogin(
    [FromRoute] ExternalIdentityProvider provider,
    [FromBody] ExternalLoginRequestDto request,
    CancellationToken ct)
```

- Binding de enum por rota é case-insensitive (`google` → `Google`); valor inexistente ⇒ 404 `ExternalProviderNotSupported` (tratar `ModelState` inválido do parâmetro de rota como 404, não 400).
- `AccountsController`: `POST external-logins/{provider}` (com rate limiting), `DELETE external-logins/{provider}`, `PATCH login`.

**Rate limiting (novo — não existe hoje):**

```csharp
services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    o.AddPolicy(RateLimitPolicies.ExternalAuth, ctx => RateLimitPartition.GetFixedWindowLimiter(
        ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 10, Window = TimeSpan.FromMinutes(1), QueueLimit = 0 }));
});
// pipeline: app.UseRateLimiter() após UseRouting e antes de MapControllers
```

Atrás de proxy/App Service, garantir `UseForwardedHeaders` antes do rate limiter para particionar pelo IP real (verificar configuração atual; documentar no PR). Valores em `RateLimiting:ExternalAuth`.

**DoD:** RN-EX-01..RN-EX-14 implementadas; Swagger/OpenAPI atualizado (enum como string na rota).

### GA-B4 — Testes

- `FakeExternalIdentityProviderAdapter` (configurável por `Provider`, mapeia tokens de teste → `Subject`/`iat`) registrado no `CustomWebApplicationFactory`.
- Unit (`KinkConsentManager.Core.Tests`):
  - `GoogleIdTokenAdapterTests`: válido (só `sub`; claim `email` presente é ignorada); `aud` errado; `iss` errado; expirado; assinatura inválida; sem `sub`; disabled; tamanho excedido; metadata indisponível; rotação de chave.
  - `ExternalIdentityProviderFactoryTests`: resolve por enum; `None`; não registrado; desabilitado; registro duplicado falha.
  - `ExternalIdentityServiceTests`: mapeamento de falhas; log sanitizado.
  - `ExternalIdentityBuilderTests`: `AddGoogle` idempotente; defaults do Google aplicados; `AddProvider<TFake>` adicional resolvido.
  - `ExternalAuthenticationServiceTests`: conta existente; criação; inativa; colisão de login; corrida `23505`.
  - `ExternalLoginAccountServiceTests`: vínculo (ok/idempotente/409×2), desvínculo (ok/404/422/ok com outro provedor fake).
  - `AccountServiceTests`: troca de login; exclusão por senha e por reauth (ok/mismatch/expirada/sem credencial); alterar senha sem senha.
  - `AuthenticationServiceTests`: login por senha em conta sem senha ⇒ 401; forgot/resend não enviam e-mail.
  - Zero-PII: logger capturado não contém `id_token` nem `Subject`.
- Integration (`KinkConsentManager.API.Tests`):
  - `ExternalAuthApiIntegrationTests`: CA-01..CA-10 e CA-12 via HTTP; `CapturingNotificationDispatchClient` confirma zero e-mails para contas sem e-mail.
  - `ExternalProviderExtensibilityTests` (CA-14): fake `Microsoft` registrado ⇒ `auth/external/microsoft` funciona sem alterar serviços.
  - `DependencyInjectionGraphTests`: factory, facade e adapter Google registrados.

**DoD:** `dotnet test` verde nos dois projetos; cobertura dos novos serviços conforme diretrizes.

### GA-B5 — Replicação no SDK e troca no KCM

1. Executar o [plano do SDK](file:///C:/git/SmartCoreHub/Documentation/Features/Pendding/AUTENTICACAO%20EXTERNA%20GOOGLE%20-%20CORE.SDK/02-PLANO-IMPLEMENTACAO-BACKEND.md).
2. Publicar nova versão do `SmartCoreHub.Core.SDK`.
3. Atualizar `backend/Directory.Packages.props`.
4. Trocar `using` locais por `SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity` / `SmartCoreHub.Core.SDK.Infrastructure.Security.ExternalIdentity` e `AddKcmExternalIdentity` por `AddSmartCoreHubExternalIdentity` (`.AddGoogle()` permanece).
5. Remover `Core/Domain/Security/ExternalIdentity/` e `Core/Infrastructure/Security/ExternalIdentity/` locais e os testes unitários duplicados do módulo (mantidos no SDK); manter testes de serviços e integração do KCM.
6. Remover `Microsoft.IdentityModel.Protocols.OpenIdConnect` do KCM se vier transitivamente do SDK.
7. **Sem migration:** enum persistido como `smallint` com valores idênticos.

**DoD:** zero tipos duplicados; `dotnet test` verde após a troca.

---

## 5. Testes mínimos

| Camada | Casos |
| :--- | :--- |
| Adapter Google | 10 cenários (GA-B4) |
| Factory / facade / builder | resolução, desabilitado, não suportado, duplicado, defaults |
| Login externo | existente, novo, inativo, colisão, corrida |
| Conta | vínculo ×4, desvínculo ×4, troca de login ×2, exclusão ×5, senha ×1 |
| Fluxos legados | login senha em conta sem senha; forgot/reset/resend sem e-mail |
| Rate limiting | 11ª requisição/min ⇒ 429 |
| Integração | CA-01..CA-10, CA-12, CA-14 |
| Privacidade | logs sem token/`Subject`; schema sem colunas de e-mail/nome do provedor |

---

## 6. Riscos e mitigações (Backend)

| Risco | Mitigação |
| :--- | :--- |
| Tornar `PasswordHash`/`EmailHash` anuláveis quebra código que assume não-nulo | Nullable reference types + revisão de todos os usos + regressão dos fluxos legados |
| Renumeração acidental do enum corrompe vínculos | Valores explícitos, comentário "nunca renumerar", teste que fixa `Google == 1` |
| Rollback da migration com contas sem e-mail/senha | `Down` documentado; rollback só após remover/exportar essas contas |
| Indisponibilidade do JWKS | Cache por provedor; 503 controlado; logs sem PII |
| Rotação de chaves | `RequestRefresh` + retry único |
| Rate limiter particionando pelo IP do proxy | `UseForwardedHeaders` configurado com proxies confiáveis |
| Usuário perde acesso à conta Google | Aviso explícito (RF-EX-08); vínculo opcional a conta com senha |
| Duplicação de contas por corrida | Índice único + tratamento de `23505` |
| Replay de `id_token` capturado (lifetime ~1 h) | HTTPS obrigatório; janela de 5 min na reautenticação; `nonce`/`jti` em evolução futura |
| ClientId errado em produção | `Enabled=false` por padrão; validação estrita de `aud`; checklist do guia |
| Divergência entre módulo local e SDK | Contratos e valores de enum idênticos desde GA-B2; GA-B5 remove a cópia local |
| Provedor futuro com `sub` por aplicação (ex.: Microsoft) | `SubjectClaimType` configurável por provedor; documentado no guia do SDK |

---

## 7. Sequência sugerida

1. GA-B0 → GA-B1 (migration revisada) com GA-B2 em paralelo.
2. GA-B3 (login externo primeiro; depois vínculo/desvínculo, troca de login, exclusão, rate limiting, ajustes legados).
3. GA-B4 contínuo; fechar com integração e extensibilidade.
4. Liberar frontend (GA-F1) com HTTP estável.
5. GA-B5 após a feature validada em homologação.

---

## 8. Fora de escopo deste plano

- Implementação de adapters além do Google.
- Definir senha para contas sem e-mail.
- MFA e alerta de novo dispositivo.
- Fluxo OAuth authorization code server-side.
- Anti-replay com `nonce`/`jti`.
- Alterações de UI (ver [Plano Frontend](./PLANO_IMPLEMENTACAO_FRONTEND.md)).

---

## 9. Histórico de revisões

| Versão | Data | Alteração |
| :--- | :--- | :--- |
| 1.0 | 2026-12-06 | Versão inicial. |
| 1.1 | 2026-12-06 | Enum `ExternalIdentityProvider`; módulo genérico (adapter/template method/factory/facade/builder); rotas `external/{provider}`; rate limiting como infraestrutura nova; reauth com janela de 5 min; `AccountMessages.resx`; DTOs reais; teste de extensibilidade. |
| 1.2 | 2026-12-07 | Revisão pós-commit `430d52d`: `SocketsHttpHandler` com rotação DNS (15 min) + `ExternalIdentityOptionsValidator` (`ValidateOnStart`) replicados no SDK; `LinkedProviders` em `auth/login` e `auth/refresh`; recuperação/retry `23505` via `PostgresUniqueViolationHelper`; desvínculo transacional com `.Trim()`; BCrypt dummy para usuário inexistente; rate limit e guarda 401 em `AccountsController`; validação de `iat` futuro e payload misto na exclusão. Core 475/475 + API 80/80 verdes. |
| 1.3 | 2026-12-07 | Migração para `SmartCoreHub.Core.SDK` `20261207.303.0`; `GeneratedLoginFactory` atualizado para formato neutro `name_<unix-timestamp>` (segundos Unix monotônicos, ex.: `name_1796661747`); suporte oficial ao GIS `ux_mode: 'redirect'` com `IExternalRedirectCodeStore` (`InMemoryExternalRedirectCodeStore`, uso único TTL 60s), `POST /api/v1/auth/external/{provider}/callback` (redirecionamento para `{ApplicationUrls:FrontendPublicBaseUrl}/signin#ext_code=...`) e `POST /api/v1/auth/external/exchange`. Core 434/434 + API 82/82 verdes. |
