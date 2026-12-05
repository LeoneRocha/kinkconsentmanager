# Checklist de Implementação e Progresso — Perfil do Usuário

**Projeto:** KinkConsentManager  
**Documento:** Orquestração por Ondas, Rastreamento de Tarefas, Testes e Critérios de Pronto (DoD)  
**Versão:** 1.0  
**Data:** 5 de Dezembro de 2026  
**Status Geral:** ⬜ Pendente (0%)  
**Documentos Relacionados:**  
- [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md)  
- [PLANO_IMPLEMENTACAO.md](./PLANO_IMPLEMENTACAO.md)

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
| **B0 — Contratos & Localização** | Enums, DTOs, MessageKeys, resx, catálogos | 5 | 0 | ⬜ Pendente |
| **B1 — Persistência** | Entity, Fluent, Migration, backfill | 4 | 0 | ⬜ Pendente |
| **B2 — Domínio** | Repo, Service, Validator, CQRS, DI | 5 | 0 | ⬜ Pendente |
| **B3 — API & Testes BE** | Controller, unit, integration | 4 | 0 | ⬜ Pendente |
| **F0 — Models, Rotas & i18n** | TS, rotas, dicionários | 3 | 0 | ⬜ Pendente |
| **F1 — Profile API Service** | HTTP GET/PUT + specs | 2 | 0 | ⬜ Pendente |
| **F2 — Página & UX** | Form seções + nav | 4 | 0 | ⬜ Pendente |
| **F3 — QA Frontend** | Jest, check:i18n, tsc, build:prod | 4 | 0 | ⬜ Pendente |
| **INT — Integração Final** | Smoke E2E, DoD, (arquivar Feito/ depois) | 3 | 0 | ⬜ Pendente |

**Total:** 0 / 34 tarefas · **0%**

---

## 3. Checklist detalhado

### B0 — Contratos & Localização

- [ ] `AccountKind` + `PlanTier` enums
- [ ] DTOs `UpsertUserKinkProfileRequestDto` / `UserKinkProfileDto`
- [ ] `ProfileMessageKeys` + `ProfileMessages*.resx` (todas as culturas)
- [ ] `UserProfileCatalogs` (roles, pain, experience, relationship, locations, interests)
- [ ] Paridade resx / build Core OK

**DoD B0:** `dotnet build` Core sem erros; chaves presentes nos resx.

### B1 — Persistência

- [ ] Props `AccountKind` / `PlanTier` em `UserKink` + config EF
- [ ] Entidade `UserKinkProfile` + Fluent config + índices
- [ ] Migration Up/Down + backfill defaults em `UserKinks`
- [ ] Navigation `UserKink.Profile`

**DoD B1:** `dotnet ef database update` (Dev) aplica sem erro; unique `UserKinkId`.

### B2 — Domínio

- [ ] `IUserKinkProfileRepository` + implementação
- [ ] `UpsertUserKinkProfileRequestValidator` (Fluent)
- [ ] `IUserKinkProfileService` / service (GET 404 / PUT upsert)
- [ ] CQRS Get + Upsert handlers
- [ ] DI + register seta defaults General/Free

**DoD B2:** Unit tests validator + service verdes.

### B3 — API & Testes BE

- [ ] `ProfilesController` `GET/PUT /api/v1/profile`
- [ ] Unit controller (dispatcher)
- [ ] Integration: 404 → PUT → GET → update
- [ ] Suite Core + API verdes no filtro profile

**DoD B3:** Integration autentica e cumpre CA-01..CA-05.

### F0 — Models, Rotas & i18n

- [ ] `user-profile.model.ts` + export
- [ ] `APP_ROUTE_*` `/profile` + guard
- [ ] i18n `pages/profile` (todas as culturas) + nav label

**DoD F0:** `npm run check:i18n` OK.

### F1 — Profile API Service

- [ ] `profile-api.service.ts` GET/PUT
- [ ] Specs Jest unwrap / erros

**DoD F1:** Specs do serviço verdes.

### F2 — Página & UX

- [ ] `profile-page` standalone OnPush
- [ ] Seções do formulário (nick, roles, dor, experiências, relacionamento, locais, interesses)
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
