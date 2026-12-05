# Checklist de Implementação e Progresso — Perfil do Usuário

**Projeto:** KinkConsentManager  
**Documento:** Orquestração por Ondas, Rastreamento de Tarefas, Testes e Critérios de Pronto (DoD)  
**Versão:** 2.2  
**Data:** 5 de Dezembro de 2026  
**Status Geral:** ✅ Perfil B/F pronto (INT smoke API verde); trilha S pendente  
**Documentos Relacionados:**  
- [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md)  
- [PLANO_IMPLEMENTACAO.md](./PLANO_IMPLEMENTACAO.md) (índice)  
- [PLANO_IMPLEMENTACAO_BACKEND.md](./PLANO_IMPLEMENTACAO_BACKEND.md)  
- [PLANO_IMPLEMENTACAO_FRONTEND.md](./PLANO_IMPLEMENTACAO_FRONTEND.md)  
- [../ALTERAR_SENHA_E_EXCLUSAO_CONTA/PLANO_IMPLEMENTACAO.md](../ALTERAR_SENHA_E_EXCLUSAO_CONTA/PLANO_IMPLEMENTACAO.md) · [checklist conta](../ALTERAR_SENHA_E_EXCLUSAO_CONTA/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)

---

## 1. Visão das Ondas

```mermaid
flowchart LR
  subgraph BE ["Backend"]
    B0["B0 Contratos"]
    B1["B1 Migration"]
    B2["B2 Domínio"]
    B3["B3 API/Tests"]
    B0 --> B1 --> B2 --> B3
  end
  subgraph FE ["Frontend"]
    F0["F0 Models/i18n"]
    F1["F1 API"]
    F2["F2 Página"]
    F3["F3 QA"]
    F0 --> F1 --> F2 --> F3
  end
  B3 -.->|"contratos HTTP estáveis"| F1
  B3 --> INT["INT Smoke + DoD"]
  F3 --> INT
```

---

## 2. Painel de Progresso por Trilha

| Trilha | Escopo | Tarefas | Concluídas | Status Geral |
| :--- | :--- | :---: | :---: | :---: |
| **B0 — Contratos & Localização** | Enums + objetos multi (Kind+CustomText), Metadata, DTOs, resx, catálogo roles | 9 | 9 | ✅ |
| **B1 — Persistência** | Entity (`Metadata jsonb`), Fluent conversion, Migration, backfill | 4 | 4 | ✅ |
| **B2 — Domínio** | Repo, Service, Validator, CQRS, DI | 5 | 5 | ✅ |
| **B3 — API & Testes BE** | Controller, unit, integration | 4 | 4 | ✅ |
| **F0 — Models, Rotas & i18n** | TS, rotas, dicionários | 3 | 3 | ✅ |
| **F1 — Profile API Service** | HTTP GET/PUT + specs | 2 | 2 | ✅ |
| **F2 — Página & UX** | Form seções + nav | 4 | 4 | ✅ |
| **F3 — QA Frontend** | Jest, check:i18n, tsc, build:prod | 4 | 4 | ✅ |
| **INT — Integração Final** | Smoke E2E, DoD, (arquivar Feito/ depois) | 3 | 2 | [/] |
| **S — Senha + exclusão LGPD** | Trilha dedicada (ver pasta conta) | 18 | 0 | ⬜ Pendente |

**Total perfil (B/F/INT):** 37 / 38 · **~97%** · **Trilha S (conta):** 0 / 18 · **0%** (checklist em [ALTERAR_SENHA_E_EXCLUSAO_CONTA](../ALTERAR_SENHA_E_EXCLUSAO_CONTA/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md))

---

## 3. Checklist detalhado

### B0 — Contratos & Localização

- [x] `AccountKind` + `PlanTier` enums
- [x] Enum `ProfilePainTolerance` (wire: `dont_know` + `very_low`…`very_high`; label “Não sei dizer”)
- [x] Enum `ProfileExperienceLevel` (wire: `none`, `0_3`, `3_5`, `5_10`, `10_plus`, `custom`)
- [x] Enums kind `ProfileRelationshipTypeKind` / `ProfileLocationKind` / `ProfileInterestCategoryKind` (+ `Custom`)
- [x] Objetos item `ProfileRelationshipType` / `ProfileLocation` / `ProfileInterestCategory` (`Kind` + `CustomText`) + Metadata (sem textos soltos no root)
- [x] DTOs com listas de objetos `{ kind, customText }` + anos de experiência; Roles string[]
- [x] `ProfileMessageKeys` + `ProfileMessages*.resx` (todas as culturas; labels de todos os enums de perfil)
- [x] `UserProfileCatalogs` (roles via `participantRoles`; demais via enums)
- [x] Paridade resx / build Core OK

**DoD B0:** `dotnet build` Core sem erros; chaves `Profile.PainTolerance.*` / `Experience.*` / `RelationshipType.*` / `Location.*` / `InterestCategory.*` nos resx.

### B1 — Persistência

- [x] Props `AccountKind` / `PlanTier` em `UserKink` + config EF
- [x] Entidade `UserKinkProfile` (`DisplayName` + `Metadata`) + Fluent `jsonb` + `HasConversion`
- [x] Migration Up/Down: tabela profile com coluna `Metadata jsonb`; backfill defaults em `UserKinks`
- [x] Navigation `UserKink.Profile`

**DoD B1:** Migration `AddUserProfileAndAccountEnums` gerada; unique `UserKinkId` + CASCADE; round-trip Metadata tipado.

### B2 — Domínio

- [x] `IUserKinkProfileRepository` + implementação
- [x] `UpsertUserKinkProfileRequestValidator` (Fluent no DTO achatado)
- [x] `IUserKinkProfileService` / service (GET 404 / PUT upsert; map DTO ↔ `Metadata`)
- [x] CQRS Get + Upsert handlers
- [x] DI + register seta defaults General/Free

**DoD B2:** Unit tests validator + service verdes.

### B3 — API & Testes BE

- [x] `ProfilesController` `GET/PUT /api/v1/profile`
- [x] Unit controller (dispatcher)
- [x] Integration: 404 → PUT → GET → update
- [x] Suite Core + API verdes no filtro profile

**DoD B3:** Integration autentica e cumpre ciclo GET/PUT com Id estável.

### F0 — Models, Rotas & i18n

- [x] `user-profile.model.ts` + export
- [x] `APP_ROUTE_*` `/profile` + guard
- [x] i18n `pages/profile` (todas as culturas; `painTolerance.*`, `experienceLevels.*`, `relationshipTypes.*`, `locations.*`, `interestCategories.*` + form) + nav label

**DoD F0:** `npm run check:i18n` OK; selects/multi resolvem label via i18n.

### F1 — Profile API Service

- [x] `profile-api.service.ts` GET/PUT
- [x] Specs Jest unwrap / erros

**DoD F1:** Specs do serviço verdes.

### F2 — Página & UX

- [x] `profile-page` standalone OnPush
- [x] Seções do formulário (nick, roles, dor, experiências + anos se custom, multi objetos relacionamento/locais/interesses com texto no item custom)
- [x] Load GET (404 → form vazio) + Save PUT
- [x] Link Perfil no shell autenticado
- [x] Área Conta reservada (Alterar senha / Apagar conta desabilitados; trilha S)

**DoD F2:** Página `/profile` + nav Perfil + área Conta reservada (lógica senha/exclusão na trilha S).

### F3 — QA Frontend

- [x] Specs page / form críticos
- [x] `npm run check:i18n`
- [x] `npx tsc --noEmit` (ou pipeline equivalente)
- [x] `npm run build:prod`

**DoD F3:** specs profile + build:prod verdes.

### INT — Integração Final

- [x] Smoke API: register → activate → login → GET 404 → PUT → GET → update (Id estável) via `ProfilesApiIntegrationTests`
- [x] Confirmar defaults AccountKind/PlanTier no DTO de resposta (General/Free)
- [ ] Mover pasta para `Feito/` quando produto autorizar (browser smoke manual residual)

**DoD INT:** CA API cobertos por integration; arquivamento `Feito/` pendente de autorização.

### S — Senha + exclusão de conta (LGPD)

Progresso e DoD detalhados em [../ALTERAR_SENHA_E_EXCLUSAO_CONTA/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md](../ALTERAR_SENHA_E_EXCLUSAO_CONTA/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md).

- [ ] S0–S2 Backend (change password + delete account + cascade)
- [ ] S3 Frontend (seções em `/profile`)
- [ ] S4 Smoke LGPD: conta com profile/checklist/share → DELETE → zero residual

---

## 4. Legenda

| Símbolo | Significado |
| :--- | :--- |
| ⬜ | Pendente |
| [/] | Em progresso |
| ✅ | Concluído |

---

## 5. Notas de acompanhamento

| Data | Nota |
| :--- | :--- |
| 2026-12-05 | Documentação F0 criada; implementação ainda não iniciada. |
| 2026-12-05 | Preferências consolidadas em coluna única `Metadata` (jsonb) com objeto tipado `UserKinkProfileMetadata` no EF. |
| 2026-12-05 | `TheoreticalExperience` / `PracticalExperience` passam a enum compartilhado `ProfileExperienceLevel` com labels em resx + FE i18n. |
| 2026-12-05 | `PainTolerance` passa a enum `ProfilePainTolerance` com labels em resx + FE i18n (mesmo padrão das experiências). |
| 2026-12-05 | `RelationshipTypes` / `Locations` / `InterestCategories` passam a arrays de enums tipados + i18n; Roles permanecem strings de `participantRoles`. |
| 2026-12-05 | `ProfilePainTolerance` ganha opção inicial `DontKnow` (`dont_know` / “Não sei dizer”). |
| 2026-12-05 | `ProfileExperienceLevel` ganha `Custom` (`custom`); anos em `TheoreticalExperienceYears` / `PracticalExperienceYears` (0–99, obrigatórios só se custom). |
| 2026-12-05 | `ProfileRelationshipType` ganha opção inicial `NotInformed` (`not_informed` / “Não informado”), exclusiva no array. |
| 2026-12-05 | `ProfileRelationshipType` ganha `Custom` (`custom`); texto livre em `RelationshipTypeCustomText` (1–80, obrigatório só se custom). |
| 2026-12-05 | `ProfileLocation` = interesses em locais; ganha `Custom` (`custom`) + `LocationCustomText` (1–80). |
| 2026-12-05 | `CustomText` deixa o root do Metadata e passa a viver **dentro** de cada objeto `ProfileRelationshipType` / `ProfileLocation` / `ProfileInterestCategory` (`Kind` + `CustomText`); enums renomeados para `*Kind`. |
| 2026-12-05 | Plano de implementação separado em [BACKEND](./PLANO_IMPLEMENTACAO_BACKEND.md) e [FRONTEND](./PLANO_IMPLEMENTACAO_FRONTEND.md); [PLANO_IMPLEMENTACAO.md](./PLANO_IMPLEMENTACAO.md) vira índice. |
| 2026-12-05 | Trilha **Alterar senha + Apagar conta (LGPD)** em [../ALTERAR_SENHA_E_EXCLUSAO_CONTA/](../ALTERAR_SENHA_E_EXCLUSAO_CONTA/); UX na página `/profile`. |
| 2026-12-05 | Implementação B0–B3 + F0–F3 concluída (sem senha/exclusão). Migration `AddUserProfileAndAccountEnums`; `ProfilesController`; `/profile` + `authGuard`; checklist B/F atualizado. |
| 2026-12-05 | Revisão pós-entrega: a11y `[attr.title]` + i18n loading; área Conta reservada; ARCHITECTURE/README-TECNICO/PROJECT_GUIDELINES alinhados; CHANGELOG renomeado. |
