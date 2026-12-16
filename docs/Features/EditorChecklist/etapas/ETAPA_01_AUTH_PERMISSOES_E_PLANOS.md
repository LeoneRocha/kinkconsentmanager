# Etapa 01 — Autenticação, Claims (`AccountKind` / `PlanTier`) e Política `AdminOnly`

**Onda:** `EC-W1` · **Itens:** `EC-05` a `EC-09`  
**Dependências:** Nenhuma (etapa inicial)  
**Paralelizável com:** Etapa 02

---

## 1. Objetivo e Escopo

Habilitar a identificação de perfil administrativo (`AccountKind.Admin`) e plano comercial (`PlanTier.Free` / `PlanTier.Paid`) no JWT, no `UserKinkDto`, na política de autorização `AdminOnly` do backend e nos signals reativos do `AuthService` (`isAdmin`, `planTier`) no frontend.

---

## 2. Arquivos a Criar / Alterar

| Camada | Arquivo | Alteração |
|---|---|---|
| Backend Security | `backend/Core/KinkConsentManager.Core/Service/Security/JwtTokenService.cs` | Emitir claims `account_kind`, `plan_tier` e `ClaimTypes.Role = "Admin"` quando Admin |
| Backend DTO | `backend/Core/KinkConsentManager.Core/Domain/DTOs/Authentication/UserKinkDto.cs` | Adicionar `AccountKind` e `PlanTier` |
| Backend Mapper | `backend/Core/KinkConsentManager.Core/Service/Mappings/KinkConsentManagerMapperlyMapper.cs` | Validar mapeamento automático no `MapToUserKinkDto` |
| Backend DI | `backend/Core/KinkConsentManager.Core/Service/API/DI/AuthenticationExtensions.cs` | Registrar política `AdminOnlyPolicyName = "AdminOnly"` |
| Frontend Enums | `frontend/src/app/core/models/enums/account-kind.ts`, `plan-tier.ts`, `index.ts` | Criar enums congelados base 0 com parsers |
| Frontend Model | `frontend/src/app/core/models/auth.model.ts` | Estender `AuthUser` com `accountKind?: AccountKind` e `planTier?: PlanTier` |
| Frontend Service | `frontend/src/app/core/services/auth.service.ts` | Expor `isAdmin` e `planTier` baseados em `this.user()` |
| Testes BE | `backend/Core/KinkConsentManager.Core.Tests/Service/Security/JwtTokenServiceTests.cs` | Testar claims para `General/Admin` e `Free/Paid` |
| Testes FE | `frontend/src/app/core/services/auth.service.spec.ts` | Testar `isAdmin()` e `planTier()` |

---

## 3. Especificação e Exemplos de Código

### 3.1 `JwtTokenService.cs`
```csharp
public string GenerateAccessToken(UserKink user)
{
    ArgumentNullException.ThrowIfNull(user);

    var claims = JwtAccessTokenService
        .BuildStandardAccessClaims(user.Id, user.Login, string.Empty)
        .Where(c =>
            !string.Equals(c.Type, JwtRegisteredClaimNames.Email, StringComparison.OrdinalIgnoreCase) &&
            !string.Equals(c.Type, ClaimTypes.Email, StringComparison.OrdinalIgnoreCase))
        .ToList();

    claims.Add(new Claim("login", user.Login));
    claims.Add(new Claim("account_kind", ((short)user.AccountKind).ToString(CultureInfo.InvariantCulture)));
    claims.Add(new Claim("plan_tier", ((short)user.PlanTier).ToString(CultureInfo.InvariantCulture)));

    if (user.AccountKind == AccountKind.Admin)
    {
        claims.Add(new Claim(ClaimTypes.Role, nameof(AccountKind.Admin)));
    }

    return _accessTokens.GenerateAccessToken(claims);
}
```

### 3.2 `UserKinkDto.cs`
```csharp
public sealed record UserKinkDto(
    long Id,
    string Login,
    bool IsActive,
    DateTime CreatedAt,
    DateTime? LastLoginAt)
{
    // ...propriedades existentes
    public AccountKind AccountKind { get; init; } = AccountKind.General;
    public PlanTier PlanTier { get; init; } = PlanTier.Free;
}
```
> **Atenção:** `KinkConsentManagerMapperlyMapper` usa `[Mapper(RequiredMappingStrategy = RequiredMappingStrategy.Target)]`. Verificar no build que todas as propriedades de destino de `UserKinkDto` compilam sem warnings `RMG`.

### 3.3 `AuthenticationExtensions.cs`
```csharp
public static class AuthenticationExtensions
{
    private const string BearerPolicyName = "Bearer";
    public const string AdminOnlyPolicyName = "AdminOnly";

    public static IServiceCollection AddJwtAuthentication(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(services);
        ArgumentNullException.ThrowIfNull(configuration);

        services.AddAuthorizationBuilder()
            .AddPolicy(AdminOnlyPolicyName, policy =>
                policy.RequireAuthenticatedUser()
                      .RequireClaim("account_kind", ((short)AccountKind.Admin).ToString(CultureInfo.InvariantCulture)));

        return services.AddSmartCoreHubJwtAuthentication(/* parâmetros existentes */);
    }
}
```

### 3.4 Frontend (`account-kind.ts`, `plan-tier.ts`, `auth.model.ts`, `auth.service.ts`)

```ts
// frontend/src/app/core/models/enums/account-kind.ts
export enum AccountKind {
  General = 0,
  Admin = 1,
}

// frontend/src/app/core/models/enums/plan-tier.ts
export enum PlanTier {
  Free = 0,
  Paid = 1,
}
```

```ts
// Em frontend/src/app/core/models/auth.model.ts (interface AuthUser):
readonly accountKind?: AccountKind;
readonly planTier?: PlanTier;

// Em frontend/src/app/core/services/auth.service.ts (usando this.user = this.select('user')):
readonly isAdmin = computed(() => this.user()?.accountKind === AccountKind.Admin);
readonly planTier = computed(() => this.user()?.planTier ?? PlanTier.Free);
```

---

## 4. Critérios de Aceite e Validação

- [ ] Token JWT para `AccountKind.General` contém `account_kind = "0"` e `plan_tier = "0"` (ou `"1"`), sem claim `Role = Admin`.
- [ ] Token JWT para `AccountKind.Admin` contém `account_kind = "1"` e `Role = "Admin"`.
- [ ] `AuthService.isAdmin()` retorna `true` apenas quando `this.user()?.accountKind === AccountKind.Admin`.
- [ ] Regra do `0`: `this.user()?.planTier ?? PlanTier.Free` nunca usa falsy check (`if (planTier)`).
- **Comandos:**
  - `backend/`: `dotnet build KinkConsentManager.sln -c Release` e `dotnet test KinkConsentManager.sln -c Release`
  - `frontend/`: `npx.cmd tsc -p tsconfig.app.json --noEmit` e `npm.cmd run test:ci -- auth.service.spec.ts`

---

## 5. Prompt Pronto para Delegação

> Implemente a **Etapa 01** da feature `EditorChecklist` conforme `docs/Features/EditorChecklist/etapas/ETAPA_01_AUTH_PERMISSOES_E_PLANOS.md` e `docs/PROJECT_GUIDELINES.md`. Em `backend/`, emita `account_kind` e `plan_tier` em `JwtTokenService`, adicione `AccountKind` e `PlanTier` em `UserKinkDto`, e registre a política `AdminOnly` em `AuthenticationExtensions`. Em `frontend/`, crie `AccountKind` e `PlanTier`, estenda `AuthUser` e adicione `isAdmin` e `planTier` em `AuthService` usando `this.user()`. Escreva testes NUnit e Jest, valide os builds/testes e marque `EC-05` a `EC-09` em `CHECKLIST_IMPLEMENTACAO_PROGRESSO.md`.
