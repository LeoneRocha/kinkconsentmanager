# Checklist de Implementação e Progresso — Perfil do Usuário

**Projeto:** KinkConsentManager  
**Documento:** Orquestração por Ondas, Rastreamento de Tarefas, Testes e Critérios de Pronto (DoD)  
**Versão:** 2.1  
**Data:** 5 de Dezembro de 2026  
**Status Geral:** ⬜ Pendente (0%) — Metadata JSON tipado; multi-selects como objetos (Kind + CustomText)  
**Documentos Relacionados:**  
- [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md)  
- [PLANO_IMPLEMENTACAO.md](./PLANO_IMPLEMENTACAO.md) (índice)  
- [PLANO_IMPLEMENTACAO_BACKEND.md](./PLANO_IMPLEMENTACAO_BACKEND.md)  
- [PLANO_IMPLEMENTACAO_FRONTEND.md](./PLANO_IMPLEMENTACAO_FRONTEND.md)  
- [PLANO_IMPLEMENTACAO_ALTERAR_SENHA_E_EXCLUSAO_CONTA.md](./PLANO_IMPLEMENTACAO_ALTERAR_SENHA_E_EXCLUSAO_CONTA.md)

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
| **B0 — Contratos & Localização** | Enums + objetos multi (Kind+CustomText), Metadata, DTOs, resx, catálogo roles | 9 | 0 | ⬜ Pendente |
| **B1 — Persistência** | Entity (`Metadata jsonb`), Fluent conversion, Migration, backfill | 4 | 0 | ⬜ Pendente |
| **B2 — Domínio** | Repo, Service, Validator, CQRS, DI | 5 | 0 | ⬜ Pendente |
| **B3 — API & Testes BE** | Controller, unit, integration | 4 | 0 | ⬜ Pendente |
| **F0 — Models, Rotas & i18n** | TS, rotas, dicionários | 3 | 0 | ⬜ Pendente |
| **F1 — Profile API Service** | HTTP GET/PUT + specs | 2 | 0 | ⬜ Pendente |
| **F2 — Página & UX** | Form seções + nav | 4 | 0 | ⬜ Pendente |
| **F3 — QA Frontend** | Jest, check:i18n, tsc, build:prod | 4 | 0 | ⬜ Pendente |
| **INT — Integração Final** | Smoke E2E, DoD, (arquivar Feito/ depois) | 3 | 0 | ⬜ Pendente |
| **S — Senha + exclusão LGPD** | Trilha dedicada (ver plano S0–S4) | 14 | 0 | ⬜ Pendente |

**Total perfil (B/F/INT):** 0 / 38 · **0%** · **Trilha S (conta):** 0 / 14 · **0%** (checklist no [plano de conta](./PLANO_IMPLEMENTACAO_ALTERAR_SENHA_E_EXCLUSAO_CONTA.md))

---

## 3. Checklist detalhado

### B0 — Contratos & Localização

- [ ] `AccountKind` + `PlanTier` enums
- [ ] Enum `ProfilePainTolerance` (wire: `dont_know` + `very_low`…`very_high`; label “Não sei dizer”)
- [ ] Enum `ProfileExperienceLevel` (wire: `none`, `0_3`, `3_5`, `5_10`, `10_plus`, `custom`)
- [ ] Enums kind `ProfileRelationshipTypeKind` / `ProfileLocationKind` / `ProfileInterestCategoryKind` (+ `Custom`)
- [ ] Objetos item `ProfileRelationshipType` / `ProfileLocation` / `ProfileInterestCategory` (`Kind` + `CustomText`) + Metadata (sem textos soltos no root)
- [ ] DTOs com listas de objetos `{ kind, customText }` + anos de experiência; Roles string[]
- [ ] `ProfileMessageKeys` + `ProfileMessages*.resx` (todas as culturas; labels de todos os enums de perfil)
- [ ] `UserProfileCatalogs` (roles via `participantRoles`; demais via enums)
- [ ] Paridade resx / build Core OK

**DoD B0:** `dotnet build` Core sem erros; chaves `Profile.PainTolerance.*` / `Experience.*` / `RelationshipType.*` / `Location.*` / `InterestCategory.*` nos resx.

### B1 — Persistência

- [ ] Props `AccountKind` / `PlanTier` em `UserKink` + config EF
- [ ] Entidade `UserKinkProfile` (`DisplayName` + `Metadata`) + Fluent `jsonb` + `HasConversion`
- [ ] Migration Up/Down: tabela profile com coluna `Metadata jsonb`; backfill defaults em `UserKinks`
- [ ] Navigation `UserKink.Profile`

**DoD B1:** `dotnet ef database update` (Dev) aplica sem erro; unique `UserKinkId`; round-trip Metadata tipado.

### B2 — Domínio

- [ ] `IUserKinkProfileRepository` + implementação
- [ ] `UpsertUserKinkProfileRequestValidator` (Fluent no DTO achatado)
- [ ] `IUserKinkProfileService` / service (GET 404 / PUT upsert; map DTO ↔ `Metadata`)
- [ ] CQRS Get + Upsert handlers
- [ ] DI + register seta defaults General/Free

**DoD B2:** Unit tests validator + service verdes (incl. Metadata round-trip).

### B3 — API & Testes BE

- [ ] `ProfilesController` `GET/PUT /api/v1/profile`
- [ ] Unit controller (dispatcher)
- [ ] Integration: 404 → PUT → GET → update
- [ ] Suite Core + API verdes no filtro profile

**DoD B3:** Integration autentica e cumpre CA-01..CA-05.

### F0 — Models, Rotas & i18n

- [ ] `user-profile.model.ts` + export
- [ ] `APP_ROUTE_*` `/profile` + guard
- [ ] i18n `pages/profile` (todas as culturas; `painTolerance.*`, `experienceLevels.*`, `relationshipTypes.*`, `locations.*`, `interestCategories.*` + form) + nav label

**DoD F0:** `npm run check:i18n` OK; selects/multi resolvem label via i18n.

### F1 — Profile API Service

- [ ] `profile-api.service.ts` GET/PUT
- [ ] Specs Jest unwrap / erros

**DoD F1:** Specs do serviço verdes.

### F2 — Página & UX

- [ ] `profile-page` standalone OnPush
- [ ] Seções do formulário (nick, roles, dor, experiências + anos se custom, multi objetos relacionamento/locais/interesses com texto no item custom)
- [ ] Load GET (404 → form vazio) + Save PUT
- [ ] Link Perfil no shell autenticado

**DoD F2:** Fluxo manual: abrir /profile, salvar, recarregar dados.

### F3 — QA Frontend

- [ ] Specs page / form críticos
- [ ] `npm run check:i18n`
- [ ] `npx tsc --noEmit` (ou pipeline equivalente)
- [ ] `npm run build:prod`

**DoD F3:** test:ci + build:prod verdes.

### INT — Integração Final

- [ ] Smoke E2E: register → login → /profile → save → reload
- [ ] Confirmar defaults AccountKind/PlanTier no banco
- [ ] Atualizar status deste checklist para 100% (mover para `Feito/` quando produto autorizar)

**DoD INT:** CA-01..CA-08 cobertos; documentação de progresso atualizada.

### S — Senha + exclusão de conta (LGPD)

Progresso e DoD detalhados em [PLANO_IMPLEMENTACAO_ALTERAR_SENHA_E_EXCLUSAO_CONTA.md](./PLANO_IMPLEMENTACAO_ALTERAR_SENHA_E_EXCLUSAO_CONTA.md) (§9).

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
| 2026-12-05 | Trilha **Alterar senha + Apagar conta (LGPD)** em [PLANO_IMPLEMENTACAO_ALTERAR_SENHA_E_EXCLUSAO_CONTA.md](./PLANO_IMPLEMENTACAO_ALTERAR_SENHA_E_EXCLUSAO_CONTA.md); UX na página `/profile`. |
