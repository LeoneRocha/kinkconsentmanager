# Checklist de Implementação e Progresso — Perfil no Share e nos Exports

**Projeto:** KinkConsentManager  
**Documento:** Orquestração por Ondas, Rastreamento de Tarefas, Testes e Critérios de Pronto (DoD)  
**Versão:** 1.0  
**Data:** 5 de Dezembro de 2026  
**Status Geral:** [/] PX-B0..PX-F4 concluídas (92% — aguardando smoke E2E ao vivo e autorização de produto para arquivar em `Feito/`)  
**Documentos Relacionados:**  
- [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md)  
- [PLANO_IMPLEMENTACAO.md](./PLANO_IMPLEMENTACAO.md) (índice)  
- [PLANO_IMPLEMENTACAO_BACKEND.md](./PLANO_IMPLEMENTACAO_BACKEND.md)  
- [PLANO_IMPLEMENTACAO_FRONTEND.md](./PLANO_IMPLEMENTACAO_FRONTEND.md)

---

## 1. Visão das Ondas

```mermaid
flowchart LR
  subgraph BE ["Backend"]
    B0["PX-B0 Contratos"]
    B1["PX-B1 Migration"]
    B2["PX-B2 Domínio"]
    B3["PX-B3 Tests"]
    B0 --> B1 --> B2 --> B3
  end
  subgraph FE ["Frontend"]
    F0["PX-F0 Models/i18n"]
    F1["PX-F1 API"]
    F2["PX-F2 Share UI"]
    F3["PX-F3 Exports"]
    F4["PX-F4 QA"]
    F0 --> F1 --> F2 --> F3 --> F4
  end
  B3 -.->|"HTTP estável"| F1
  B3 --> INT["INT Smoke + DoD"]
  F4 --> INT
```

---

## 2. Painel de Progresso por Trilha

| Trilha | Escopo | Tarefas | Concluídas | Status Geral |
| :--- | :--- | :---: | :---: | :---: |
| **PX-B0 — Contratos** | Snapshot model, DTOs, MessageKeys/resx | 5 | 5 | ✅ Concluído |
| **PX-B1 — Persistência** | Colunas share + Fluent jsonb + migration | 3 | 3 | ✅ Concluído |
| **PX-B2 — Domínio** | Snapshot generate/regenerate; GET público; cache | 4 | 4 | ✅ Concluído |
| **PX-B3 — Testes BE** | Unit + integration | 3 | 3 | ✅ Concluído |
| **PX-F0 — Models & i18n** | TS + dicionários export/shared | 3 | 3 | ✅ Concluído |
| **PX-F1 — API FE** | includeProfile + profile no public DTO | 2 | 2 | ✅ Concluído |
| **PX-F2 — Share UI** | Toggle painel + seção shared page | 4 | 4 | ✅ Concluído |
| **PX-F3 — Exports** | Toggle autenticado + PDF/PNG/XLSX/CSV/Print | 5 | 5 | ✅ Concluído |
| **PX-F4 — QA FE** | Specs, check:i18n, tsc, build | 4 | 4 | ✅ Concluído |
| **INT — Integração Final** | Smoke E2E CA-01..CA-08; arquivar Feito/ | 3 | 0 | ⬜ Pendente |

**Total:** 33 / 36 · **92%**

---

## 3. Checklist detalhado

### PX-B0 — Contratos

- [x] `SharedProfileSnapshot` (DisplayName + Metadata público + `CapturedAtUtc`)
- [x] `SharedProfilePublicDto`
- [x] Estender `GenerateChecklistShareRequestDto` / `ChecklistShareDto` / `SharedChecklistPublicDto`
- [x] MessageKeys (`Profile.RequiredForShareInclude`, `Checklist.ShareProfileIncluded` / `Excluded`) + resx
- [x] Mapper profile → snapshot/DTO **sem** AccountKind/PlanTier/Login

**DoD PX-B0:** build Core OK; contratos alinhados ao levantamento §5/§9.

### PX-B1 — Persistência

- [x] `IncludeProfile` + `ProfileSnapshot` em `UserKinkChecklistShare` + Fluent jsonb conversion
- [x] Migration Up/Down + default false / snapshot null
- [x] Backfill shares existentes sem perfil

**DoD PX-B1:** migration aplica; round-trip snapshot tipado.

### PX-B2 — Domínio

- [x] Generate/regenerate: include false limpa; include true exige profile ou 422
- [x] Re-snapshot em regenerate com include true
- [x] GET público mapeia `profile` ou null
- [x] Invalidação de cache L2 do share

**DoD PX-B2:** RN-PX-01..05 e RN-PX-10 cobertos no service.

### PX-B3 — Testes BE

- [x] Unit service (include / 422 / snapshot / Zero-PII)
- [x] Integration: share com/sem profile + imutabilidade até regenerate
- [x] Suite filtro share+profile verde

**DoD PX-B3:** CA-01..CA-04 e CA-08 via API.

### PX-F0 — Models & i18n

- [x] Types TS (`SharedProfilePublicDto`, flags nos DTOs de share)
- [x] i18n export + shared (todas as culturas)
- [x] Reuso labels `profile.*` / `participantRoles`

**DoD PX-F0:** `check:i18n` OK após chaves novas.

### PX-F1 — API FE

- [x] `includeProfile` no generate/share API
- [x] Specs unwrap `profile` null vs objeto

**DoD PX-F1:** specs API verdes.

### PX-F2 — Share UI & shared page

- [x] Toggle no `export-share-panel` (disabled sem profile + CTA)
- [x] Envio da flag no generate/regenerate
- [x] Seção interesses após grid na shared page
- [x] Specs painel + shared section

**DoD PX-F2:** CA-01/CA-02 na UI shared.

### PX-F3 — Exports

- [x] Toggle local na export autenticada
- [x] Abort + feedback se toggle on e sem profile
- [x] PDF / PNG: perfil após checklist
- [x] XLSX (aba) / CSV (bloco) / Print
- [x] Shared page exports usam `dto.profile`

**DoD PX-F3:** CA-05..CA-07.

### PX-F4 — QA Frontend

- [x] Specs export com/sem profile (ordem)
- [x] `npm run check:i18n`
- [x] `npx tsc --noEmit` (`tsconfig.app.json`)
- [x] `npm run build:prod`

**DoD PX-F4:** pipeline FE verde.

### INT — Integração Final

- [ ] Smoke: profile → checklist complete → share include → shared UI → exports
- [ ] Smoke: editar profile sem regenerate → link antigo inalterado; regenerate → snapshot novo
- [ ] Atualizar status 100% e mover para `Feito/` quando produto autorizar

**DoD INT:** CA-01..CA-08 cobertos; documentação atualizada.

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
| 2026-12-05 | Levantamento v1.0 criado (opt-in share/export, snapshot, ordem checklist → perfil). |
| 2026-12-05 | Planos BE/FE + checklist de progresso gerados; implementação ainda não iniciada. |
| 2026-12-05 | PX-B0..PX-B3 concluídas e verificadas (`dotnet test`: 350 Core + 61 API). Migration `20261205221807_AddShareIncludeProfileSnapshot` gerada. |
| 2026-12-05 | PX-F0..PX-F4 concluídas e verificadas (`check:i18n`: 681 chaves; `tsc -p tsconfig.app.json --noEmit`: 0 erros; `test:ci`: 120 suítes / 477 testes; `build:prod`: OK). Pendente smoke E2E ao vivo (INT). |
| 2026-12-05 | Revisão pós-implementação: nenhum bug/regressão nos gates. BE `dotnet test` 350 Core + 61 API (incl. `UserKinkChecklistShareProfileTests` + `ShareProfileApiIntegrationTests`); FE `check:i18n` / `test:ci` 120×477 / `build:prod` OK. Planos/levantamento/CHANGELOG/README/ARCHITECTURE/README-TECNICO alinhados ao status 92%. |
