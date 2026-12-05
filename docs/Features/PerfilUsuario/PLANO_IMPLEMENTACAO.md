# Plano de Implementação — Perfil do Usuário (`UserKinkProfile`)

**Projeto:** KinkConsentManager  
**Documento:** Plano técnico FE/BE — ondas, arquivos-alvo e testes  
**Versão:** 2.0  
**Data:** 5 de Dezembro de 2026  
**Status:** Documentação pronta; implementação pendente — Metadata JSON tipado; multi-selects como objetos (Kind + CustomText)  
**Documento Funcional Vinculado:** [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [CHECKLIST_IMPLEMENTACAO_PROGRESSO.md](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)

---

## 1. Diretrizes

1. **Service orquestra; FluentValidation valida** — espelhar padrão de checklist/share.
2. **Profile opcional** — register/activate **não** cria linha em `UserKinkProfiles`.
3. **Enums de conta em `UserKink`** — `AccountKind`, `PlanTier` com defaults; cliente **não** altera no PUT de profile.
4. **Preferências tipadas + i18n** — single-choice enums; multi como objetos `ProfileRelationshipType` / `ProfileLocation` / `ProfileInterestCategory` (`Kind` + `CustomText`). Roles = strings de `participantRoles`.
5. **Privacidade** — dono-only; não logar arrays de preferências em detalhe.
6. **Governança git** — não commit/push autônomo.

---

## 2. Ondas de Entrega

```mermaid
flowchart TD
  B0["B0: Enums + DTOs + MessageKeys/resx + catálogos"]
  B1["B1: Entity + Fluent config + Migration"]
  B2["B2: Repo + Service + Validators + CQRS"]
  B3["B3: ProfileController + testes BE"]
  F0["F0: Models + rotas + i18n"]
  F1["F1: ProfileApiService"]
  F2["F2: Página /profile + formulário"]
  F3["F3: QA FE + integração"]

  B0 --> B1 --> B2 --> B3
  B0 --> F0 --> F1 --> F2
  B3 --> F3
  F2 --> F3
```

| Onda | Trabalho | Dependência |
| :--- | :--- | :--- |
| **B0** | Enums + objetos multi (`*Kind` + classes item); Metadata; DTOs; MessageKeys/resx; catálogo roles | — |
| **B1** | Entity (`DisplayName` + `Metadata jsonb` tipado); enums em `UserKink`; migration + backfill | B0 |
| **B2** | Repo, `IUserKinkProfileService`, validators upsert, CQRS Get/Upsert, DI | B1 |
| **B3** | `ProfilesController` (`/api/v1/profile`); unit + integration tests | B2 |
| **F0** | TS models, `APP_ROUTE_URLS.profile`, dicionários i18n | B0 (contratos) |
| **F1** | `profile-api.service.ts` GET/PUT + specs | F0 + B3 rotas estáveis |
| **F2** | Feature `profile` page + form sections + nav link | F1 |
| **F3** | Jest, `check:i18n`, `tsc`, `build:prod`; smoke E2E manual | F2 + B3 |

---

## 3. Arquivos-alvo (principais)

### Backend

| Área | Caminho sugerido |
| :--- | :--- |
| Enums | `AccountKind`, `PlanTier`, `ProfilePainTolerance`, `ProfileExperienceLevel`, `ProfileRelationshipTypeKind`, `ProfileLocationKind`, `ProfileInterestCategoryKind` |
| Objetos multi | `ProfileRelationshipType`, `ProfileLocation`, `ProfileInterestCategory` (`Kind` + `CustomText`) junto ao Metadata |
| Catálogos | `Domain/Catalogs/UserProfileCatalogs.cs` (roles; kinds via `Enum.GetValues<T>()`) |
| Metadata tipado | `Domain/Models/UserKinkProfileMetadata.cs` (+ classes item) |
| Entidade | `Domain/Entities/UserKinkProfile.cs` (`DisplayName` + `Metadata`) + props em `UserKink.cs` |
| Config EF | `UserKinkProfileConfiguration.cs` — `Metadata` com `HasColumnType("jsonb")` + `HasConversion` JSON |
| Migration | `Infrastructure/Migrations/PostgreSql/*_AddUserProfileAndAccountEnums.cs` |
| DTOs | `Domain/DTOs/Profiles/UserKinkProfileDtos.cs` |
| MessageKeys | `Domain/Localization/MessageKeys/ProfileMessageKeys.cs` |
| Resx | `Infrastructure/Localization/Resources/ProfileMessages*.resx` (MessageKeys + `Profile.PainTolerance.*` / `Experience.*` / `RelationshipType.*` / `Location.*` / `InterestCategory.*`) |
| Repo | `IUserKinkProfileRepository` + implementação |
| Service | `IUserKinkProfileService` / `UserKinkProfileService` |
| Validators | `Domain/Validators/Profiles/UpsertUserKinkProfileRequestValidator.cs` |
| CQRS | `Service/Cqrs/Profiles/Commands|Queries/*` |
| Controller | `APIs/.../Controllers/V1/ProfilesController.cs` |
| DI | `WebApplicationBuilderServicesConfigure.cs` |
| Register | Ao criar usuário: setar `AccountKind.General`, `PlanTier.Free` |

### Frontend

| Área | Caminho sugerido |
| :--- | :--- |
| Models | `core/models/user-profile.model.ts` |
| Rotas | `core/routes` — `profile` |
| API | `core/services/profile-api.service.ts` |
| Feature | `features/profile/pages/profile-page/` + componentes de seção se necessário |
| Nav | Header / shell autenticado — link Perfil |
| i18n | `assets/i18n/pages/profile/*.json` (`painTolerance.*`, `experienceLevels.*`, `relationshipTypes.*`, `locations.*`, `interestCategories.*` + form/nav) |
| Specs | page + api service |

---

## 4. Detalhamento técnico por onda

### B0 — Contratos

- Enum `ProfilePainTolerance` / `ProfileExperienceLevel` (+ `*ExperienceYears` quando experiência `custom`).
- Enums kind: `ProfileRelationshipTypeKind`, `ProfileLocationKind`, `ProfileInterestCategoryKind` (incl. `Custom`).
- Classes item: `ProfileRelationshipType` / `ProfileLocation` / `ProfileInterestCategory` com `Kind` + `CustomText?` (**texto no item**, não no Metadata root).
- `UserKinkProfileMetadata` com listas desses objetos; Roles = `List<string>`; `*ExperienceYears` nullable.
- DTOs: scalars achatados; listas = arrays de objetos `{ kind, customText }` (mesmo shape do Metadata).
- MessageKeys + resx (labels dos kinds) em todas as culturas.
- `UserProfileCatalogs`: roles + `Enum.GetValues` dos `*Kind`.

### B1 — Persistência

- Migration:
  1. Add `AccountKind`, `PlanTier` em `UserKinks` NOT NULL default 0.
  2. Backfill explícito `UPDATE ... SET "AccountKind" = 0, "PlanTier" = 0` se necessário.
  3. Create `UserKinkProfiles` com `DisplayName` + **`Metadata jsonb` NOT NULL** + unique index + FK cascade.
- EF: `Property(p => p.Metadata).HasColumnType("jsonb").HasConversion(...)` — objeto tipado na entidade, string/JSON na coluna.
- Navigation: `UserKink.Profile` (`UserKinkProfile?`).

### B2 — Domínio

- `GetAsync(userKinkId)` → NotFound se null; DTO achatado a partir de `Metadata`.
- `UpsertAsync(userKinkId, request)` → validate → montar `UserKinkProfileMetadata` → create or update; retornar DTO com `AccountKind`/`PlanTier` de `UserKink`.
- FluentValidation: DisplayName; roles ≥ 1; single-choice `IsInEnum`; cada item multi: `Kind` válido, `Kind` únicos, `CustomText` 1–80 se `Kind == Custom` senão null; `NotInformed` exclusivo em relationship; experiência `Custom` → anos 0–99.

### B3 — API & testes

- Controller `[Authorize]`, `UserClaimsHelper.TryGetUserId`.
- Unit: validator (IDs inválidos, roles vazio); service create/update/notfound.
- Integration: register → GET 404 → PUT 200 → GET 200 → PUT update Id estável.

### F0–F3 — Frontend

- Formulário com `signal`/`forms` alinhado ao design system existente (sem cards no hero; página utilitária — seguir padrões de auth forms / settings).
- Select de tolerância à dor: `PROFILE_PAIN_TOLERANCES` + `profile.painTolerance.{id}`.
- Selects de experiência: `PROFILE_EXPERIENCE_LEVELS` + `profile.experienceLevels.{id}`; se `custom`, input de anos (`theoreticalExperienceYears` / `practicalExperienceYears`).
- Multi-selects montam arrays de `{ kind, customText }`; kinds via `PROFILE_*_KINDS` + i18n; seção locais = **Interesses em locais**; `not_informed` exclusivo; input de texto no item `custom` (relacionamento / locais / interesses).
- Após PUT sucesso: feedback + atualizar estado local do form.

---

## 5. Testes mínimos

| Camada | Caso |
| :--- | :--- |
| Validator | DisplayName vazio; roles []; kind inválido; `NotInformed` misturado; item `Custom` sem `customText` / texto > 80; `customText` em kind ≠ Custom; kind duplicado; experiência custom sem anos; payload ok |
| Service | GET sem profile 404; PUT cria; PUT atualiza mesmo Id; AccountKind/PlanTier no DTO |
| Integration | Ciclo GET/PUT autenticado |
| FE | API unwrap; page render seções; submit chama PUT |
| i18n | `npm run check:i18n` |

---

## 6. Riscos e mitigações

| Risco | Mitigação |
| :--- | :--- |
| Catálogos divergirem FE/BE | Fonte canônica documentada + validator BE como source of truth |
| Confusão Login vs DisplayName | UI deixa claro: Login = conta; Nick = perfil |
| Uso prematuro de Admin/Paid | RN-PF-11: não expor edição; não gatear nesta onda |
| JSON `Metadata` inválido / null | `HasConversion` com fallback `new UserKinkProfileMetadata()`; validator no upsert; testes round-trip |
| Evolução do schema Metadata | Versionar propriedades no objeto tipado; defaults em desserialização |

---

## 7. Sequência sugerida de implementação

1. B0 → B1 (migration aplicada em Dev).
2. B2 → B3 (API verde).
3. F0 → F1 → F2 em paralelo parcial após contratos estáveis.
4. F3 + smoke manual → marcar checklist → eventualmente mover pasta para `Feito/` quando 100%.

---

## 8. Fora de escopo deste plano

- Billing / alteração de `PlanTier`.
- UI admin / `AccountKind`.
- Avatar, profile público, matching social.
- Ligar automaticamente `PlanTier` aos plan-limit services (onda futura dedicada).
