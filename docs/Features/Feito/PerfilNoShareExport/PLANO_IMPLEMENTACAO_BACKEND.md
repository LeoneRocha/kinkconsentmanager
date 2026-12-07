# Plano de Implementação Backend — Perfil no Share e nos Exports

**Projeto:** KinkConsentManager  
**Documento:** Plano técnico Backend — ondas PX-B0–PX-B3, arquivos-alvo e testes  
**Versão:** 1.0  
**Data:** 5 de Dezembro de 2026  
**Status:** PX-B0..PX-B3 implementados e verificados (`dotnet test` Core+API)  
**Documento Funcional Vinculado:** [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md)  
**Plano Frontend Vinculado:** [PLANO_IMPLEMENTACAO_FRONTEND.md](./PLANO_IMPLEMENTACAO_FRONTEND.md)  
**Checklist:** [CHECKLIST_IMPLEMENTACAO_PROGRESSO.md](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)  
**Índice:** [PLANO_IMPLEMENTACAO.md](./PLANO_IMPLEMENTACAO.md)

---

## 1. Diretrizes

1. **Opt-in explícito** — `IncludeProfile` default `false`; sem flag, payload público permanece Zero-PII só de checklist.
2. **Snapshot no share** — copiar DisplayName + Metadata no generate/regenerate/update; edições em `/profile` não alteram links existentes.
3. **Reutilizar contratos de perfil** — enums, itens `{ Kind, CustomText }` e options JSON do `UserKinkProfileMetadata` (não duplicar catálogos).
4. **Zero-PII de conta** — snapshot/DTO público nunca inclui Login, Email, `UserKinkId`, `AccountKind`, `PlanTier`.
5. **Completude do checklist inalterada** — include de perfil não relaxa RN-SH de checklist completo.
6. **Governança git** — não commit/push autônomo.

---

## 2. Ondas Backend

```mermaid
flowchart TD
  B0["PX-B0: Snapshot model + DTOs + MessageKeys"]
  B1["PX-B1: Migration + Fluent jsonb"]
  B2["PX-B2: Service share + GET público"]
  B3["PX-B3: Testes BE"]

  B0 --> B1 --> B2 --> B3
```

| Onda | Trabalho | Dependência |
| :--- | :--- | :--- |
| **PX-B0** | `SharedProfileSnapshot`, `SharedProfilePublicDto`, estender request/response share; MessageKeys/resx | — |
| **PX-B1** | Props em `UserKinkChecklistShare` + Fluent `HasConversion` + migration | PX-B0 |
| **PX-B2** | Captura de snapshot no generate/regenerate/update; map no GET público; cache invalidate | PX-B1 |
| **PX-B3** | Unit service + integration share lifecycle com/sem profile | PX-B2 |

> Após PX-B0, o FE pode iniciar PX-F0. PX-F1+ depende de PX-B3 (contratos HTTP estáveis).

---

## 3. Arquivos-alvo

| Área | Caminho sugerido |
| :--- | :--- |
| Snapshot model | `Domain/Models/SharedProfileSnapshot.cs` (ou junto a Profiles) |
| Entidade | `UserKinkChecklistShare.cs` — `IncludeProfile`, `ProfileSnapshot` |
| Config EF | `UserKinkChecklistShareConfiguration.cs` — `ProfileSnapshotJson` jsonb + conversion |
| Migration | `Infrastructure/Migrations/PostgreSql/*_AddShareIncludeProfileSnapshot.cs` |
| DTOs | Estender `GenerateChecklistShareRequestDto`, `ChecklistShareDto`, `SharedChecklistPublicDto`; novo `SharedProfilePublicDto` |
| MessageKeys | `ProfileMessageKeys` / `ChecklistMessageKeys` — `Profile.RequiredForShareInclude`, `Checklist.ShareProfileIncluded`, `Checklist.ShareProfileExcluded` |
| Resx | `ProfileMessages*.resx` e/ou `ChecklistMessages*.resx` (todas as culturas) |
| Service | `UserKinkChecklistService` (generate/revoke/get shared) — usar `IUserKinkProfileRepository` |
| Cache | `ISharedChecklistCacheService` — invalidar ao mudar include/snapshot |
| Controllers | Sem novas rotas; contratos existentes em `ChecklistsController` + `SharedChecklistsController` |
| Tests | Unit service share+profile; Integration GET público com/sem `profile` |

---

## 4. Detalhamento por onda

### PX-B0 — Contratos

- Classe `SharedProfileSnapshot` espelhando Metadata público + `DisplayName` + `CapturedAtUtc`.
- `SharedProfilePublicDto` (record Zero-PII) — levantamento §5.
- Estender:
  - `GenerateChecklistShareRequestDto` (+ `IncludeProfile = false`)
  - `UpdateChecklistShareMetadataRequestDto` (se PATCH também puder ligar/desligar include — **fechado:** permitir `IncludeProfile?` no PATCH **ou** só via POST generate; preferência: **POST generate/regenerate carrega a flag**; PATCH opcional na mesma onda se já editar Label/Expires)
  - `ChecklistShareDto` (+ `IncludeProfile`)
  - `SharedChecklistPublicDto` (+ `SharedProfilePublicDto? Profile`)
- MessageKeys + resx em todas as culturas.
- Helper de mapeamento `UserKinkProfile` / Metadata → `SharedProfileSnapshot` / `SharedProfilePublicDto` (sem AccountKind/PlanTier).

### PX-B1 — Persistência

- Migration:
  1. Add `IncludeProfile` `boolean` NOT NULL default `false`.
  2. Add `ProfileSnapshotJson` `jsonb` nullable.
  3. Backfill: linhas existentes ficam `IncludeProfile = false`, snapshot null.
- Fluent: `HasColumnType("jsonb").HasConversion(...)` reutilizando options JSON de perfil (`ProfileMetadataJsonOptions` ou options dedicadas com os mesmos converters).
- Garantir que revoke / cascade de share limpa o snapshot junto com a linha.

### PX-B2 — Domínio

- Em `GenerateShareTokenAsync` / create / regenerate:
  - Se `IncludeProfile == false` → limpar snapshot; `IncludeProfile = false`.
  - Se `IncludeProfile == true` → carregar profile do dono; se null → `422` `Profile.RequiredForShareInclude`; senão montar snapshot com `CapturedAtUtc = UtcNow` e persistir.
- Regeneração com include true → **re-snapshot** do profile atual.
- `GetSharedByTokenAsync`: se `IncludeProfile && ProfileSnapshot != null` → mapear para `SharedProfilePublicDto`; senão `Profile = null`.
- Invalidar cache L2 do token após mudança de include/snapshot.
- Não logar conteúdo do snapshot.

### PX-B3 — Testes

- Unit: include false não lê profile; include true sem profile → 422; include true com profile → snapshot preenchido; regenerate re-captura; GET público Zero-PII (sem AccountKind).
- Integration: register → profile PUT → checklist complete → share com include → GET público com `profile` → editar profile → GET público inalterado → regenerate → snapshot novo → share sem include → `profile` null.

---

## 5. Testes mínimos

| Camada | Caso |
| :--- | :--- |
| Service | include false → snapshot null; include true sem profile → 422; include true ok → snapshot; regenerate atualiza CapturedAtUtc |
| GET público | com include → `profile` preenchido; sem → `profile` null; JSON sem login/email/AccountKind/PlanTier |
| Integration | Ciclo CA-01..CA-04 e CA-08 do levantamento |

---

## 6. Riscos e mitigações (Backend)

| Risco | Mitigação |
| :--- | :--- |
| Snapshot desatualizado surpreende o dono | Copy no UI: “o link guarda uma cópia do perfil até regenerar” |
| Vazamento PII de conta | Mapper explícito; testes de ausência de campos; code review DTO público |
| Cache servir payload antigo | Invalidar cache em generate/regenerate/update include |
| Schema Metadata evoluir | Snapshot tipado versionável; defaults na desserialização |

---

## 7. Sequência sugerida

1. PX-B0 → PX-B1 (migration Dev).
2. PX-B2 → PX-B3 (API verde).
3. Liberar FE PX-F1+ com contratos HTTP estáveis.

---

## 8. Fora de escopo deste plano

- Endpoints novos além dos de share já existentes.
- Live sync snapshot ↔ PUT `/profile`.
- Share só de perfil.
- Implementação frontend (ver [PLANO_IMPLEMENTACAO_FRONTEND.md](./PLANO_IMPLEMENTACAO_FRONTEND.md)).
- Alterações em services de export (são FE).
