# Plano de Implementação Backend — Autenticação com Google sem Armazenamento de E-mail

**Projeto:** KinkConsentManager  
**Documento:** Plano Backend (.NET 10 / EF Core PostgreSQL / SmartCoreHub.Core.SDK)  
**Versão:** 1.0  
**Data:** 6 de Dezembro de 2026  
**Status:** ⬜ Não iniciado  
**Documento Funcional Vinculado:** [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md)  
**Plano Frontend Vinculado:** [PLANO_IMPLEMENTACAO_FRONTEND.md](./PLANO_IMPLEMENTACAO_FRONTEND.md)  
**Checklist:** [CHECKLIST_IMPLEMENTACAO_PROGRESSO.md](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)  
**Plano SDK:** [02-PLANO-IMPLEMENTACAO-BACKEND (SmartCoreHub)](file:///C:/git/SmartCoreHub/Documentation/Features/Pendding/AUTENTICACAO%20EXTERNA%20GOOGLE%20-%20CORE.SDK/02-PLANO-IMPLEMENTACAO-BACKEND.md)

---

## 1. Diretrizes

1. **Zero-PII:** nenhuma claim além de `sub` sai do validador; `id_token` e `sub` nunca aparecem em logs, exceções, telemetria, DTOs ou JWT.
2. **Arquitetura existente:** controllers finos → `IApplicationDispatcher` (CQRS) → serviços → repositórios (`GenericRepository` do SDK); respostas `ServiceResponse<T>`; mensagens via MessageKeys/resx.
3. **Transação única** para criação de conta + vínculo (`ITransactionExecutor`).
4. **Contrato espelhado do SDK:** o módulo local `ExternalIdentity` usa exatamente os nomes/assinaturas que serão publicados no `SmartCoreHub.Core.SDK`, para a troca no GA-B5 ser apenas de `using` + registro de DI.
5. **Anti-enumeração preservada:** fluxos de recuperação continuam com respostas genéricas.
6. **Testes primeiro nos pontos de segurança** (validação de token, vínculo/desvínculo, exclusão).
7. **Pacotes centralizados** em `backend/Directory.Packages.props`.
8. **Governança git** — não commit/push autônomo.

---

## 2. Ondas Backend

```mermaid
flowchart LR
  B0["GA-B0 Contratos"] --> B1["GA-B1 Migration"]
  B0 --> B2["GA-B2 Validador local"]
  B1 --> B3["GA-B3 Serviços e CQRS"]
  B2 --> B3
  B3 --> B4["GA-B4 Testes"]
  B4 --> B5["GA-B5 SDK e troca"]
```

| Onda | Trabalho | Dependência |
| :--- | :--- | :--- |
| GA-B0 | DTOs, settings, MessageKeys/resx, entidade `UserKinkExternalLogin` | — |
| GA-B1 | Fluent config + migration | GA-B0 |
| GA-B2 | `GoogleIdTokenValidator` (OIDC) + DI + `appsettings` | GA-B0 |
| GA-B3 | Login Google, vínculo, desvínculo, troca de login, exclusão por reauth, ajustes nos fluxos existentes | GA-B1, GA-B2 |
| GA-B4 | Testes unitários + integração (validador fake) | GA-B3 |
| GA-B5 | Replicação no SDK, publicação, troca no KCM, remoção da cópia local | GA-B4 + SDK publicado |

---

## 3. Arquivos-alvo

Raiz: `backend/Core/KinkConsentManager.Core/` (abaixo `Core/`) e `backend/APIs/KinkConsentManager.API/` (abaixo `API/`).

| Área | Caminho |
| :--- | :--- |
| Entidade nova | `Core/Domain/Entities/UserKinkExternalLogin.cs` |
| Entidade alterada | `Core/Domain/Entities/UserKink.cs` (`EmailHash?`, `PasswordHash?`, `ExternalLogins`, `HasPassword`, `HasEmail`) |
| Constantes | `Core/Domain/Constants/ExternalLoginProviders.cs` (`Google = "google"`) |
| Fluent | `Core/Infrastructure/Data/Configurations/UserKinkConfiguration.cs`, `UserKinkExternalLoginConfiguration.cs` (novo) |
| DbContext | `DbSet<UserKinkExternalLogin> UserKinkExternalLogins` |
| Migration | `Core/Infrastructure/Migrations/PostgreSql/<timestamp>_AddExternalLoginsAndOptionalCredentials.cs` |
| Módulo local (espelho SDK) | `Core/Infrastructure/Security/ExternalIdentity/` — `IExternalIdentityTokenValidator.cs`, `ExternalIdentityPrincipal.cs`, `ExternalIdentityValidationResult.cs`, `GoogleIdentitySettings.cs`, `GoogleIdTokenValidator.cs`, `ExternalIdentityServiceCollectionExtensions.cs` |
| Repositório | `Core/Infrastructure/Repositories/UserKinkExternalLoginRepository.cs` (+ interface) |
| Repositório alterado | `UserKinkRepository.cs` (`GetByLoginOrEmailAsync` ignora contas sem senha no login por senha; carregar `ExternalLogins` no `me`) |
| Serviços | `Core/Service/Services/ExternalAuthenticationService.cs` (novo), `AuthenticationService.cs`, `AuthenticationService.AccountRecovery.cs`, `AccountService.cs` |
| Gerador de login | `Core/Service/Security/GeneratedLoginFactory.cs` |
| CQRS | `Core/Service/Cqrs/Authentication/Commands/GoogleLoginCommand.cs`; `Core/Service/Cqrs/Account/Commands/{LinkGoogleCommand,UnlinkGoogleCommand,ChangeLoginCommand}.cs`; `DeleteAccountCommand` alterado |
| DTOs | `Core/Domain/DTOs/Authentication/GoogleLoginRequestDto.cs`, `Account/LinkExternalLoginRequestDto.cs`, `Account/ChangeLoginRequestDto.cs`, `DeleteAccountRequestDto` (+ `GoogleIdToken?`), `UserKinkDto` (+ `HasPassword`, `HasEmail`, `LinkedProviders`), `LoginResponseDto` (+ `IsNewAccount`) |
| Validators | `Core/Domain/Validators/Authentication/GoogleLoginRequestValidator.cs`, `Account/ChangeLoginRequestValidator.cs`, `DeleteAccountRequestValidator` (senha **ou** token) |
| MessageKeys | `Core/Domain/Localization/MessageKeys/AuthenticationMessageKeys.cs` (+ Account) |
| Resx | `Core/Infrastructure/Localization/Resources/AuthMessages{,.pt-BR,.es-ES}.resx` |
| DI | `Core/Service/API/DI/WebApplicationBuilderServicesConfigure.cs` (registrar `AddKcmGoogleIdentity`) |
| Controllers | `API/Controllers/V1/AuthController.cs` (`POST google`), `API/Controllers/V1/AccountsController.cs` (`external-logins/google`, `login`, `DELETE` alterado) |
| Config | `API/appsettings.json`, `appsettings.Development.json` (`Authentication:Google:ClientIds`) |
| Pacotes | `backend/Directory.Packages.props` (`Microsoft.IdentityModel.Protocols.OpenIdConnect` 8.23.0) |
| Testes Core | `backend/Core/KinkConsentManager.Core.Tests/...` |
| Testes API | `backend/APIs/KinkConsentManager.API.Tests/...` |

---

## 4. Detalhamento por onda

### GA-B0 — Contratos

- `UserKinkExternalLogin : LongEntityBase` com `UserKinkId`, `Provider`, `ProviderSubject`, `LinkedAtUtc`, `LastUsedAtUtc`, navegação `UserKink`.
- `UserKink`: tornar `EmailHash` e `PasswordHash` anuláveis; adicionar:

```csharp
public virtual ICollection<UserKinkExternalLogin> ExternalLogins { get; set; } = new List<UserKinkExternalLogin>();
public bool HasPassword => !string.IsNullOrEmpty(PasswordHash);
public bool HasEmail => !string.IsNullOrEmpty(EmailHash);
```

- Revisar todos os usos de `EmailHash`/`PasswordHash` (compilador com nullable ajuda) — especialmente `VerifyPassword`, seeders e mappers.
- DTOs e MessageKeys do levantamento §9; resx nas três culturas.
- Settings:

```csharp
public sealed class GoogleIdentitySettings
{
    public const string SectionName = "Authentication:Google";
    public bool Enabled { get; set; }
    public string[] ClientIds { get; set; } = [];
    public string MetadataAddress { get; set; } = "https://accounts.google.com/.well-known/openid-configuration";
    public string[] ValidIssuers { get; set; } = ["accounts.google.com", "https://accounts.google.com"];
    public TimeSpan ClockSkew { get; set; } = TimeSpan.FromMinutes(2);
}
```

**DoD:** build verde; nullable warnings resolvidos; resx completos.

### GA-B1 — Persistência

- `UserKinkConfiguration`: `EmailHash` e `PasswordHash` sem `IsRequired()`; índice `IX_UserKinks_EmailHash` com `.IsUnique().HasFilter("\"EmailHash\" IS NOT NULL")`; `HasMany(u => u.ExternalLogins).WithOne(e => e.UserKink).OnDelete(DeleteBehavior.Cascade)`.
- `UserKinkExternalLoginConfiguration`: tabela `UserKinkExternalLogins` (schema `kink_consent`), `Provider` max 32, `ProviderSubject` max 255, índices únicos (`Provider`,`ProviderSubject`) e (`UserKinkId`,`Provider`).
- Gerar migration pelo `KinkConsentManagerDbContextPostgreSqlFactory`; revisar SQL (`DROP NOT NULL`, recriação do índice filtrado).
- `Down` documentado: falha se houver linhas com `EmailHash`/`PasswordHash` nulos.
- Confirmar que `HardDeleteWithCascadeAsync` remove `UserKinkExternalLogins`.

**DoD:** `dotnet ef migrations script` revisado; migration aplica em banco limpo e em banco com dados existentes.

### GA-B2 — Validador local (espelho do SDK)

```csharp
public interface IExternalIdentityTokenValidator
{
    string Provider { get; }
    Task<ExternalIdentityValidationResult> ValidateAsync(string idToken, CancellationToken cancellationToken = default);
}

public sealed record ExternalIdentityPrincipal(string Provider, string Subject);

public sealed record ExternalIdentityValidationResult(
    bool Succeeded,
    ExternalIdentityPrincipal? Principal,
    ExternalIdentityFailureReason FailureReason);

public enum ExternalIdentityFailureReason { None, InvalidToken, ProviderUnavailable, Disabled }
```

`GoogleIdTokenValidator`:

1. Retorna `Disabled` se `!Enabled` ou `ClientIds` vazio.
2. `ConfigurationManager<OpenIdConnectConfiguration>` (singleton) com `OpenIdConnectConfigurationRetriever` e `HttpDocumentRetriever { RequireHttps = true }`; falha de fetch ⇒ `ProviderUnavailable`.
3. `JsonWebTokenHandler.ValidateTokenAsync` com `TokenValidationParameters`: `ValidIssuers`, `ValidAudiences = ClientIds`, `IssuerSigningKeys = config.SigningKeys`, `ValidateLifetime = true`, `RequireExpirationTime = true`, `RequireSignedTokens = true`, `ClockSkew`.
4. Em `SecurityTokenSignatureKeyNotFoundException`: `RequestRefresh()` + uma nova tentativa (rotação de chaves).
5. Extrai **somente** `sub` (`result.Claims["sub"]`); `sub` vazio ⇒ `InvalidToken`.
6. Logs apenas com `FailureReason` e tipo da exceção — nunca token/claims.
7. Tamanho máximo do `idToken` (ex.: 4096 caracteres) validado antes do parse.

DI:

```csharp
public static IServiceCollection AddKcmGoogleIdentity(
    this IServiceCollection services, IConfiguration configuration, Action<GoogleIdentitySettings>? configure = null)
```

Registra `Configure<GoogleIdentitySettings>(configuration.GetSection(SectionName))`, `ConfigurationManager` singleton, `TryAddEnumerable(ServiceDescriptor.Singleton<IExternalIdentityTokenValidator, GoogleIdTokenValidator>())` e `IExternalIdentityTokenValidatorResolver` (resolve por `Provider`).

`appsettings.json`:

```json
"Authentication": {
  "Google": {
    "Enabled": false,
    "ClientIds": []
  }
}
```

ClientId real via variável de ambiente/App Service (`Authentication__Google__ClientIds__0`).

**DoD:** testes do validador com chaves RSA locais (token assinado em teste + `ConfigurationManager` estático).

### GA-B3 — Serviços e CQRS

**`ExternalAuthenticationService.LoginWithGoogleAsync(idToken, ip, userAgent)`**

```mermaid
flowchart TD
  start["GoogleLoginCommand"] --> validate["Validator.ValidateAsync"]
  validate -->|"falha"| err401["401 GoogleTokenInvalid ou 503"]
  validate -->|"ok"| find["ExternalLoginRepository.FindAsync google + sub"]
  find -->|"encontrado"| active{"User.IsActive?"}
  active -->|"não"| err403["403 AccountInactive"]
  active -->|"sim"| touch["LastLoginAt e LastUsedAtUtc"]
  find -->|"não"| create["Transação: UserKink + login gerado + ExternalLogin"]
  touch --> tokens["JwtTokenService + RefreshToken"]
  create --> tokens
  tokens --> resp["LoginResponseDto IsNewAccount"]
```

- Corrida no primeiro login (dois requests simultâneos): capturar violação do índice único (`23505`) e reler o vínculo, retornando a conta já criada.
- `GeneratedLoginFactory`: `RandomNumberGenerator.GetString("abcdefghijklmnopqrstuvwxyz0123456789", 8)`; até 5 tentativas com `ActiveLoginExistsAsync`.
- Emissão de tokens reutiliza exatamente o caminho de `AuthenticationService.LoginAsync` (extrair método privado comum `IssueSessionAsync(user, ip, ...)` se necessário).

**Vínculo / desvínculo** (`AccountService` ou `ExternalLoginAccountService`):

- `LinkGoogleAsync(userId, idToken)`: valida token; `sub` em outra conta ⇒ 409; conta já possui Google com outro `sub` ⇒ 409; mesmo `sub` ⇒ 200 idempotente; senão cria vínculo.
- `UnlinkGoogleAsync(userId, currentRefreshTokenHash?)`: sem vínculo ⇒ 404; `!HasPassword` ⇒ 422; remove vínculo; revoga demais refresh tokens.

**Troca de login:** `ChangeLoginAsync(userId, login)` com `ChangeLoginRequestValidator` (regras do registro), `SetLogin`, 409 em conflito.

**Ajustes em fluxos existentes:**

| Fluxo | Ajuste |
| :--- | :--- |
| `LoginAsync` (senha) | Se `!HasPassword` ⇒ executar verificação BCrypt dummy (tempo constante) e retornar 401 `Auth.InvalidCredentials` |
| `ForgotPasswordAsync` / `ResetPasswordAsync` / `ResendActivationAsync` | Busca por `EmailHash` já exclui contas Google-only; adicionar guarda explícita `HasEmail` + teste |
| `ChangePasswordAsync` | `!HasPassword` ⇒ 422 `Account.PasswordNotSet` |
| `DeleteAccountAsync` | `HasPassword` ⇒ `CurrentPassword` obrigatório (atual); senão `GoogleIdToken` obrigatório e `sub` validado deve igualar o vínculo (401 `Auth.GoogleReauthMismatch`) |
| `GetMeAsync` | Preencher `HasPassword`, `HasEmail`, `LinkedProviders` |
| Seeders | Continuam criando contas com senha/e-mail |

**Controllers:**

```csharp
[HttpPost("google")]
[AllowAnonymous]
[EnableRateLimiting(/* política de auth existente */)]
public Task<IActionResult> GoogleLogin([FromBody] GoogleLoginRequestDto request, CancellationToken ct)
```

`AccountsController`: `POST external-logins/google`, `DELETE external-logins/google`, `PATCH login`.

**DoD:** RN-GA-01..RN-GA-13 implementadas; Swagger/OpenAPI atualizado.

### GA-B4 — Testes

- `FakeExternalIdentityTokenValidator` registrado no `CustomWebApplicationFactory` (mapeia tokens de teste → `sub`).
- Unit (`KinkConsentManager.Core.Tests`):
  - `GoogleIdTokenValidatorTests`: válido; `aud` errado; `iss` errado; expirado; assinatura inválida; sem `sub`; disabled; JWKS indisponível; rotação de chave.
  - `ExternalAuthenticationServiceTests`: conta existente; criação; inativa; colisão de login; corrida `23505`.
  - `AccountServiceTests`: vínculo (ok/idempotente/409×2), desvínculo (ok/404/422), troca de login, exclusão por senha e por reauth (ok/mismatch/sem credencial), alterar senha sem senha.
  - `AuthenticationServiceTests`: login por senha em conta sem senha ⇒ 401; forgot/resend não enviam e-mail.
  - Teste "Zero-PII": logger capturado não contém `id_token` nem `sub`.
- Integration (`KinkConsentManager.API.Tests`):
  - `GoogleAuthApiIntegrationTests`: CA-01..CA-10 via HTTP; `CapturingNotificationDispatchClient` confirma zero e-mails para contas Google-only.
  - `DependencyInjectionGraphTests`: validador registrado.

**DoD:** `dotnet test` verde nos dois projetos; cobertura dos novos serviços conforme diretrizes.

### GA-B5 — Replicação no SDK e troca no KCM

1. Executar o [plano do SDK](file:///C:/git/SmartCoreHub/Documentation/Features/Pendding/AUTENTICACAO%20EXTERNA%20GOOGLE%20-%20CORE.SDK/02-PLANO-IMPLEMENTACAO-BACKEND.md) (contratos em `Domain/Security/ExternalIdentity`, implementação em `Infrastructure/Security/ExternalIdentity`, `AddSmartCoreHubGoogleIdentity`).
2. Publicar nova versão do `SmartCoreHub.Core.SDK`.
3. Atualizar `backend/Directory.Packages.props`.
4. Trocar `using` local por `SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity` / `...Infrastructure.Security.ExternalIdentity` e `AddKcmGoogleIdentity` por `AddSmartCoreHubGoogleIdentity`.
5. Remover `Core/Infrastructure/Security/ExternalIdentity/` e os testes duplicados do validador (mantidos no SDK); manter testes de integração do KCM.
6. Remover `Microsoft.IdentityModel.Protocols.OpenIdConnect` do KCM se passar a vir transitivamente do SDK.

**DoD:** zero tipos duplicados; `dotnet test` verde após a troca.

---

## 5. Testes mínimos

| Camada | Casos |
| :--- | :--- |
| Validador | 9 cenários (GA-B4) |
| Serviço de login Google | existente, novo, inativo, colisão, corrida |
| Conta | vínculo ×4, desvínculo ×3, troca de login ×2, exclusão ×4, senha ×1 |
| Fluxos legados | login senha em conta Google-only, forgot/reset/resend sem e-mail |
| Integração | CA-01..CA-10 |
| Privacidade | logs sem token/`sub`; schema sem colunas de e-mail Google |

---

## 6. Riscos e mitigações (Backend)

| Risco | Mitigação |
| :--- | :--- |
| Tornar `PasswordHash`/`EmailHash` anuláveis quebra código que assume não-nulo | Nullable reference types + revisão de todos os usos + testes de regressão dos fluxos legados |
| Rollback da migration com contas Google-only | `Down` documentado; rollback só após remover/exportar essas contas |
| Indisponibilidade do JWKS do Google | Cache do `ConfigurationManager`; 503 controlado; logs sem PII |
| Rotação de chaves | `RequestRefresh` + retry único |
| Usuário perde acesso à conta Google | Aviso explícito no produto (RF-GA-08); vínculo opcional a conta com senha |
| Duplicação de contas por corrida | Índice único + tratamento de `23505` |
| ClientId vazado/errado em produção | `Enabled=false` por padrão; validação de `aud` estrita |
| Divergência entre módulo local e SDK | Contratos idênticos desde GA-B2; GA-B5 remove a cópia local |

---

## 7. Sequência sugerida

1. GA-B0 → GA-B1 (migration revisada) → GA-B2 em paralelo ao B1.
2. GA-B3 (login Google primeiro, depois vínculo/desvínculo, troca de login, exclusão, ajustes legados).
3. GA-B4 contínuo; fechar com integração.
4. Liberar frontend (GA-F1) com HTTP estável.
5. GA-B5 após a feature validada em homologação.

---

## 8. Fora de escopo deste plano

- Provedores além do Google.
- Definir senha para contas Google-only.
- MFA e alerta de novo dispositivo.
- Fluxo OAuth authorization code server-side.
- Alterações de UI (ver [Plano Frontend](./PLANO_IMPLEMENTACAO_FRONTEND.md)).
