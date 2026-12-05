# Plano de Implementação Backend — Perfil do Usuário (`UserKinkProfile`)

**Projeto:** KinkConsentManager  
**Documento:** Plano técnico Backend — ondas B0–B3, arquivos-alvo e testes  
**Versão:** 2.1  
**Data:** 5 de Dezembro de 2026  
**Status:** Documentação pronta; implementação pendente  
**Documento Funcional Vinculado:** [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md)  
**Plano Frontend Vinculado:** [PLANO_IMPLEMENTACAO_FRONTEND.md](./PLANO_IMPLEMENTACAO_FRONTEND.md)  
**Plano Conta (senha + exclusão LGPD):** [PLANO_IMPLEMENTACAO_ALTERAR_SENHA_E_EXCLUSAO_CONTA.md](./PLANO_IMPLEMENTACAO_ALTERAR_SENHA_E_EXCLUSAO_CONTA.md)  
**Checklist:** [CHECKLIST_IMPLEMENTACAO_PROGRESSO.md](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)  
**Índice:** [PLANO_IMPLEMENTACAO.md](./PLANO_IMPLEMENTACAO.md)

---

## 1. Diretrizes

1. **Service orquestra; FluentValidation valida** — espelhar padrão de checklist/share.
2. **Profile opcional** — register/activate **não** cria linha em `UserKinkProfiles`.
3. **Enums de conta em `UserKink`** — `AccountKind`, `PlanTier` com defaults; cliente **não** altera no PUT de profile.
4. **Preferências tipadas + i18n** — single-choice enums; multi como objetos `ProfileRelationshipType` / `ProfileLocation` / `ProfileInterestCategory` (`Kind` + `CustomText`). Roles = strings de `participantRoles`.
5. **Privacidade** — dono-only; não logar arrays de preferências em detalhe.
6. **Governança git** — não commit/push autônomo.

---

## 2. Ondas Backend

```mermaid
flowchart TD
  B0["B0: Enums + DTOs + MessageKeys/resx + catálogos"]
  B1["B1: Entity + Fluent config + Migration"]
  B2["B2: Repo + Service + Validators + CQRS"]
  B3["B3: ProfileController + testes BE"]

  B0 --> B1 --> B2 --> B3
```

| Onda | Trabalho | Dependência |
| :--- | :--- | :--- |
| **B0** | Enums + objetos multi (`*Kind` + classes item); Metadata; DTOs; MessageKeys/resx; catálogo roles | — |
| **B1** | Entity (`DisplayName` + `Metadata jsonb` tipado); enums em `UserKink`; migration + backfill | B0 |
| **B2** | Repo, `IUserKinkProfileService`, validators upsert, CQRS Get/Upsert, DI | B1 |
| **B3** | `ProfilesController` (`/api/v1/profile`); unit + integration tests | B2 |

> Após B0 (contratos estáveis), o FE pode iniciar F0 em paralelo. F1+ depende de B3 (rotas HTTP estáveis).

---

## 3. Arquivos-alvo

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

---

## 4. Detalhamento por onda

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
- FK profile com **ON DELETE CASCADE** (necessário para exclusão de conta LGPD — ver [plano de conta](./PLANO_IMPLEMENTACAO_ALTERAR_SENHA_E_EXCLUSAO_CONTA.md)).

### B2 — Domínio

- `GetAsync(userKinkId)` → NotFound se null; DTO a partir de `Metadata`.
- `UpsertAsync(userKinkId, request)` → validate → montar `UserKinkProfileMetadata` → create or update; retornar DTO com `AccountKind`/`PlanTier` de `UserKink`.
- FluentValidation: DisplayName; roles ≥ 1; single-choice `IsInEnum`; cada item multi: `Kind` válido, `Kind` únicos, `CustomText` 1–80 se `Kind == Custom` senão null; `NotInformed` exclusivo em relationship; experiência `Custom` → anos 0–99.

### B3 — API & testes

- Controller `[Authorize]`, `UserClaimsHelper.TryGetUserId`.
- Unit: validator (IDs inválidos, roles vazio); service create/update/notfound.
- Integration: register → GET 404 → PUT 200 → GET 200 → PUT update Id estável.

---

## 5. Testes mínimos

| Camada | Caso |
| :--- | :--- |
| Validator | DisplayName vazio; roles []; kind inválido; `NotInformed` misturado; item `Custom` sem `customText` / texto > 80; `customText` em kind ≠ Custom; kind duplicado; experiência custom sem anos; payload ok |
| Service | GET sem profile 404; PUT cria; PUT atualiza mesmo Id; AccountKind/PlanTier no DTO |
| Integration | Ciclo GET/PUT autenticado |

---

## 6. Riscos e mitigações (Backend)

| Risco | Mitigação |
| :--- | :--- |
| Catálogos divergirem FE/BE | Validator BE como source of truth; contrato §9 do levantamento |
| Uso prematuro de Admin/Paid | RN-PF-11: não expor edição; não gatear nesta onda |
| JSON `Metadata` inválido / null | `HasConversion` com fallback `new UserKinkProfileMetadata()`; validator no upsert; testes round-trip |
| Evolução do schema Metadata | Versionar propriedades no objeto tipado; defaults em desserialização |

---

## 7. Sequência sugerida

1. B0 → B1 (migration aplicada em Dev).
2. B2 → B3 (API verde).
3. Liberar FE F1+ com contratos HTTP estáveis.

---

## 8. Fora de escopo deste plano

- Billing / alteração de `PlanTier`.
- UI admin / `AccountKind`.
- Avatar, profile público, matching social.
- Ligar automaticamente `PlanTier` aos plan-limit services (onda futura dedicada).
- Implementação frontend de perfil (ver [PLANO_IMPLEMENTACAO_FRONTEND.md](./PLANO_IMPLEMENTACAO_FRONTEND.md)).
- Endpoints de alterar senha e apagar conta (ver [PLANO_IMPLEMENTACAO_ALTERAR_SENHA_E_EXCLUSAO_CONTA.md](./PLANO_IMPLEMENTACAO_ALTERAR_SENHA_E_EXCLUSAO_CONTA.md); B1 só garante cascade do profile).
