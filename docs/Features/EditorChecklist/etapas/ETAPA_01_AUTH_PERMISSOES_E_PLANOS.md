# Etapa 01 — Autenticação, Claims (`AccountKind` / `PlanTier`) e Política `AdminOnly`

**Onda:** `EC-W1` · **Itens:** `EC-05` a `EC-09`  
**Dependências:** Nenhuma (etapa inicial)  
**Paralelizável com:** Etapa 02 (desde que respeite os mesmos enums `AccountKind` e `PlanTier` já existentes)

---

## 1. Objetivo e Escopo

Habilitar a identificação de perfil administrativo (`AccountKind.Admin`) e plano comercial (`PlanTier.Free` / `PlanTier.Paid`) tanto no token JWT e respostas de autenticação da API quanto no estado reativo do frontend (`AuthService`), criando a política `AdminOnly` no backend para proteger `/manager`.

---

## 2. Arquivos a Alterar

| Camada | Arquivo | Alteração |
|---|---|---|
| Backend Security | `backend/Core/KinkConsentManager.Core/Service/Security/JwtTokenService.cs` | Emitir claims `account_kind` e `plan_tier` (+ `ClaimTypes.Role` = `Admin` quando `AccountKind.Admin`) |
| Backend DTO | `backend/Core/KinkConsentManager.Core/Domain/DTOs/Authentication/UserKinkDto.cs` | Adicionar `AccountKind` e `PlanTier` |
| Backend Mapper | `backend/Core/KinkConsentManager.Core/Service/Mappings/KinkConsentManagerMapperlyMapper.cs` | Garantir mapeamento explícito/automático de `AccountKind` e `PlanTier` |
| Backend DI | `backend/Core/KinkConsentManager.Core/Service/API/DI/AuthenticationExtensions.cs` | Registrar política `AdminOnly` (`AdminOnlyPolicyName = "AdminOnly"`) |
| Frontend Enums | `frontend/src/app/core/models/enums/account-kind.ts`, `plan-tier.ts`, `index.ts` | Criar enums TypeScript congelados equivalentes aos do C# |
| Frontend Model | `frontend/src/app/core/models/auth.model.ts` | Estender `AuthUser` com `accountKind?: AccountKind` e `planTier?: PlanTier` |
| Frontend Service | `frontend/src/app/core/services/auth.service.ts` | Expor signals computados `isAdmin` e `planTier` (com fallback seguro) |
| Testes BE | `backend/Core/KinkConsentManager.Core.Tests/Service/Security/JwtTokenServiceTests.cs` (e testes de Mapper/DI) | Validar emissão das claims e ausência de PII |
| Testes FE | `frontend/src/app/core/services/auth.service.spec.ts` | Validar `isAdmin()` e `planTier()` para `General`/`Admin` e `Free`/`Paid` |

---

## 3. Especificação Técnica Detalhada

### 3.1 `JwtTokenService`
Em `GenerateAccessToken(UserKink user)`:
- Manter remoção estrita de e-mail (`LGPD`).
- Adicionar:
  - `new Claim("account_kind", ((short)user.AccountKind).ToString(CultureInfo.InvariantCulture))`
  - `new Claim("plan_tier", ((short)user.PlanTier).ToString(CultureInfo.InvariantCulture))`
  - Quando `user.AccountKind == AccountKind.Admin`, adicionar `new Claim(ClaimTypes.Role, nameof(AccountKind.Admin))`.

### 3.2 `UserKinkDto` e Mapperly
Em `UserKinkDto`:
```csharp
public AccountKind AccountKind { get; init; } = AccountKind.General;
public PlanTier PlanTier { get; init; } = PlanTier.Free;
```
No `KinkConsentManagerMapperlyMapper`: como `UserKink` possui `AccountKind` e `PlanTier`, o Mapperly mapeia automaticamente no `MapToUserKinkDto(UserKink source)`. Caso algum teste de resposta de login/sessão faça construção manual de `UserKinkDto`, garantir preenchimento consistente.

### 3.3 Política `AdminOnly`
Em `AuthenticationExtensions.cs`:
- Declarar `public const string AdminOnlyPolicyName = "AdminOnly";`.
- Configurar no pipeline de autorização:
  - Exigir usuário autenticado (`RequireAuthenticatedUser()`).
  - Exigir claim `"account_kind"` com valor `"1"` (`((short)AccountKind.Admin).ToString(CultureInfo.InvariantCulture)`).
- Nota de segurança: `AccountKind` não é PII; nos controllers administrativos, opcionalmente revalidar `user.AccountKind == AccountKind.Admin` contra o repositório em operações sensíveis.

### 3.4 Frontend (`AuthUser`, Enums e `AuthService`)
- `AccountKind`: `General = 0`, `Admin = 1` (Regra do `0`: usar comparação explícita `=== AccountKind.Admin`).
- `PlanTier`: `Free = 0`, `Paid = 1` (Regra do `0`: `this.currentUser()?.planTier ?? PlanTier.Free`).
- `AuthService`:
  - `readonly isAdmin = computed(() => this.currentUser()?.accountKind === AccountKind.Admin);`
  - `readonly planTier = computed(() => this.currentUser()?.planTier ?? PlanTier.Free);`

---

## 4. Critérios de Aceite e Validação

- [ ] Token JWT de usuário `General` contém `account_kind = "0"` e `plan_tier = "0"` (ou `"1"`), sem claim `Role=Admin`.
- [ ] Token JWT de usuário `Admin` contém `account_kind = "1"` e `Role = "Admin"`.
- [ ] `GET /api/v1/auth/me` (ou login/refresh) retorna `accountKind` e `planTier` no JSON.
- [ ] `AuthService.isAdmin()` e `AuthService.planTier()` respondem reativamente via `computed`.
- **Comandos de validação:**
  - Backend: `dotnet build KinkConsentManager.sln -c Release` e `dotnet test KinkConsentManager.sln -c Release` (em `backend/`).
  - Frontend: `npx.cmd tsc -p tsconfig.app.json --noEmit` e `npm.cmd run test:ci -- auth.service.spec.ts` (em `frontend/`).

---

## 5. Prompt Pronto para Delegação

> Implemente a **Etapa 01** da feature `EditorChecklist` seguindo `docs/Features/EditorChecklist/etapas/ETAPA_01_AUTH_PERMISSOES_E_PLANOS.md`, `CLAUDE.md` e `docs/PROJECT_GUIDELINES.md`. Adicione as claims `account_kind` e `plan_tier` no `JwtTokenService`, exponha `AccountKind` e `PlanTier` em `UserKinkDto`, configure a política `AdminOnly` em `AuthenticationExtensions`, e crie os enums/signals equivalentes em `frontend/src/app/core/`. Ao concluir, execute os builds e testes unitários de escopo no backend e frontend e atualize os itens `EC-05` a `EC-09` em `CHECKLIST_IMPLEMENTACAO_PROGRESSO.md`.
