# Plano de Implementação — Perfil do Usuário (`UserKinkProfile`)

**Projeto:** KinkConsentManager  
**Documento:** Plano técnico FE/BE — ondas, arquivos-alvo e testes  
**Versão:** 1.0  
**Data:** 5 de Dezembro de 2026  
**Status:** Documentação pronta; implementação pendente  
**Documento Funcional Vinculado:** [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [CHECKLIST_IMPLEMENTACAO_PROGRESSO.md](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)

---

## 1. Diretrizes

1. **Service orquestra; FluentValidation valida** — espelhar padrão de checklist/share.
2. **Profile opcional** — register/activate **não** cria linha em `UserKinkProfiles`.
3. **Enums de conta em `UserKink`** — `AccountKind`, `PlanTier` com defaults; cliente **não** altera no PUT de profile.
4. **Catálogos estáticos** — constantes C# + i18n; validar IDs no validator.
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
| **B0** | `AccountKind`, `PlanTier`; DTOs profile; `ProfileMessageKeys` + `ProfileMessages*.resx`; classe estática de catálogos | — |
| **B1** | `UserKinkProfile` entity; colunas em `UserKink`; EF config; migration + backfill defaults | B0 |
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
| Enums | `Domain/Enums/AccountKind.cs`, `Domain/Enums/PlanTier.cs` |
| Catálogos | `Domain/Catalogs/UserProfileCatalogs.cs` (roles, pain, experience, relationship, locations, interests) |
| Entidade | `Domain/Entities/UserKinkProfile.cs` + props em `UserKink.cs` |
| Config EF | `Infrastructure/Data/Configurations/UserKinkProfileConfiguration.cs` + ajuste `UserKinkConfiguration` |
| Migration | `Infrastructure/Migrations/PostgreSql/*_AddUserProfileAndAccountEnums.cs` |
| DTOs | `Domain/DTOs/Profiles/UserKinkProfileDtos.cs` |
| MessageKeys | `Domain/Localization/MessageKeys/ProfileMessageKeys.cs` |
| Resx | `Infrastructure/Localization/Resources/ProfileMessages*.resx` |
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
| i18n | `assets/i18n/pages/profile/*.json` (+ chaves common se nav) |
| Specs | page + api service |

---

## 4. Detalhamento técnico por onda

### B0 — Contratos

- DTOs conforme levantamento §9.
- MessageKeys + resx em todas as culturas existentes (`en` default + `pt-BR`, `pt-PT`, `es-ES`, `de-DE`, `fr-FR`, `it-IT`, `ja-JP`, `zh-CN`, `ru-RU`).
- `UserProfileCatalogs` com `HashSet`/`FrozenSet` para validação O(1).

### B1 — Persistência

- Migration:
  1. Add `AccountKind`, `PlanTier` em `UserKinks` NOT NULL default 0.
  2. Backfill explícito `UPDATE ... SET "AccountKind" = 0, "PlanTier" = 0` se necessário.
  3. Create `UserKinkProfiles` + unique index + FK cascade.
- Navigation: `UserKink.Profile` (`UserKinkProfile?`).

### B2 — Domínio

- `GetAsync(userKinkId)` → NotFound se null.
- `UpsertAsync(userKinkId, request)` → validate → create or update; retornar DTO incluindo `AccountKind`/`PlanTier` lidos de `UserKink`.
- FluentValidation: DisplayName length; roles count ≥ 1; cada ID ∈ catálogo; escalas single ∈ catálogo; arrays sem dup.

### B3 — API & testes

- Controller `[Authorize]`, `UserClaimsHelper.TryGetUserId`.
- Unit: validator (IDs inválidos, roles vazio); service create/update/notfound.
- Integration: register → GET 404 → PUT 200 → GET 200 → PUT update Id estável.

### F0–F3 — Frontend

- Formulário com `signal`/`forms` alinhado ao design system existente (sem cards no hero; página utilitária — seguir padrões de auth forms / settings).
- Multi-selects acessíveis (`aria-label`, títulos).
- Após PUT sucesso: feedback + atualizar estado local do form.

---

## 5. Testes mínimos

| Camada | Caso |
| :--- | :--- |
| Validator | DisplayName vazio; roles []; role inventada; pain inválido; interest inválido; payload ok |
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
| Uso prematuro de Admin/Paid | RN-PF-10: não expor edição; não gatear nesta onda |
| JSON arrays inválidos | Validar desserialização + set semantics no service |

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
